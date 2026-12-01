import fs from "node:fs";
import path from "node:path";
import { webcrypto } from "node:crypto";

const cryptoApi =
  globalThis.crypto && globalThis.crypto.subtle ? globalThis.crypto : webcrypto;

const MAGIC = new TextEncoder().encode("PROBOY_STEGO_V1");
export const TXT_PREFIX = "PROBOY-TXT-V1:";
const TOKEN_CONTEXT = "VAULT_ACCESS_V1:";
const TOKEN_TTL_MS = 6 * 60 * 60 * 1000; // 6 hours

// Server-side brute-force tracking per IP
const rateLimitMap = new Map();
const MAX_ATTEMPTS = 5;
const LOCKOUT_MS = 30 * 1000;

// Static path resolution uses explicit URL/path literals below for @vercel/nft tracing

function concatBytes(...arrs) {
  let total = 0;
  for (const a of arrs) total += a.length;
  const out = new Uint8Array(total);
  let offset = 0;
  for (const a of arrs) {
    out.set(a, offset);
    offset += a.length;
  }
  return out;
}

function constantTimeEqualBytes(a, b) {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) {
    diff |= a[i] ^ b[i];
  }
  return diff === 0;
}

function constantTimeEqualStr(a, b) {
  const enc = new TextEncoder();
  const ba = enc.encode(String(a));
  const bb = enc.encode(String(b));
  if (ba.length !== bb.length) {
    // Burn equal time against ba itself before returning false
    constantTimeEqualBytes(ba, ba);
    return false;
  }
  return constantTimeEqualBytes(ba, bb);
}

function b64enc(bytes) {
  return Buffer.from(bytes).toString("base64");
}

function b64dec(str) {
  return new Uint8Array(Buffer.from(str, "base64"));
}

function bytesToHex(bytes) {
  return Array.from(bytes)
    .map((b) => b.toString(16).padStart(2, "0"))
    .join("");
}

function hexToBytes(hex) {
  if (!hex || hex.length % 2 !== 0 || !/^[0-9a-fA-F]+$/.test(hex)) {
    return null;
  }
  const out = new Uint8Array(hex.length / 2);
  for (let i = 0; i < out.length; i++) {
    out[i] = parseInt(hex.slice(i * 2, i * 2 + 2), 16);
  }
  return out;
}

/* ---------- ProBoy AES-256-GCM + PBKDF2-SHA256 (250k iters) ---------- */
async function deriveKey(pass, salt) {
  const base = await cryptoApi.subtle.importKey(
    "raw",
    new TextEncoder().encode(pass),
    "PBKDF2",
    false,
    ["deriveKey"]
  );
  return cryptoApi.subtle.deriveKey(
    { name: "PBKDF2", salt, iterations: 250000, hash: "SHA-256" },
    base,
    { name: "AES-GCM", length: 256 },
    false,
    ["encrypt", "decrypt"]
  );
}

export async function sealPayload(text, pass, customSalt, customIv) {
  const salt = customSalt || cryptoApi.getRandomValues(new Uint8Array(16));
  const iv = customIv || cryptoApi.getRandomValues(new Uint8Array(12));
  const key = await deriveKey(pass, salt);
  const ct = new Uint8Array(
    await cryptoApi.subtle.encrypt(
      { name: "AES-GCM", iv },
      key,
      new TextEncoder().encode(text)
    )
  );
  return concatBytes(MAGIC, new Uint8Array([1]), salt, iv, ct);
}

export async function encryptPasscodeString(text, secretKey) {
  const payload = await sealPayload(text, secretKey);
  return TXT_PREFIX + b64enc(payload);
}

export async function openPayload(payload, pass) {
  const min = MAGIC.length + 1 + 16 + 12 + 16;
  if (
    payload.length < min ||
    !constantTimeEqualBytes(payload.subarray(0, MAGIC.length), MAGIC)
  ) {
    throw new Error("No ProBoy payload found.");
  }
  let p = MAGIC.length + 1;
  const salt = payload.subarray(p, p + 16);
  p += 16;
  const iv = payload.subarray(p, p + 12);
  p += 12;
  const ct = payload.subarray(p);
  const key = await deriveKey(pass, salt);
  const pt = await cryptoApi.subtle.decrypt({ name: "AES-GCM", iv }, key, ct);
  return new TextDecoder().decode(pt);
}

export async function decryptPasscodeString(encoded, secretKey) {
  const raw = String(encoded || "").trim();
  if (!raw.startsWith(TXT_PREFIX)) {
    throw new Error("Wrong format.");
  }
  const payload = b64dec(raw.slice(TXT_PREFIX.length));
  return openPayload(payload, secretKey);
}

export function isEncryptedPasscodeLine(line) {
  const trimmed = String(line || "").trim();
  if (!trimmed.startsWith(TXT_PREFIX)) return false;
  try {
    const payload = b64dec(trimmed.slice(TXT_PREFIX.length));
    const min = MAGIC.length + 1 + 16 + 12 + 16;
    return (
      payload.length >= min &&
      constantTimeEqualBytes(payload.subarray(0, MAGIC.length), MAGIC)
    );
  } catch {
    return false;
  }
}

/**
 * Verifies a user-entered password against a stored PROBOY-TXT-V1 encrypted line:
 * 1) First encrypts the typed password with KEY (random & deterministic salt/iv) and compares.
 * 2) If not equal, decrypts the stored encrypted line with KEY and compares against typed password.
 */
export async function verifyEncryptedPasscodeLine(typedPassword, storedLine, secretKey) {
  if (!isEncryptedPasscodeLine(storedLine)) return false;

  // Step 1a: Standard encrypt check
  try {
    const freshEncrypted = await encryptPasscodeString(typedPassword, secretKey);
    if (constantTimeEqualStr(freshEncrypted, storedLine)) {
      return true;
    }
  } catch {
    // Continue to deterministic / decrypt check
  }

  // Step 1b: Deterministic encrypt check with same salt & iv from stored payload
  try {
    const payload = b64dec(storedLine.slice(TXT_PREFIX.length));
    const p = MAGIC.length + 1;
    const salt = payload.subarray(p, p + 16);
    const iv = payload.subarray(p + 16, p + 28);
    const reSealed = TXT_PREFIX + b64enc(await sealPayload(typedPassword, secretKey, salt, iv));
    if (constantTimeEqualStr(reSealed, storedLine)) {
      return true;
    }
  } catch {
    // Continue to Step 2 decrypt fallback
  }

  // Step 2: Decrypt stored ciphertext with KEY and compare plaintext
  try {
    const decrypted = await decryptPasscodeString(storedLine, secretKey);
    return constantTimeEqualStr(decrypted, typedPassword);
  } catch {
    return false;
  }
}

/* ---------- Signed Access Tokens (HMAC-SHA256 using KEY) ---------- */
export async function issueAccessToken(secretKey) {
  const expiresAt = Date.now() + TOKEN_TTL_MS;
  const nonce = bytesToHex(cryptoApi.getRandomValues(new Uint8Array(16)));
  const data = `${expiresAt}.${nonce}`;
  const hmacKey = await cryptoApi.subtle.importKey(
    "raw",
    new TextEncoder().encode(secretKey),
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign"]
  );
  const sigBuf = await cryptoApi.subtle.sign(
    "HMAC",
    hmacKey,
    new TextEncoder().encode(TOKEN_CONTEXT + data)
  );
  return `${data}.${bytesToHex(new Uint8Array(sigBuf))}`;
}

export async function verifyAccessToken(token, secretKey) {
  if (!token || !secretKey || typeof token !== "string") return false;
  const parts = token.split(".");
  if (parts.length !== 3) return false;
  const [expStr, nonce, sigHex] = parts;
  const exp = Number(expStr);
  if (!Number.isFinite(exp) || exp <= Date.now() || !nonce) return false;
  const sigBytes = hexToBytes(sigHex);
  if (!sigBytes) return false;

  try {
    const hmacKey = await cryptoApi.subtle.importKey(
      "raw",
      new TextEncoder().encode(secretKey),
      { name: "HMAC", hash: "SHA-256" },
      false,
      ["verify"]
    );
    return await cryptoApi.subtle.verify(
      "HMAC",
      hmacKey,
      sigBytes,
      new TextEncoder().encode(`${TOKEN_CONTEXT}${expStr}.${nonce}`)
    );
  } catch {
    return false;
  }
}

/* ---------- Filesystem Passcode Inspection ---------- */
function sanitizeFolder(folder) {
  if (folder === "data1" || folder === "data2") return folder;
  return "data";
}

function readFirstExistingPasscode(safeFolder) {
  if (safeFolder === "data1") {
    try {
      return fs.readFileSync(path.join(process.cwd(), "data1", "passcode.txt"), "utf8");
    } catch {}
  }

  if (safeFolder === "data2") {
    try {
      return fs.readFileSync(path.join(process.cwd(), "data2", "passcode.txt"), "utf8");
    } catch {}
  }

  try {
    return fs.readFileSync(path.join(process.cwd(), "data", "passcode.txt"), "utf8");
  } catch {}

  return null;
}

function readAuthFileContent() {
  try {
    return fs.readFileSync(path.join(process.cwd(), "data", "auth.txt"), "utf8");
  } catch {}
  return null;
}

export function inspectPasscodeFiles(folder = "data") {
  const safeFolder = sanitizeFolder(folder);
  const content = readFirstExistingPasscode(safeFolder);

  if (content === null) {
    return {
      needsSetup: true,
      hasPlaintext: false,
      encryptedLines: [],
    };
  }

  const lines = content
    .split(/[\r\n]+/)
    .map((l) => l.trim())
    .filter((l) => l.length > 0 && !l.startsWith("#"));

  if (lines.length === 0) {
    return {
      needsSetup: true,
      hasPlaintext: false,
      encryptedLines: [],
    };
  }

  const encryptedLines = [];
  let hasPlaintext = false;

  for (const line of lines) {
    if (isEncryptedPasscodeLine(line)) {
      encryptedLines.push(line);
    } else {
      hasPlaintext = true;
    }
  }

  // If ANY simple plaintext password exists or zero encrypted lines exist, force Setup mode!
  const needsSetup = hasPlaintext || encryptedLines.length === 0;

  return {
    needsSetup,
    hasPlaintext,
    encryptedLines,
  };
}

export function getEnvSecretKey() {
  return (process.env.KEY || process.env.SECRET_KEY || "").trim();
}

/* ---------- Unified Auth Request Handler ---------- */
export async function handleAuthRequest({ method, query = {}, body = {}, clientIp = "127.0.0.1" }) {
  const secretKey = getEnvSecretKey();
  const keyConfigured = secretKey.length > 0;
  const action = String(body?.action || query?.action || "status");
  const folder = String(body?.folder || query?.folder || "data");

  const status = inspectPasscodeFiles(folder);

  if (action === "status" || method === "GET") {
    return {
      status: 200,
      payload: {
        ok: true,
        needsSetup: status.needsSetup,
        hasPlaintext: status.hasPlaintext,
        keyConfigured,
      },
    };
  }

  if (method !== "POST") {
    return { status: 405, payload: { ok: false, error: "Method not allowed." } };
  }

  if (!keyConfigured) {
    return {
      status: 400,
      payload: {
        ok: false,
        keyConfigured: false,
        error: "Environment variable KEY is not set on the server. Please configure KEY first.",
      },
    };
  }

  // 1. Setup Mode: Encrypt user's new password with KEY (only allowed while needsSetup is true)
  if (action === "setup") {
    if (!status.needsSetup) {
      return {
        status: 403,
        payload: {
          ok: false,
          error: "Encrypted passcode is already configured in passcode.txt.",
        },
      };
    }

    const password = typeof body?.password === "string" ? body.password.trim() : "";
    if (!password || password.length < 4) {
      return {
        status: 400,
        payload: {
          ok: false,
          error: "Please enter a password of at least 4 characters.",
        },
      };
    }

    const encrypted = await encryptPasscodeString(password, secretKey);
    return {
      status: 200,
      payload: {
        ok: true,
        encrypted,
      },
    };
  }

  // 2. Session Verification
  if (action === "session") {
    if (status.needsSetup) {
      return { status: 200, payload: { ok: false, needsSetup: true } };
    }
    const token = typeof body?.token === "string" ? body.token.trim() : "";
    const valid = await verifyAccessToken(token, secretKey);
    return { status: 200, payload: { ok: valid, needsSetup: false } };
  }

  // 3. Device Auth Verification (strict server-side check against data/auth.txt)
  if (action === "device-auth") {
    if (status.needsSetup) {
      return {
        status: 403,
        payload: {
          ok: false,
          needsSetup: true,
          error: "Please complete encrypted password setup in passcode.txt first.",
        },
      };
    }

    const deviceId = typeof body?.deviceId === "string" ? body.deviceId.trim() : "";
    const authContent = readAuthFileContent();
    if (!deviceId || authContent === null) {
      return {
        status: 401,
        payload: { ok: false, error: "Device is not authorized." },
      };
    }

    const lines = authContent
      .split(/[\r\n]+/)
      .map((l) => l.trim())
      .filter((l) => l && !l.startsWith("#"));

    const authorized = lines.some((line) => {
      const [authIdRaw, authIpRaw] = line.split(":");
      const authId = (authIdRaw || "").trim();
      const authIp = (authIpRaw || "").trim();
      if (!authId || authId.length < 12) return false;
      const idMatches = constantTimeEqualStr(deviceId, authId);
      const ipMatches = !authIp || authIp === "*" || authIp === clientIp;
      return idMatches && ipMatches;
    });

    if (!authorized) {
      return {
        status: 401,
        payload: { ok: false, error: "Device is not authorized." },
      };
    }

    const token = await issueAccessToken(secretKey);
    return { status: 200, payload: { ok: true, token } };
  }

  // 4. Password Login Verification
  if (action === "verify") {
    if (status.needsSetup) {
      return {
        status: 403,
        payload: {
          ok: false,
          needsSetup: true,
          error: "Simple text passwords are disabled. Please encrypt your password first.",
        },
      };
    }

    const now = Date.now();
    const rate = rateLimitMap.get(clientIp) || { count: 0, lockUntil: 0 };
    if (rate.lockUntil > now) {
      const waitSec = Math.ceil((rate.lockUntil - now) / 1000);
      return {
        status: 429,
        payload: {
          ok: false,
          lockoutSeconds: waitSec,
          error: `Too many failed attempts. Locked for ${waitSec}s.`,
        },
      };
    }

    const password = typeof body?.password === "string" ? body.password.trim() : "";
    if (!password) {
      return { status: 400, payload: { ok: false, error: "Password is required." } };
    }

    let matched = false;
    for (const storedLine of status.encryptedLines) {
      if (await verifyEncryptedPasscodeLine(password, storedLine, secretKey)) {
        matched = true;
        break;
      }
    }

    if (matched) {
      rateLimitMap.delete(clientIp);
      const token = await issueAccessToken(secretKey);
      return {
        status: 200,
        payload: { ok: true, token },
      };
    }

    const nextCount = rate.count + 1;
    if (nextCount >= MAX_ATTEMPTS) {
      rateLimitMap.set(clientIp, { count: 0, lockUntil: now + LOCKOUT_MS });
      return {
        status: 429,
        payload: {
          ok: false,
          lockoutSeconds: 30,
          error: "Too many failed attempts. Security cooldown active for 30s.",
        },
      };
    }

    rateLimitMap.set(clientIp, { count: nextCount, lockUntil: 0 });
    return {
      status: 401,
      payload: {
        ok: false,
        remainingAttempts: MAX_ATTEMPTS - nextCount,
        error: `Invalid password. ${MAX_ATTEMPTS - nextCount} attempts remaining.`,
      },
    };
  }

  return { status: 400, payload: { ok: false, error: "Unknown action." } };
}
