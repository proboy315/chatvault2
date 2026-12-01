import { handleAuthRequest } from "./_vaultCore.js";

const SECURITY_HEADERS = {
  "Content-Type": "application/json; charset=utf-8",
  "Cache-Control": "no-store, no-cache, must-revalidate, proxy-revalidate",
  "X-Content-Type-Options": "nosniff",
};

function sendNodeJson(res, statusCode, payload) {
  const json = JSON.stringify(payload);
  for (const [k, v] of Object.entries(SECURITY_HEADERS)) {
    res.setHeader(k, v);
  }
  res.statusCode = statusCode;
  res.end(json);
}

async function readNodeBody(req) {
  if (req.body !== undefined && req.body !== null) {
    if (typeof req.body === "string") {
      try {
        return JSON.parse(req.body);
      } catch {
        return {};
      }
    }
    if (Buffer.isBuffer(req.body) || req.body instanceof Uint8Array) {
      try {
        return JSON.parse(Buffer.from(req.body).toString("utf8"));
      } catch {
        return {};
      }
    }
    if (typeof req.body === "object") {
      return req.body;
    }
  }

  const method = (req.method || "GET").toUpperCase();
  if (method === "GET" || method === "HEAD" || method === "OPTIONS") {
    return {};
  }

  return await new Promise((resolve) => {
    let raw = "";
    let settled = false;
    const finish = (val) => {
      if (!settled) {
        settled = true;
        resolve(val);
      }
    };

    req.on("data", (chunk) => {
      raw += typeof chunk === "string" ? chunk : Buffer.from(chunk).toString("utf8");
      if (raw.length > 65536) {
        finish({});
      }
    });
    req.on("end", () => {
      if (!raw) {
        finish({});
        return;
      }
      try {
        finish(JSON.parse(raw));
      } catch {
        finish({});
      }
    });
    req.on("error", () => finish({}));
  });
}

export default async function handler(req, res) {
  // Support Web Standard Request -> Response signature if invoked without Node `res`
  if (!res && req && typeof req.headers?.get === "function") {
    try {
      const method = (req.method || "GET").toUpperCase();
      if (method === "OPTIONS") {
        return new Response(null, { status: 204, headers: SECURITY_HEADERS });
      }
      const url = new URL(req.url || "http://localhost/api/auth");
      const query = Object.fromEntries(url.searchParams.entries());
      let body = {};
      if (method === "POST") {
        try {
          body = await req.json();
        } catch {
          body = {};
        }
      }
      const forwarded = req.headers.get("x-forwarded-for") || "";
      const clientIp = forwarded.split(",")[0].trim() || "127.0.0.1";

      const result = await handleAuthRequest({
        method,
        query,
        body,
        clientIp,
      });

      return new Response(JSON.stringify(result.payload), {
        status: result.status,
        headers: SECURITY_HEADERS,
      });
    } catch {
      return new Response(
        JSON.stringify({ ok: false, error: "Authentication service error." }),
        { status: 500, headers: SECURITY_HEADERS }
      );
    }
  }

  // Standard Node.js (IncomingMessage, ServerResponse) handler
  const method = (req.method || "GET").toUpperCase();
  if (method === "OPTIONS") {
    for (const [k, v] of Object.entries(SECURITY_HEADERS)) {
      res.setHeader(k, v);
    }
    res.statusCode = 204;
    res.end();
    return;
  }

  try {
    const forwarded = req.headers?.["x-forwarded-for"];
    const clientIp =
      (typeof forwarded === "string" ? forwarded.split(",")[0].trim() : "") ||
      req.socket?.remoteAddress ||
      "127.0.0.1";

    let urlQuery = {};
    try {
      const parsedUrl = new URL(req.url || "/api/auth", "http://localhost");
      urlQuery = Object.fromEntries(parsedUrl.searchParams.entries());
    } catch {
      urlQuery = {};
    }

    const query = {
      ...urlQuery,
      ...(req.query && typeof req.query === "object" ? req.query : {}),
    };

    const body = await readNodeBody(req);

    const result = await handleAuthRequest({
      method,
      query,
      body: body || {},
      clientIp,
    });

    sendNodeJson(res, result.status, result.payload);
  } catch {
    sendNodeJson(res, 500, { ok: false, error: "Authentication service error." });
  }
}
