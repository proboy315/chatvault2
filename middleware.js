const TOKEN_CONTEXT = "VAULT_ACCESS_V1:";

export const config = {
  matcher: ["/data/:path*", "/data1/:path*", "/data2/:path*"],
};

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

async function verifyEdgeToken(token, secretKey) {
  if (!token || !secretKey) return false;
  const parts = token.split(".");
  if (parts.length !== 3) return false;
  const [expStr, nonce, sigHex] = parts;
  const exp = Number(expStr);
  if (!Number.isFinite(exp) || exp <= Date.now() || !nonce) return false;
  const sigBytes = hexToBytes(sigHex);
  if (!sigBytes) return false;

  try {
    const hmacKey = await crypto.subtle.importKey(
      "raw",
      new TextEncoder().encode(secretKey),
      { name: "HMAC", hash: "SHA-256" },
      false,
      ["verify"]
    );
    return await crypto.subtle.verify(
      "HMAC",
      hmacKey,
      sigBytes,
      new TextEncoder().encode(`${TOKEN_CONTEXT}${expStr}.${nonce}`)
    );
  } catch {
    return false;
  }
}

function deny() {
  return new Response("Access Denied", {
    status: 403,
    headers: {
      "Content-Type": "text/plain; charset=utf-8",
      "Cache-Control": "no-store, no-cache, must-revalidate",
      "X-Robots-Tag": "noindex, nofollow",
    },
  });
}

export default async function middleware(request) {
  const url = new URL(request.url);
  const pathname = url.pathname.toLowerCase();

  // Never allow browser or external access to credential files
  if (
    pathname.endsWith("/passcode.txt") ||
    pathname.endsWith("/secret.key") ||
    pathname.endsWith("/auth.txt")
  ) {
    return deny();
  }

  // Never allow direct address-bar / document navigation to data files
  const fetchDest = request.headers.get("sec-fetch-dest");
  if (fetchDest === "document" || fetchDest === "iframe") {
    return deny();
  }

  const secretKey = (process.env.KEY || process.env.SECRET_KEY || "").trim();
  if (!secretKey) {
    return deny();
  }

  const token =
    request.headers.get("x-vault-token") || url.searchParams.get("vt") || "";
  const valid = await verifyEdgeToken(token, secretKey);
  if (!valid) {
    return deny();
  }

  return new Response(null, {
    headers: {
      "x-middleware-next": "1",
    },
  });
}
