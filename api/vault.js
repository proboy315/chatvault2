import { API_SECURITY_HEADERS, handleVaultRequest } from "./_vaultCore.js";

function sendJson(res, status, payload) {
  res.writeHead(status, {
    ...API_SECURITY_HEADERS,
    "Content-Type": "application/json; charset=utf-8",
  });
  res.end(Buffer.from(JSON.stringify(payload), "utf8"));
}

/**
 * Authenticated vault resource endpoint.
 * - GET /api/vault?folder=data&file=message_1.json
 * - GET /api/vault?folder=data&path=photos/photo.jpg   (supports Range)
 *
 * No vault file has a public URL. This handler is the only file-serving path, and it
 * verifies the HTTP-only session cookie before resolving a resource.
 */
export default function handler(req, res) {
  if (!req || !res) return;

  try {
    const method = String(req.method || "GET").toUpperCase();
    let url;
    try {
      url = new URL(req.url || "/api/vault", "http://localhost");
    } catch {
      sendJson(res, 400, { ok: false, error: "Bad request." });
      return;
    }

    const result = handleVaultRequest({
      method,
      query: Object.fromEntries(url.searchParams.entries()),
      headers: req.headers && typeof req.headers === "object" ? req.headers : {},
    });

    res.writeHead(result.status, result.headers);
    if (method === "HEAD") {
      res.end();
    } else {
      res.end(result.body);
    }
  } catch {
    sendJson(res, 500, { ok: false, error: "Vault service error." });
  }
}
