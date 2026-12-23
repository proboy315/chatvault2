/**
 * Server-only vault core.
 *
 * Security model:
 * - Vault files live under VAULT_ROOT/{data,data1,data2} and are NEVER copied into the
 *   build output or served by a public static route.
 * - Login verifies a scrypt hash (preferred) or a legacy PROBOY-TXT-V1 record using KEY.
 * - Sessions are stateless HMAC-SHA256 cookies (HttpOnly, SameSite=Strict, Secure on HTTPS).
 *   The browser never receives a token in JSON, storage, or a media URL.
 * - Every vault read requires a valid session and goes through an allowlist.
 */
import {
  createDecipheriv,
  createHmac,
  pbkdf2Sync,
  randomBytes,
  scryptSync,
  timingSafeEqual,
} from "node:crypto";
import fs from "node:fs";
import path from "node:path";

const LEGACY_PREFIX = "PROBOY-TXT-V1:";
const LEGACY_MAGIC = Buffer.from("PROBOY_STEGO_V1", "utf8");
const SESSION_VERSION = "v2";
const SESSION_CONTEXT = "CHATVAULT_SESSION_V2:";
const SESSION_TTL_SECONDS = 2 * 60 * 60;
const SESSION_COOKIE_HTTP = "vault_session";
const SESSION_COOKIE_SECURE = "__Host-vault_session";
const VAULT_FOLDERS = new Set(["data", "data1", "data2"]);
const JSON_FILE_PATTERN = /^(?:message_\d{1,4}\.json|stories\.json|tiktok_chats\.json)$/;
const MAX_PASSWORD_LENGTH = 256;
const MAX_MEDIA_PATH_LENGTH = 700;

const MEDIA_TYPES = Object.freeze({
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".png": "image/png",
  ".webp": "image/webp",
  ".gif": "image/gif",
  ".avif": "image/avif",
  ".mp4": "video/mp4",
  ".m4v": "video/mp4",
  ".mov": "video/quicktime",
  ".webm": "video/webm",
  ".mp3": "audio/mpeg",
  ".m4a": "audio/mp4",
  ".aac": "audio/aac",
  ".ogg": "audio/ogg",
  ".opus": "audio/opus",
  ".wav": "audio/wav",
});

// Small bounded in-memory limiter. On serverless platforms this is per warm instance;
// SESSION_SECRET rotation is the reliable way to revoke sessions.
const LOGIN_WINDOW_MS = 15 * 60 * 1000;
const LOGIN_MAX_FAILURES = 5;
const LOGIN_LOCK_MS = 15 * 60 * 1000;
const LOGIN_MAX_BUCKETS = 5000;
/** @type {Map<string, {count:number, firstAt:number, lockUntil:number}>} */
const loginFailures = new Map();
/**
 * Logout revocations for this server instance, keyed by token signature. This makes a
 * copied cookie unusable after sign-out on the same process. Serverless instances do not
 * share memory: rotate SESSION_SECRET to revoke every session across all instances.
 * @type {Map<string, number>}
 */
const revokedSessions = new Map();
const MAX_REVOKED_SESSIONS = 5000;

const API_SECURITY_HEADERS = Object.freeze({
  "Cache-Control": "no-store, no-cache, max-age=0, must-revalidate, private",
  Pragma: "no-cache",
  "X-Content-Type-Options": "nosniff",
  "X-Robots-Tag": "noindex, nofollow, noarchive",
  "Referrer-Policy": "no-referrer",
  "Cross-Origin-Resource-Policy": "same-origin",
});

function getEnv(name) {
  return typeof process.env[name] === "string" ? process.env[name].trim() : "";
}

/**
 * Root directory that contains the private "data", "data1" and "data2" folders.
 * Defaults to the project root. It can be pointed at a mounted secret volume with
 * VAULT_ROOT (e.g. "/var/lib/chatvault") without changing the route/API layout.
 */
export function getVaultRoot() {
  const configured = getEnv("VAULT_ROOT");
  return path.resolve(process.cwd(), configured || ".");
}

function getPasscodeFile() {
  return path.join(getVaultRoot(), "data", "passcode.txt");
}

function getLegacyKey() {
  return getEnv("KEY") || getEnv("SECRET_KEY");
}

/**
 * SESSION_SECRET is preferred. If it is absent, a domain-separated key is derived from KEY
 * for backward compatibility with existing deployments.
 */
function getSessionMaterial() {
  const explicit = getEnv("SESSION_SECRET");
  if (explicit) {
    if (explicit.length < 32) {
      return { key: null, reason: "weak_session_secret" };
    }
    const key = createHmac("sha256", explicit)
      .update("chatvault/session-key/v2")
      .digest();
    return { key, reason: null };
  }

  const legacyKey = getLegacyKey();
  if (legacyKey) {
    const key = createHmac("sha256", legacyKey)
      .update("chatvault/derived-session-key/v2")
      .digest();
    return { key, reason: null };
  }

  return { key: null, reason: "session_secret_missing" };
}

function readPasscodeLines() {
  let raw;
  try {
    raw = fs.readFileSync(getPasscodeFile(), "utf8");
  } catch {
    return [];
  }
  return raw
    .split(/[\r\n]+/)
    .map((line) => line.trim())
    .filter((line) => line.length > 0 && !line.startsWith("#"));
}

/** Public configuration state. Never includes hashes, keys, paths, or file contents. */
export function inspectConfiguration() {
  const lines = readPasscodeLines();
  const hasScrypt = lines.some((line) => line.startsWith("scrypt$"));
  const hasLegacy = lines.some((line) => line.startsWith(LEGACY_PREFIX));
  const legacyKey = getLegacyKey();
  const session = getSessionMaterial();

  let reason = null;
  if (!hasScrypt && !hasLegacy) {
    reason = "no_passcode";
  } else if (!hasScrypt && !legacyKey) {
    reason = "legacy_key_missing";
  } else if (!session.key) {
    reason = session.reason || "session_secret_missing";
  }

  return {
    configured: reason === null,
    reason,
    hasScrypt,
    hasLegacy,
    lines,
  };
}

/* ----------------------------- Session cookies ----------------------------- */

function hmacSignature(data, key) {
  return createHmac("sha256", key).update(SESSION_CONTEXT + data).digest("base64url");
}

function safeEqualText(a, b) {
  const left = Buffer.from(a, "utf8");
  const right = Buffer.from(b, "utf8");
  if (left.length !== right.length) return false;
  return timingSafeEqual(left, right);
}

export function issueSessionToken(sessionKey) {
  const expiresAt = Math.floor(Date.now() / 1000) + SESSION_TTL_SECONDS;
  const nonce = randomBytes(18).toString("base64url");
  const data = `${SESSION_VERSION}.${expiresAt}.${nonce}`;
  return `${data}.${hmacSignature(data, sessionKey)}`;
}

export function verifySessionToken(token, sessionKey) {
  if (typeof token !== "string" || !sessionKey || token.length > 512) return false;
  const parts = token.split(".");
  if (parts.length !== 4 || parts[0] !== SESSION_VERSION) return false;
  if (!/^\d{9,12}$/.test(parts[1])) return false;
  if (!/^[A-Za-z0-9_-]{16,64}$/.test(parts[2])) return false;
  if (!/^[A-Za-z0-9_-]{32,64}$/.test(parts[3])) return false;

  const now = Math.floor(Date.now() / 1000);
  const expiresAt = Number(parts[1]);
  if (!Number.isFinite(expiresAt) || expiresAt <= now) return false;
  if (expiresAt > now + SESSION_TTL_SECONDS + 60) return false;

  const expected = hmacSignature(`${parts[0]}.${parts[1]}.${parts[2]}`, sessionKey);
  return safeEqualText(parts[3], expected);
}

function readCookies(cookieHeader) {
  /** @type {Record<string,string>} */
  const cookies = {};
  if (typeof cookieHeader !== "string" || !cookieHeader) return cookies;
  for (const part of cookieHeader.split(";")) {
    const index = part.indexOf("=");
    if (index <= 0) continue;
    const name = part.slice(0, index).trim();
    const value = part.slice(index + 1).trim();
    if (!name || name in cookies) continue;
    try {
      cookies[name] = decodeURIComponent(value);
    } catch {
      cookies[name] = value;
    }
  }
  return cookies;
}

function readSessionToken(headers) {
  const cookies = readCookies(headers?.cookie);
  return cookies[SESSION_COOKIE_SECURE] || cookies[SESSION_COOKIE_HTTP] || "";
}

function tokenExpiryMs(token) {
  const parts = String(token || "").split(".");
  if (parts.length !== 4 || parts[0] !== SESSION_VERSION) return 0;
  const expiresAt = Number(parts[1]);
  return Number.isFinite(expiresAt) ? expiresAt * 1000 : 0;
}

function pruneRevokedSessions(now) {
  if (revokedSessions.size <= 128) return;
  for (const [signature, expiresAtMs] of revokedSessions) {
    if (expiresAtMs <= now) revokedSessions.delete(signature);
  }
  while (revokedSessions.size > MAX_REVOKED_SESSIONS) {
    const oldest = revokedSessions.keys().next().value;
    if (oldest === undefined) break;
    revokedSessions.delete(oldest);
  }
}

function isSessionRevoked(token) {
  const parts = String(token || "").split(".");
  if (parts.length !== 4) return false;
  const expiresAtMs = revokedSessions.get(parts[3]);
  if (!expiresAtMs) return false;
  if (expiresAtMs <= Date.now()) {
    revokedSessions.delete(parts[3]);
    return false;
  }
  return true;
}

function revokeSessionToken(token) {
  const parts = String(token || "").split(".");
  const expiresAtMs = tokenExpiryMs(token);
  if (parts.length !== 4 || !expiresAtMs) return;
  revokedSessions.set(parts[3], expiresAtMs);
  pruneRevokedSessions(Date.now());
}

export function isSessionValid(headers) {
  const { key } = getSessionMaterial();
  if (!key) return false;
  const token = readSessionToken(headers);
  if (!token || isSessionRevoked(token)) return false;
  return verifySessionToken(token, key);
}

function sessionCookieName(isSecure) {
  return isSecure ? SESSION_COOKIE_SECURE : SESSION_COOKIE_HTTP;
}

function buildSessionCookie(token, isSecure) {
  return `${sessionCookieName(isSecure)}=${token}; Max-Age=${SESSION_TTL_SECONDS}; Path=/; HttpOnly; SameSite=Strict${
    isSecure ? "; Secure" : ""
  }`;
}

function clearSessionCookies() {
  return [
    `${SESSION_COOKIE_SECURE}=; Max-Age=0; Path=/; HttpOnly; SameSite=Strict; Secure`,
    `${SESSION_COOKIE_HTTP}=; Max-Age=0; Path=/; HttpOnly; SameSite=Strict`,
  ];
}

/* --------------------------- Password verification ------------------------- */

function verifyScryptHash(password, line) {
  const match =
    /^scrypt\$(\d+)\$(\d+)\$(\d+)\$([A-Za-z0-9+/]+={0,2})\$([A-Za-z0-9+/]+={0,2})$/.exec(
      line
    );
  if (!match) return false;
  const N = Number(match[1]);
  const r = Number(match[2]);
  const p = Number(match[3]);
  if (
    !Number.isInteger(N) ||
    !Number.isInteger(r) ||
    !Number.isInteger(p) ||
    N < 1 << 14 ||
    N > 1 << 20 ||
    (N & (N - 1)) !== 0 ||
    r < 1 ||
    r > 32 ||
    p < 1 ||
    p > 8
  ) {
    return false;
  }

  let salt;
  let expected;
  try {
    salt = Buffer.from(match[4], "base64");
    expected = Buffer.from(match[5], "base64");
  } catch {
    return false;
  }
  if (salt.length < 8 || salt.length > 64 || expected.length < 16 || expected.length > 128) {
    return false;
  }

  try {
    const actual = scryptSync(password, salt, expected.length, {
      N,
      r,
      p,
      maxmem: Math.max(64 * 1024 * 1024, 256 * N * r + 1024 * 1024),
    });
    return actual.length === expected.length && timingSafeEqual(actual, expected);
  } catch {
    return false;
  }
}

/** Backward-compatible check for an existing PROBOY-TXT-V1 record encrypted with KEY. */
function verifyLegacyRecord(password, line, legacyKey) {
  if (!legacyKey || !line.startsWith(LEGACY_PREFIX)) return false;
  let payload;
  try {
    payload = Buffer.from(line.slice(LEGACY_PREFIX.length).trim(), "base64");
  } catch {
    return false;
  }
  const minimumLength = LEGACY_MAGIC.length + 1 + 16 + 12 + 16;
  if (payload.length < minimumLength) return false;
  if (!payload.subarray(0, LEGACY_MAGIC.length).equals(LEGACY_MAGIC)) return false;
  if (payload[LEGACY_MAGIC.length] !== 1) return false;

  let offset = LEGACY_MAGIC.length + 1;
  const salt = payload.subarray(offset, offset + 16);
  offset += 16;
  const iv = payload.subarray(offset, offset + 12);
  offset += 12;
  const sealed = payload.subarray(offset);
  const tag = sealed.subarray(sealed.length - 16);
  const ciphertext = sealed.subarray(0, sealed.length - 16);

  try {
    const key = pbkdf2Sync(legacyKey, salt, 250000, 32, "sha256");
    const decipher = createDecipheriv("aes-256-gcm", key, iv);
    decipher.setAuthTag(tag);
    const plaintext = Buffer.concat([decipher.update(ciphertext), decipher.final()]);
    const candidate = Buffer.from(password, "utf8");
    return plaintext.length === candidate.length && timingSafeEqual(plaintext, candidate);
  } catch {
    return false;
  }
}

function verifyVaultPassphrase(password) {
  const config = inspectConfiguration();
  if (!config.configured) return false;
  const legacyKey = getLegacyKey();
  let checked = 0;

  for (const line of config.lines) {
    // Vault files are trusted configuration, but cap the work performed per request.
    if (checked >= 6) break;
    if (line.startsWith("scrypt$")) {
      checked += 1;
      if (verifyScryptHash(password, line)) return true;
    } else if (legacyKey && line.startsWith(LEGACY_PREFIX)) {
      checked += 1;
      if (verifyLegacyRecord(password, line, legacyKey)) return true;
    }
  }
  return false;
}

/* ------------------------------- Rate limiting ----------------------------- */

function pruneLoginFailures(now) {
  if (loginFailures.size <= LOGIN_MAX_BUCKETS) return;
  for (const [key, bucket] of loginFailures) {
    if (
      (!bucket.lockUntil && now - bucket.firstAt > LOGIN_WINDOW_MS) ||
      (bucket.lockUntil > 0 && bucket.lockUntil <= now)
    ) {
      loginFailures.delete(key);
    }
  }
  if (loginFailures.size > LOGIN_MAX_BUCKETS) {
    const oldest = loginFailures.keys().next().value;
    if (oldest !== undefined) loginFailures.delete(oldest);
  }
}

function getLoginBucket(clientIp, now) {
  const bucket = loginFailures.get(clientIp);
  if (!bucket) return null;
  if (bucket.lockUntil > now) return bucket;
  if (now - bucket.firstAt > LOGIN_WINDOW_MS) {
    loginFailures.delete(clientIp);
    return null;
  }
  return bucket;
}

function recordLoginFailure(clientIp, now) {
  pruneLoginFailures(now);
  let bucket = getLoginBucket(clientIp, now) || {
    count: 0,
    firstAt: now,
    lockUntil: 0,
  };
  if (now - bucket.firstAt > LOGIN_WINDOW_MS) {
    bucket = { count: 0, firstAt: now, lockUntil: 0 };
  }
  bucket.count += 1;
  if (bucket.count >= LOGIN_MAX_FAILURES) {
    bucket = { count: 0, firstAt: now, lockUntil: now + LOGIN_LOCK_MS };
  }
  loginFailures.set(clientIp, bucket);
  return bucket;
}

/* --------------------------------- Results --------------------------------- */

function jsonResult(status, payload, extraHeaders = {}) {
  return {
    status,
    headers: {
      ...API_SECURITY_HEADERS,
      "Content-Type": "application/json; charset=utf-8",
      ...extraHeaders,
    },
    body: Buffer.from(JSON.stringify(payload), "utf8"),
  };
}

function isSameOrigin(headers) {
  const site = String(headers?.["sec-fetch-site"] || "").toLowerCase();
  if (site === "cross-site") return false;
  const origin = headers?.origin;
  if (!origin) return true;

  const host = headers?.host;
  if (typeof origin !== "string" || typeof host !== "string" || !host) return false;
  try {
    const parsed = new URL(origin);
    return (
      (parsed.protocol === "https:" || parsed.protocol === "http:") &&
      parsed.host.toLowerCase() === host.toLowerCase()
    );
  } catch {
    return false;
  }
}

/* ------------------------------ Auth endpoint ------------------------------ */

export async function handleAuthRequest({
  method = "GET",
  query = {},
  body = {},
  headers = {},
  clientIp = "unknown",
  isSecure = false,
} = {}) {
  const verb = String(method || "GET").toUpperCase();

  if (verb === "GET" || verb === "HEAD") {
    const action = String(query?.action || "status").toLowerCase();
    if (action === "status") {
      const config = inspectConfiguration();
      return jsonResult(200, {
        ok: true,
        configured: config.configured,
        reason: config.reason,
      });
    }
    if (action === "session") {
      return jsonResult(200, { ok: isSessionValid(headers) });
    }
    return jsonResult(400, { ok: false, error: "Unknown action." });
  }

  if (verb !== "POST") {
    return jsonResult(
      405,
      { ok: false, error: "Method not allowed." },
      { Allow: "GET, POST" }
    );
  }

  if (!isSameOrigin(headers)) {
    return jsonResult(403, { ok: false, error: "Request origin is not allowed." });
  }

  const action = String(body?.action || "").toLowerCase();

  if (action === "logout") {
    revokeSessionToken(readSessionToken(headers));
    return jsonResult(200, { ok: true }, { "Set-Cookie": clearSessionCookies() });
  }

  if (action === "session") {
    return jsonResult(200, { ok: isSessionValid(headers) });
  }

  if (action !== "login") {
    return jsonResult(400, { ok: false, error: "Unknown action." });
  }

  const password = body?.password;
  if (typeof password !== "string" || password.length === 0) {
    return jsonResult(400, { ok: false, error: "Passphrase is required." });
  }
  if (password.length > MAX_PASSWORD_LENGTH) {
    return jsonResult(400, { ok: false, error: "Passphrase is too long." });
  }

  const config = inspectConfiguration();
  if (!config.configured) {
    return jsonResult(503, {
      ok: false,
      configured: false,
      error: "The private vault is not configured on this server yet.",
    });
  }

  const now = Date.now();
  const existingBucket = getLoginBucket(clientIp, now);
  if (existingBucket?.lockUntil > now) {
    const retryAfter = Math.max(1, Math.ceil((existingBucket.lockUntil - now) / 1000));
    return jsonResult(
      429,
      {
        ok: false,
        lockoutSeconds: retryAfter,
        error: "Too many attempts. Please wait before trying again.",
      },
      { "Retry-After": String(retryAfter) }
    );
  }

  if (!verifyVaultPassphrase(password)) {
    const bucket = recordLoginFailure(clientIp, now);
    if (bucket.lockUntil > now) {
      const retryAfter = Math.max(1, Math.ceil((bucket.lockUntil - now) / 1000));
      return jsonResult(
        429,
        {
          ok: false,
          lockoutSeconds: retryAfter,
          error: "Too many attempts. Please wait before trying again.",
        },
        { "Retry-After": String(retryAfter) }
      );
    }
    return jsonResult(401, { ok: false, error: "Invalid passphrase." });
  }

  loginFailures.delete(clientIp);
  const { key } = getSessionMaterial();
  if (!key) {
    return jsonResult(503, { ok: false, error: "Secure sessions are not configured." });
  }

  const token = issueSessionToken(key);
  return jsonResult(
    200,
    { ok: true, expiresIn: SESSION_TTL_SECONDS },
    { "Set-Cookie": buildSessionCookie(token, Boolean(isSecure)) }
  );
}

/* ------------------------------ Vault endpoint ----------------------------- */

function normalizeFolder(folder) {
  const value = typeof folder === "string" ? folder.trim().toLowerCase() : "data";
  const mapped = value === "tiktok" ? "data" : value;
  return VAULT_FOLDERS.has(mapped) ? mapped : null;
}

/**
 * Resolve a relative path under a vault folder, following symlinks and refusing any
 * result that is not a regular file inside that folder.
 */
function resolveVaultFile(folder, relativePath) {
  if (typeof relativePath !== "string" || !relativePath) return null;
  const baseDir = path.join(getVaultRoot(), folder);
  let baseReal;
  try {
    baseReal = fs.realpathSync(baseDir);
  } catch {
    return null;
  }

  try {
    const target = path.resolve(baseReal, relativePath);
    const real = fs.realpathSync(target);
    const relative = path.relative(baseReal, real);
    if (!relative || relative.startsWith("..") || path.isAbsolute(relative)) return null;
    const stats = fs.statSync(real);
    if (!stats.isFile()) return null;
    return { real, stats };
  } catch {
    return null;
  }
}

function serveJsonResource(folder, file) {
  if (typeof file !== "string" || !JSON_FILE_PATTERN.test(file)) {
    return jsonResult(404, { ok: false, error: "Not found." });
  }
  const resolved = resolveVaultFile(folder, file);
  if (!resolved) return jsonResult(404, { ok: false, error: "Not found." });
  try {
    const parsed = JSON.parse(fs.readFileSync(resolved.real, "utf8"));
    return jsonResult(200, parsed);
  } catch {
    return jsonResult(500, { ok: false, error: "Vault resource is unavailable." });
  }
}

function isSafeMediaPath(relativePath) {
  if (
    typeof relativePath !== "string" ||
    relativePath.length === 0 ||
    relativePath.length > MAX_MEDIA_PATH_LENGTH ||
    relativePath.includes("\0") ||
    relativePath.includes("\\") ||
    relativePath.startsWith("/")
  ) {
    return false;
  }
  const segments = relativePath.split("/");
  if (segments.some((segment) => !segment || segment === "." || segment === ".." || segment.startsWith("."))) {
    return false;
  }
  return Boolean(MEDIA_TYPES[path.extname(relativePath).toLowerCase()]);
}

function parseByteRange(rangeHeader, size) {
  if (!rangeHeader) return { start: 0, end: size - 1, partial: false };
  if (typeof rangeHeader !== "string" || size <= 0) return { unsatisfiable: true };
  const match = /^bytes=(\d*)-(\d*)$/.exec(rangeHeader.trim());
  if (!match || (match[1] === "" && match[2] === "")) return { unsatisfiable: true };

  let start;
  let end;
  if (match[1] === "") {
    const suffixLength = Number(match[2]);
    if (!Number.isSafeInteger(suffixLength) || suffixLength <= 0) return { unsatisfiable: true };
    start = Math.max(size - suffixLength, 0);
    end = size - 1;
  } else {
    start = Number(match[1]);
    if (!Number.isSafeInteger(start) || start < 0 || start >= size) return { unsatisfiable: true };
    end = match[2] === "" ? size - 1 : Math.min(Number(match[2]), size - 1);
    if (!Number.isSafeInteger(end) || end < start) return { unsatisfiable: true };
  }
  return { start, end, partial: true };
}

function serveMedia(folder, relativePath, rangeHeader) {
  if (!isSafeMediaPath(relativePath)) return jsonResult(404, { ok: false, error: "Not found." });
  const resolved = resolveVaultFile(folder, relativePath);
  if (!resolved) return jsonResult(404, { ok: false, error: "Not found." });

  const { real, stats } = resolved;
  const extension = path.extname(real).toLowerCase();
  const contentType = MEDIA_TYPES[extension];
  if (!contentType) return jsonResult(404, { ok: false, error: "Not found." });

  const range = parseByteRange(rangeHeader, stats.size);
  if (range.unsatisfiable) {
    return {
      status: 416,
      headers: {
        ...API_SECURITY_HEADERS,
        "Content-Type": "application/json; charset=utf-8",
        "Content-Range": `bytes */${stats.size}`,
      },
      body: Buffer.from(JSON.stringify({ ok: false, error: "Range not satisfiable." }), "utf8"),
    };
  }

  const length = range.end >= range.start ? range.end - range.start + 1 : 0;
  let body = Buffer.alloc(0);
  if (length > 0) {
    body = Buffer.alloc(length);
    const descriptor = fs.openSync(real, "r");
    try {
      fs.readSync(descriptor, body, 0, length, range.start);
    } finally {
      fs.closeSync(descriptor);
    }
  }

  const headers = {
    ...API_SECURITY_HEADERS,
    "Content-Type": contentType,
    "Content-Length": String(length),
    "Content-Disposition": "inline",
    "Accept-Ranges": "bytes",
    ...(range.partial
      ? { "Content-Range": `bytes ${range.start}-${range.end}/${stats.size}` }
      : {}),
  };
  return { status: range.partial ? 206 : 200, headers, body };
}

export function handleVaultRequest({ method = "GET", query = {}, headers = {} } = {}) {
  const verb = String(method || "GET").toUpperCase();
  if (verb !== "GET" && verb !== "HEAD") {
    return jsonResult(405, { ok: false, error: "Method not allowed." }, { Allow: "GET, HEAD" });
  }
  if (!isSessionValid(headers)) {
    return jsonResult(401, { ok: false, error: "Authentication required." });
  }

  const folder = normalizeFolder(query?.folder);
  if (!folder) return jsonResult(400, { ok: false, error: "Unknown vault." });

  if (typeof query?.file === "string") {
    return serveJsonResource(folder, query.file);
  }
  if (typeof query?.path === "string") {
    return serveMedia(folder, query.path, headers?.range);
  }
  return jsonResult(400, { ok: false, error: "A vault resource is required." });
}

export { API_SECURITY_HEADERS };
