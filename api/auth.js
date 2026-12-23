import { API_SECURITY_HEADERS, handleAuthRequest } from "./_vaultCore.js";

const MAX_BODY_BYTES = 8 * 1024;

function firstHeader(value) {
  if (Array.isArray(value)) return typeof value[0] === "string" ? value[0] : "";
  return typeof value === "string" ? value : "";
}

function clientIpFromHeaders(headers) {
  const realIp = firstHeader(headers["x-real-ip"]);
  if (realIp) return realIp;
  const forwarded = firstHeader(headers["x-forwarded-for"]);
  if (forwarded) return forwarded.split(",")[0].trim();
  return "";
}

function readJsonBody(req) {
  // Platform adapters may have consumed the stream and exposed req.body already.
  const preParsed = req.body;
  if (preParsed !== undefined && preParsed !== null) {
    if (Buffer.isBuffer(preParsed) || preParsed instanceof Uint8Array) {
      if (preParsed.length > MAX_BODY_BYTES) return Promise.resolve({ tooLarge: true });
      try {
        const parsed = JSON.parse(Buffer.from(preParsed).toString("utf8"));
        return Promise.resolve({ value: parsed && typeof parsed === "object" && !Array.isArray(parsed) ? parsed : {} });
      } catch {
        return Promise.resolve({ value: {} });
      }
    }
    if (typeof preParsed === "string") {
      if (Buffer.byteLength(preParsed) > MAX_BODY_BYTES) return Promise.resolve({ tooLarge: true });
      try {
        const parsed = JSON.parse(preParsed);
        return Promise.resolve({ value: parsed && typeof parsed === "object" && !Array.isArray(parsed) ? parsed : {} });
      } catch {
        return Promise.resolve({ value: {} });
      }
    }
    if (typeof preParsed === "object") {
      return Promise.resolve({ value: preParsed });
    }
  }

  return new Promise((resolve) => {
    const declared = Number(req.headers?.["content-length"]);
    if (Number.isFinite(declared) && declared > MAX_BODY_BYTES) {
      req.resume?.();
      resolve({ tooLarge: true });
      return;
    }

    let raw = "";
    let size = 0;
    let finished = false;
    const finish = (value) => {
      if (finished) return;
      finished = true;
      resolve(value);
    };

    req.on("data", (chunk) => {
      if (finished) return;
      const length = typeof chunk === "string" ? Buffer.byteLength(chunk) : chunk.length;
      size += length;
      if (size > MAX_BODY_BYTES) {
        finish({ tooLarge: true });
        req.resume?.();
        return;
      }
      raw += typeof chunk === "string" ? chunk : chunk.toString("utf8");
    });
    req.on("end", () => {
      if (finished) return;
      if (!raw) {
        finish({ value: {} });
        return;
      }
      try {
        const parsed = JSON.parse(raw);
        if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) {
          finish({ value: {} });
          return;
        }
        finish({ value: parsed });
      } catch {
        finish({ value: {} });
      }
    });
    req.on("error", () => finish({ value: {} }));
  });
}

function send(res, result, isHead = false) {
  res.writeHead(result.status, result.headers);
  if (isHead) {
    res.end();
  } else {
    res.end(result.body);
  }
}

function sendJson(res, status, payload) {
  const body = Buffer.from(JSON.stringify(payload), "utf8");
  res.writeHead(status, {
    ...API_SECURITY_HEADERS,
    "Content-Type": "application/json; charset=utf-8",
  });
  res.end(body);
}

/**
 * Node.js request handler used by both Vercel Functions and Express.
 * `runtime.clientIp` / `runtime.isSecure` let the local server supply values derived from
 * its own trusted socket/proxy configuration instead of trusting client headers.
 */
export default async function handler(req, res, runtime = {}) {
  if (!req || !res) return;

  try {
    const method = String(req.method || "GET").toUpperCase();
    let url;
    try {
      url = new URL(req.url || "/api/auth", "http://localhost");
    } catch {
      sendJson(res, 400, { ok: false, error: "Bad request." });
      return;
    }
    const query = Object.fromEntries(url.searchParams.entries());
    const headers = req.headers && typeof req.headers === "object" ? req.headers : {};

    let body = {};
    if (method === "POST") {
      const parsed = await readJsonBody(req);
      if (parsed.tooLarge) {
        sendJson(res, 413, { ok: false, error: "Request is too large." });
        return;
      }
      body = parsed.value || {};
    }

    const forwardedIp = clientIpFromHeaders(headers);
    const clientIp = String(runtime.clientIp || forwardedIp || req.socket?.remoteAddress || "unknown");
    const forwardedProto = firstHeader(headers["x-forwarded-proto"]).split(",")[0].trim().toLowerCase();
    const isSecure =
      typeof runtime.isSecure === "boolean"
        ? runtime.isSecure
        : forwardedProto === "https" || Boolean(process.env.VERCEL);

    const result = await handleAuthRequest({
      method,
      query,
      body,
      headers,
      clientIp,
      isSecure,
    });
    send(res, result, method === "HEAD");
  } catch {
    sendJson(res, 500, { ok: false, error: "Authentication service error." });
  }
}
