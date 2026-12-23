# Our Secret Vault

A private, `noindex` love archive for two — conversations, photographs and milestones behind a
server-verified passphrase. Built with React 19, Vite 6, Tailwind CSS 4, Express and Vercel
Functions.

> **Private by design.** The vault is not a public website. There is no sitemap and the
> `noindex` policy is deliberate. Search engines, answer engines and LLM crawlers are
> discouraged in `robots.txt`, in the HTML metadata, in the API responses and in every HTTP
> response header. Do not add public marketing pages or indexable routes to this project.

## Security model (what changed)

| Area | Before | Now |
| --- | --- | --- |
| Vault files | `vite.config.ts` copied message JSON into `dist/`; anyone could read it | Build no longer includes vault files; `scripts/verify-dist.mjs` fails the build if any unexpected file reaches `dist/` |
| Access token | HMAC token kept in `sessionStorage`, readable by any script, sent in `X-Vault-Token` and `?vt=` URLs | HMAC-signed session in an `HttpOnly; SameSite=Strict; Secure` cookie; JavaScript never sees it |
| Passphrase record | Reversible AES record encrypted with the same `KEY` used for sessions | New records are salted **scrypt** hashes (`npm run passcode:set`); legacy `PROBOY-TXT-V1` records still verify when `KEY` is set |
| Password checking | Client-influenced “setup” flow; device-ID path; small cooldown | No unauthenticated setup/device path; server-side login only, 5 attempts per 15 minutes (then 15-minute cooldown) |
| Logout | Cookie/token remained valid after sign-out | Cookie is cleared and the token is revoked on that server instance |
| Vault URLs | `/data/message_1.json`, `/data/...` static / token-in-query | Only `/api/vault` (session-protected, allowlisted, path-confined); no public `/data` route exists |
| Browser “protection” | `debugger` traps, blocked keyboard shortcuts/clipboard, fetch monkey-patching, console silencing | Removed. It broke accessibility and did not stop anyone. Real server-side controls replaced it |
| Headers | Partial, included obsolete `X-XSS-Protection: 1` | CSP, HSTS on HTTPS, `frame-ancestors 'none'`, `nosniff`, `no-referrer`, Permissions-Policy, COOP/CORP and `X-Robots-Tag` |
| Third parties | Google Fonts, remote portrait, remote background video (which was 404) | Fonts and portrait are self-hosted; the backdrop is CSS-only; the CSP is `'self'` for scripts, fonts and connections |
| Leaked artifacts | A browsing/network log, a saved HTML page and a screenshot were served from `public/assets/aistudio` | Removed from the working tree; the build output no longer contains them |

The server refuses malformed vault paths, hidden files, symlink escapes, unexpected file
extensions and unauthenticated requests. API responses are `no-store` and carry
`X-Robots-Tag: noindex, nofollow, noarchive`.

## Important: history and exposure

The upstream repository is public and the leaked log/page/screenshot exist in earlier commits.
Removing them from the current working tree does **not** remove them from GitHub history, forks
or caches, and no commit or push was made as part of this work.

Before treating the vault as private:

1. Make the GitHub repository **private** (or delete it after preserving what you need).
2. Purge the leaked files and old passcode records from **all Git history** with a reviewed tool
   such as `git filter-repo`, then force-push only if you accept the collaboration impact.
3. Treat anything in the old `public/assets/aistudio` log as compromised: revoke tokens,
   sessions or API keys that may have been captured there. Do not reuse them.
4. Rotate `SESSION_SECRET` and any old `KEY`. Prefer a fresh scrypt passcode with
   `npm run passcode:set`.
5. Keep real vault data, `data/passcode.txt` and `.env.local` out of version control. The demo
   `data/message_1.json` and legacy encrypted passcode are still in the original history.

## Requirements

- Node.js **20 or newer** (tested on 20.20)
- npm (a `package-lock.json` is included)
- For Vercel: Node runtime functions; no database is required for the current file layout

## Local setup

```bash
npm ci
cp .env.example .env.local
# Generate a random session secret and paste it into SESSION_SECRET:
openssl rand -base64 48

npm run passcode:set        # prompts twice, never echoes, writes a scrypt hash
npm run dev                 # http://localhost:3000 (Vite + API)
```

`npm run passcode:set` overwrites `data/passcode.txt` with a salted scrypt hash
(N=131072, r=8, p=1). Scripted setup is supported:

```bash
printf '%s' "$LONG_PASSPHRASE" | npm run passcode:set -- --stdin
npm run passcode:set -- --file /tmp/test-vault/passcode.txt   # tests/migration
```

Environment variables (see `.env.example`):

| Variable | Required | Purpose |
| --- | --- | --- |
| `SESSION_SECRET` | yes for scrypt passcodes | Signs the session cookie; use 32+ random characters. Rotating it ends every session immediately. |
| `KEY` | only for legacy records | Decrypts/verifies an existing `PROBOY-TXT-V1` passcode. If `SESSION_SECRET` is absent, a domain-separated session key is derived from `KEY`. |
| `VAULT_ROOT` | optional | Root containing the private `data/`, `data1/`, `data2/` folders. Defaults to the project root. Useful for a mounted secret volume. |
| `PORT`, `HOST`, `TRUST_PROXY` | optional, local server | `PORT` defaults to 3000 and `HOST` to `127.0.0.1` (loopback); set `HOST=0.0.0.0` only when a container or proxy must reach it, and `TRUST_PROXY=1` only behind a trusted reverse proxy. |

If configuration is incomplete, the lock screen shows an owner checklist and the API keeps
returning `503`/locked states. Missing credentials are never guessed or generated at runtime.

## Vault file layout

```
data/
  passcode.txt          # scrypt hash (or legacy encrypted record) — never served
  message_1.json        # Instagram-style export: { participants, messages }
  stories.json          # optional: { ig_stories: [...] }
  tiktok_chats.json     # optional: [{ From, Date, Content }]
  photos/…, videos/…    # media referenced by relative paths inside the JSON
data1/, data2/          # optional additional conversations, same layout
```

Allowed reads through `/api/vault`:

```text
GET /api/vault?folder=data&file=message_1.json      → JSON (allowlisted names only)
GET /api/vault?folder=data&path=photos/photo.jpg    → media (allowlisted MIME types, Range supported)
```

The client no longer loads third-party media. External `http(s)` URIs in old exports are ignored
inside the vault so opening the archive cannot notify an outside server.

## Production

```bash
npm run build      # vite build + verify-dist (fails on any unexpected public file)
npm start          # Express in production mode, serves dist/ + secured APIs
```

`npm run preview` is an alias for the same production-mode Express server. **A bare static
host serving only `dist/index.html` cannot unlock the vault** — by design, the passphrase check
and session cookie are server-side. Use `npm run dev`, `npm start`, or deploy to Vercel with the
required environment variables.

### Vercel

- `vercel.json` declares the build/output and bundles `data/**` privately into
  `api/auth.js` and `api/vault.js` with `functions.includeFiles`.
- Add `SESSION_SECRET` (and optionally `KEY` during migration) in Project → Settings →
  Environment Variables. Function memory of at least 512 MB is recommended for the scrypt cost.
- `/data/*` is not in `dist/`, is not rewritten to a function, and has no public route.
- Security headers (CSP, HSTS, frame denial, `X-Robots-Tag`, etc.) are applied in
  `vercel.json`; the HTML also carries a CSP meta fallback for static previews.

## Operational limits (read before trusting it with more data)

- **Rate limiting and logout revocation are in-memory per server instance.** They work on the
  local Express server and per warm Vercel instance, but are not a distributed store. Rotating
  `SESSION_SECRET` invalidates every session everywhere. For strict multi-instance revocation or
  distributed throttling, connect a shared store (for example Upstash Redis) before scaling.
  This dependency is intentionally not added without your credentials/approval.
- **Large media on Vercel:** reading media from a function is suitable for modest files. Very
  large photos/videos should move to private object storage and be served with short-lived
  signed URLs; the current code streams byte ranges and works well on the Express server.
- **Passphrase recovery:** there is none. If the passphrase is lost, only a server operator who
  can run the CLI can set a new one; that does not recover encrypted legacy records without
  their original `KEY`.
- **Not audited externally.** These are engineering controls, not a penetration-test report or
  a claim of a particular SEO/security score. No comparable Lighthouse/SEO audit was run.
- **Accessibility:** the new lock screen, boot and error states were built with labels, focus
  states, live regions and reduced-motion support. Older in-vault screens were only partially
  audited: primary controls now carry accessible names, but the deeper modals (statistics,
  gallery, stories, settings, music player) were not exhaustively reviewed, so icon-only
  controls without names may remain there.
- **A bare static preview cannot sign in.** If `dist/` is served by a static file host without
  `/api/auth`, the lock screen deliberately disables the input and explains that the secured
  service is unavailable. Run `npm run dev`, `npm start` or deploy to Vercel for a working vault.

## Verification commands

```bash
npm run lint     # TypeScript check
npm run build    # production bundle + fail-closed public-file allowlist
npm audit        # dependency advisories (currently zero known)
```

An isolated production-mode API check used during this work exercised: no public data route,
401 without a session, successful scrypt login, HttpOnly/SameSite cookie flags, allowlisted
vault reads, traversal/hidden-file rejection, wrong-origin rejection, logout cookie clearing
and token replay rejection, 429 throttling with `Retry-After`, and a 413 on oversized bodies.

A real Chromium pass (isolated from project dependencies) then checked desktop 1440×1000,
mobile 390×844 and narrow 360×740 layouts: the lock screen renders from self-hosted fonts with
no overflow, wrong passphrases stay locked, the correct passphrase opens the lazily loaded
vault, the session cookie is empty to `document.cookie`, and there are no external requests or
page errors. A bare static preview stayed locked with zero `/api/vault` requests. axe-core
(WCAG 2 A/AA) reported zero violations on both lock-screen sizes and the vault chooser; the
chat view initially exposed one legacy issue — faint sent-bubble text/timestamps — which was
fixed with theme contrast tokens. These are narrow checks, not a full audit or a score claim.

No commits were created and nothing was pushed. Dependencies were refreshed within the
versions allowed by the existing ranges after removing the unused Gemini dependency; the
initial install was audited clean.
