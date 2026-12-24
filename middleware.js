/**
 * Vercel Routing Middleware — legacy path guard.
 *
 * Why this exists:
 * The GitHub sync used by this project uploads added/changed files but does not delete
 * files removed from the workspace. Older versions of the vault shipped a public
 * `public/assets/aistudio/*` folder (browsing log, saved page, screenshot) and kept
 * credentials in `data/`. The current build no longer copies any of those into `dist/`
 * (see `publicDir` in vite.config.ts and scripts/verify-dist.mjs), and vault files are
 * served only through the session-protected /api/vault function.
 *
 * As defense in depth, this edge middleware answers 404 for those legacy paths if they
 * ever become reachable again. It deliberately matches ONLY those prefixes, so the app
 * shell, /api/*, fonts, brand images and fingerprinted assets are untouched.
 */
export const config = {
  matcher: [
    "/data",
    "/data/:path*",
    "/data1",
    "/data1/:path*",
    "/data2",
    "/data2/:path*",
    "/public/:path*",
    "/assets/aistudio/:path*",
    "/.aistudio/:path*",
    "/passcode.txt",
  ],
};

export default function middleware() {
  return new Response("Not Found", {
    status: 404,
    headers: {
      "Content-Type": "text/plain; charset=utf-8",
      "Cache-Control": "no-store, max-age=0",
      "X-Content-Type-Options": "nosniff",
      "X-Robots-Tag": "noindex, nofollow, noarchive",
    },
  });
}
