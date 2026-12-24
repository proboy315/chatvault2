import "dotenv/config";
import express from "express";
import type { Request, Response, NextFunction } from "express";
import path from "node:path";
import fs from "node:fs";
import { fileURLToPath } from "node:url";
import authHandler from "./api/auth.js";
import vaultHandler from "./api/vault.js";

const rootDir = path.dirname(fileURLToPath(import.meta.url));
const isProduction = process.env.NODE_ENV === "production";
const port = Number(process.env.PORT) > 0 ? Number(process.env.PORT) : 3000;
const host = process.env.HOST?.trim() || "127.0.0.1";
const trustProxy = process.env.TRUST_PROXY === "1";

if (process.env.VERCEL) {
  // On Vercel this module is not the entry point; api/auth.js and api/vault.js are.
  // Keeping a plain default export makes the module harmless if a bundler imports it.
} else {
  startLocalServer().catch((error) => {
    console.error("Unable to start ChatVault server:", error instanceof Error ? error.message : error);
    process.exitCode = 1;
  });
}

/* ------------------------------- Middleware -------------------------------- */

function applySecurityHeaders(req: Request, res: Response, next: NextFunction) {
  res.setHeader("X-Content-Type-Options", "nosniff");
  res.setHeader("X-Frame-Options", "DENY");
  res.setHeader("Referrer-Policy", "no-referrer");
  res.setHeader("X-XSS-Protection", "0");
  res.setHeader("X-Robots-Tag", "noindex, nofollow, noarchive");
  res.setHeader("Cross-Origin-Opener-Policy", "same-origin");
  res.setHeader("Cross-Origin-Resource-Policy", "same-origin");
  res.setHeader(
    "Permissions-Policy",
    "accelerometer=(), autoplay=(self), camera=(), geolocation=(), gyroscope=(), magnetometer=(), microphone=(), payment=(), usb=()"
  );

  if (isProduction) {
    // The production SPA uses no inline <script>. Inline styles are still used by React
    // style props and Tailwind utilities, so style-src keeps 'unsafe-inline' only there.
    res.setHeader(
      "Content-Security-Policy",
      [
        "default-src 'self'",
        "script-src 'self'",
        "style-src 'self' 'unsafe-inline'",
        "img-src 'self' data: blob:",
        "media-src 'self' blob:",
        "font-src 'self'",
        "connect-src 'self'",
        "object-src 'none'",
        "base-uri 'none'",
        "form-action 'self'",
        "frame-ancestors 'none'",
        "manifest-src 'self'",
        "worker-src 'self' blob:",
      ].join("; ")
    );

    if (req.secure) {
      res.setHeader("Strict-Transport-Security", "max-age=63072000; includeSubDomains");
    }
  }
  next();
}

function decodePath(value: string): string | null {
  let current = value;
  for (let pass = 0; pass < 3; pass += 1) {
    let decoded: string;
    try {
      decoded = decodeURIComponent(current);
    } catch {
      return null;
    }
    if (decoded === current) return current;
    current = decoded;
  }
  return current;
}

/**
 * Defense in depth: even if a sensitive file is accidentally placed in a served directory,
 * there is no public route to it. Vault files are only reachable through /api/vault.
 */
function blockPrivatePaths(req: Request, res: Response, next: NextFunction) {
  const decoded = decodePath(req.path || "/");
  if (decoded === null) {
    res.status(400).type("text/plain").send("Bad request");
    return;
  }

  const lower = decoded.toLowerCase();
  const segments = lower.split("/").filter(Boolean);

  const isPrivateVaultPath = segments.some(
    (segment, index) =>
      (index === 0 && (/^data[12]?$/.test(segment) || segment === "public")) ||
      segment === ".git" ||
      segment === ".vercel" ||
      segment === ".aistudio" ||
      segment === "aistudio" ||
      segment.startsWith(".env")
  );
  const isPrivateFile = /(?:^|\/)(?:server\.ts|middleware\.js|package\.json|package-lock\.json|tsconfig\.json|vercel\.json|metadata\.json|vite\.config\.ts)$/.test(
    lower
  );
  const isInternalApi = lower.startsWith("/api/_");

  if (isPrivateVaultPath || isPrivateFile || isInternalApi) {
    res.status(404).type("text/plain").send("Not found");
    return;
  }

  // Vite's dev-only /@fs/ transport can otherwise read files under the project root.
  if (lower.startsWith("/@fs/")) {
    const withoutPrefix = lower.slice("/@fs/".length);
    if (
      /(?:^|\/)(?:\.env[^/]*|\.git(?:\/|$)|data[12]?\/|public\/|aistudio\/)/.test(withoutPrefix) ||
      /(?:^|\/)(?:public|aistudio)(?:\/|$)/.test(withoutPrefix) ||
      /(?:^|\/)(?:api\/_|server\.ts$|package(?:-lock)?\.json$|tsconfig\.json$)/.test(withoutPrefix)
    ) {
      res.status(404).type("text/plain").send("Not found");
      return;
    }
  }

  next();
}

/* ---------------------------------- App ------------------------------------ */

export async function startLocalServer() {
  const app = express();
  app.disable("x-powered-by");
  app.set("trust proxy", trustProxy ? 1 : false);
  app.use(applySecurityHeaders);
  app.use(blockPrivatePaths);

  app.all("/api/auth", (req: Request, res: Response) => {
    void authHandler(req, res, { clientIp: req.ip, isSecure: req.secure });
  });
  app.all("/api/vault", (req: Request, res: Response) => {
    vaultHandler(req, res);
  });
  app.use("/api", (_req: Request, res: Response) => {
    res.status(404).json({ ok: false, error: "Not found." });
  });

  if (isProduction) {
    const distDir = path.resolve(rootDir, "dist");
    const indexFile = path.join(distDir, "index.html");
    if (!fs.existsSync(indexFile)) {
      throw new Error("Production build not found. Run `npm run build` before `npm start`.");
    }

    app.use(
      express.static(distDir, {
        index: false,
        dotfiles: "deny",
        redirect: false,
        maxAge: 0,
        setHeaders: (res, filePath) => {
          if (/[\\/]assets[\\/].*-[A-Za-z0-9_-]{6,}\.(?:js|css|woff2)$/.test(filePath)) {
            res.setHeader("Cache-Control", "public, max-age=31536000, immutable");
          } else {
            res.setHeader("Cache-Control", "no-cache");
          }
        },
      })
    );

    app.get("*", (req: Request, res: Response, next: NextFunction) => {
      if (path.extname(req.path)) {
        next();
        return;
      }
      res.setHeader("Cache-Control", "no-cache");
      res.sendFile(indexFile);
    });
  } else {
    const { createServer: createViteServer } = await import("vite");
    const vite = await createViteServer({
      server: {
        middlewareMode: true,
        hmr: process.env.DISABLE_HMR !== "true",
        watch: process.env.DISABLE_HMR === "true" ? null : {},
        fs: {
          strict: true,
          deny: ["data/**", "data1/**", "data2/**", ".env*", ".git/**", "api/**", "server.ts"],
        },
      },
      appType: "spa",
    });
    app.use(vite.middlewares);
  }

  app.use((_req: Request, res: Response) => {
    res.status(404).type("text/plain").send("Not found");
  });

  await new Promise<void>((resolve, reject) => {
    const server = app.listen(port, host, () => resolve());
    server.once("error", reject);
  });

  const shownHost = host === "0.0.0.0" ? "localhost" : host;
  console.log(
    `ChatVault ${isProduction ? "production" : "development"} server listening on http://${shownHost}:${port}`
  );
  if (!process.env.SESSION_SECRET && !process.env.KEY && !process.env.SECRET_KEY) {
    console.warn(
      "Vault login is locked until SESSION_SECRET (32+ characters) is configured. See .env.example."
    );
  }
  return app;
}

export default startLocalServer;
