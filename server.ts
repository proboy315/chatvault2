import "dotenv/config";
import express from "express";
import type { Request, Response, NextFunction } from "express";
import path from "node:path";
import fs from "node:fs";

const rootDir = process.cwd();

// Explicit static file references so @vercel/nft bundles credential files if Express preset is used
const _nftTraceFiles = [
  path.join(process.cwd(), "data", "passcode.txt"),
  path.join(process.cwd(), "data1", "passcode.txt"),
  path.join(process.cwd(), "data2", "passcode.txt"),
  path.join(process.cwd(), "data", "auth.txt"),
];
void _nftTraceFiles;

let vaultCorePromise: Promise<typeof import("./api/_vaultCore.js")> | null = null;
function getVaultCore() {
  if (!vaultCorePromise) {
    vaultCorePromise = import("./api/_vaultCore.js");
  }
  return vaultCorePromise;
}

const PORT = 3000;
const app = express();

app.disable("x-powered-by");

// Preserve pre-parsed serverless request bodies so express.json() never hangs or overwrites req.body
app.use((req: Request, _res: Response, next: NextFunction) => {
  if (req.body !== undefined && req.body !== null) {
    if (typeof req.body === "string") {
      try {
        req.body = JSON.parse(req.body);
      } catch {
        req.body = {};
      }
    } else if (Buffer.isBuffer(req.body)) {
      try {
        req.body = JSON.parse(req.body.toString("utf8"));
      } catch {
        req.body = {};
      }
    }
    (req as unknown as { _body?: boolean })._body = true;
  }
  next();
});

app.use(express.json({ limit: "64kb" }));

// Block direct HTTP access to internal config & server files
app.use((req: Request, res: Response, next: NextFunction) => {
  const p = req.path.toLowerCase();
  if (
    p === "/package.json" ||
    p === "/tsconfig.json" ||
    p === "/metadata.json" ||
    p === "/vercel.json" ||
    p === "/vite.config.ts" ||
    p === "/server.ts" ||
    p === "/middleware.js" ||
    p.startsWith("/.env") ||
    p.startsWith("/api/_") ||
    p.startsWith("/assets/aistudio")
  ) {
    res.status(403).type("text/plain").send("Access Denied");
    return;
  }
  next();
});

// Server-side Vault Authentication & Encryption API
app.all("/api/auth", async (req: Request, res: Response) => {
  res.setHeader(
    "Cache-Control",
    "no-store, no-cache, must-revalidate, proxy-revalidate"
  );
  res.setHeader("X-Content-Type-Options", "nosniff");

  if (req.method === "OPTIONS") {
    res.status(204).end();
    return;
  }

  try {
    const { handleAuthRequest } = await getVaultCore();
    const forwarded = req.headers["x-forwarded-for"];
    const clientIp =
      (typeof forwarded === "string" ? forwarded.split(",")[0].trim() : "") ||
      req.socket?.remoteAddress ||
      "127.0.0.1";

    const result = await handleAuthRequest({
      method: req.method,
      query: req.query as Record<string, string>,
      body: req.body || {},
      clientIp,
    });

    res.status(result.status).json(result.payload);
  } catch {
    res.status(500).json({ ok: false, error: "Authentication service error." });
  }
});

// Strict Token-Protected Data Folders (/data, /data1, /data2)
const dataFolders = ["data", "data1", "data2"] as const;
for (const folder of dataFolders) {
  const folderDir = path.resolve(rootDir, folder);
  app.use(
    `/${folder}`,
    async (req: Request, res: Response, next: NextFunction) => {
      const lowerPath = req.path.toLowerCase();

      // Never expose credential files
      if (
        lowerPath.endsWith("/passcode.txt") ||
        lowerPath.endsWith("/secret.key") ||
        lowerPath.endsWith("/auth.txt") ||
        lowerPath === "/passcode.txt" ||
        lowerPath === "/secret.key" ||
        lowerPath === "/auth.txt"
      ) {
        res.status(403).type("text/plain").send("Access Denied");
        return;
      }

      // Block direct browser navigation to data files
      const fetchDest = req.headers["sec-fetch-dest"];
      if (fetchDest === "document") {
        res.status(403).type("text/plain").send("Access Denied");
        return;
      }

      const { getEnvSecretKey, verifyAccessToken } = await getVaultCore();
      const secretKey = getEnvSecretKey();
      const headerToken = req.headers["x-vault-token"];
      const queryToken = req.query.vt;
      const token =
        (typeof headerToken === "string" ? headerToken : "") ||
        (typeof queryToken === "string" ? queryToken : "");

      const valid = await verifyAccessToken(token, secretKey);
      if (!valid) {
        res
          .status(403)
          .setHeader("Cache-Control", "no-store")
          .type("text/plain")
          .send("Unauthorized");
        return;
      }

      res.setHeader(
        "Cache-Control",
        "no-store, no-cache, must-revalidate, proxy-revalidate"
      );
      res.setHeader("X-Robots-Tag", "noindex, nofollow");
      next();
    },
    express.static(folderDir, { dotfiles: "deny", index: false })
  );
}

function mountStaticDist() {
  const distPath = path.resolve(rootDir, "dist");
  app.use(express.static(distPath, { index: false }));
  app.get("*", (_req: Request, res: Response) => {
    const indexFile = path.join(distPath, "index.html");
    if (fs.existsSync(indexFile)) {
      res.sendFile(indexFile);
    } else {
      res.status(404).send("Not Found");
    }
  });
}

async function startLocalServer() {
  if (process.env.NODE_ENV !== "production") {
    const { createServer: createViteServer } = await import("vite");
    const vite = await createViteServer({
      server: {
        middlewareMode: true,
        hmr: process.env.DISABLE_HMR !== "true",
        watch: process.env.DISABLE_HMR === "true" ? null : {},
      },
      appType: "spa",
    });
    app.use(vite.middlewares);
  } else {
    mountStaticDist();
  }

  app.listen(PORT, "0.0.0.0", () => {
    console.log(`Vault server listening on http://0.0.0.0:${PORT}`);
  });
}

if (process.env.VERCEL) {
  mountStaticDist();
} else {
  startLocalServer();
}

export default app;
