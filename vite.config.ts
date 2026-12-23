import tailwindcss from "@tailwindcss/vite";
import react from "@vitejs/plugin-react";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { defineConfig, type Plugin } from "vite";

const rootDir = path.dirname(fileURLToPath(import.meta.url));

// Mirrors the HTTP header set in server.ts / vercel.json. The meta tag is a defense-in-depth
// fallback for static preview hosts that do not apply custom response headers.
// frame-ancestors cannot be delivered through a meta element; the HTTP header covers it.
const META_CSP = [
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
].join("; ");

function productionCspMeta(): Plugin {
  return {
    name: "chatvault-production-csp-meta",
    apply: "build",
    transformIndexHtml(html) {
      const meta = `    <meta http-equiv="Content-Security-Policy" content="${META_CSP}" />\n`;
      if (!html.includes("<head>")) return html;
      return html.replace("<head>", `<head>\n${meta}`);
    },
  };
}

export default defineConfig({
  plugins: [react(), tailwindcss(), productionCspMeta()],
  resolve: {
    alias: {
      "@": rootDir,
    },
  },
  build: {
    target: "es2022",
  },
  server: {
    // Development hardening only; production never serves project files directly.
    fs: {
      strict: true,
      deny: ["data/**", "data1/**", "data2/**", ".env*", ".git/**", "api/**", "server.ts"],
    },
  },
});
