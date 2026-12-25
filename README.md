# Our Secret Vault

A private, `noindex` archive for two — conversations, photographs and milestones behind a
server-verified passphrase. Built with React 19, Vite 6, Tailwind CSS 4, Express and Vercel
Functions.

> **Private by design.** This is not a public website. There is no sitemap and the `noindex`
> policy is deliberate: search engines, answer engines and LLM crawlers are discouraged in
> `robots.txt`, the HTML metadata, the API responses and every HTTP response header.

## Security model

| Area | Old behaviour | Current behaviour |
| --- | --- | --- |
| Public build | Vite copied `public/assets/aistudio/*` (browsing log, saved page, screenshot) and, once, `message_1.json` into `dist/` | Only the `static/` folder is copied. `scripts/verify-dist.mjs` fails the build if any unexpected file reaches `dist/` |
| Vault files | Static JSON under `/data/*`, behind an edge token check | No static vault route. Reads go through `/api/vault`, which requires an HTTP-only session cookie and an allowlist |
| Browser token | HMAC token in `sessionStorage`, `X-Vault-Token` header, `?vt=` media URLs | HMAC-signed session in an `HttpOnly; SameSite=Strict; Secure` cookie; JavaScript never sees it |
| Passphrase record | Reversible AES record encrypted with the same `KEY` used for sessions | Salted **scrypt** hash (`npm run passcode:set`). Legacy `PROBOY-TXT-V1` records are only verified when `KEY` is set |
| Password checking | Unauthenticated setup and device-ID paths; 30-second cooldown | No setup/device path. Five failures → 15 min lock, escalating to 1 h → 6 h → 24 h |
| Logout | Token stayed valid | Cookie cleared and the token revoked on that server instance; `SESSION_SECRET` rotation revokes everywhere |
| Encryption at rest | None (messages plaintext) | Optional AES-256-GCM sealing of every vault file under `VAULT_DATA_KEY` (`npm run vault:seal`) |
| Browser “protection” | `debugger` traps, blocked shortcuts, fetch monkey-patching, console silencing | Removed. Those broke accessibility and blocked nobody |
| Headers | Partial | CSP, HSTS, `frame-ancestors 'none'`, `nosniff`, `no-referrer`, Permissions-Policy, COOP/CORP, `X-Robots-Tag` |
| Third parties | Google Fonts, remote portrait, remote background video (404) | Self-hosted fonts (Jakarta, Bebas Neue, Instrument Serif — OFL, in `static/fonts`) and portrait; CSS-only backdrop; CSP is `'self'` for scripts, fonts and connections |

### What is intentionally NOT claimed

- **Not end-to-end encrypted (E2E).** The passphrase unlocks a server session; the server
  decrypts sealed files in memory to answer the authenticated request. A full E2E design
  (key derived only in the browser, server never able to decrypt) is a different
  architecture and was not adopted without your approval. It would also make server-side
  search, statistics and media streaming unavailable as they exist today.
- **Rate limits and logout revocation are per server instance.** They live in memory, so
  serverless cold starts and parallel instances do not share them. Rotating
  `SESSION_SECRET` is the reliable global revocation. Distributed throttling needs a shared
  store (e.g. Upstash Redis) and credentials you have not provided.
- **No external audit or score was run.** These are engineering controls, not a
  penetration-test certificate.

## Deploying to Vercel

The repository sync used by this project uploads added/changed files but **does not delete
files removed from the workspace**. Old copies of `public/assets/aistudio/*`,
`data/passcode.txt`, `middleware.js`, `.aistudio/` and `src/utils/antiDevtools.ts` can
therefore still exist in the GitHub repository. The app is built to stay safe anyway:

- `vite.config.ts` pins `publicDir` to `static/`. The stray `public/` folder is ignored, so
  leaked artifacts cannot reach `dist/` again.
- `scripts/verify-dist.mjs` runs after every build and fails closed on any unexpected public
  file, suspicious filename, missing `noindex` meta tag, or inline `<script>`.
- `middleware.js` is a small edge guard that returns `404` for `/data*`, `/data1*`, `/data2*`,
  `/public/*`, `/assets/aistudio/*`, `/.aistudio/*` and `/passcode.txt`.
- Vault files are never static output. On Vercel they are bundled privately into functions
  via `functions.includeFiles` in `vercel.json` and served only by `/api/vault`.

Steps:

1. **Make the GitHub repository private.** Do this first; history and old files remain
   public otherwise. Then delete the stale files in GitHub (or with a reviewed
   `git rm` + history purge). Deployment Protection (**All Deployments**) is also
   recommended so preview URLs are not publicly reachable.
2. **Set environment variables** (Production and Preview):
   - `SESSION_SECRET` — random, 32+ characters.
   - `VAULT_PASSCODE_HASH` — run `npm run passcode:set -- --print` locally and paste the
     printed `scrypt$…` line. This keeps the hash out of Git.
   - Remove the old `KEY` unless you deliberately need the legacy record; `KEY` alone
     re-enables the old reversible passcode.
   - Optional: `VAULT_DATA_KEY` for encryption at rest (see below).
3. **Commit/push all updated files**, including the new `static/` folder, `api/vault.js`,
   `scripts/*`, and `middleware.js`. Deletions you can perform on GitHub are welcome, but
   the build no longer depends on them.
4. **Redeploy.** The previous failure
   (`unexpected public file: assets/aistudio/…`) cannot recur because those paths are no
   longer part of Vite's input.

Environment variables (see `.env.example`):

| Variable | Required | Purpose |
| --- | --- | --- |
| `SESSION_SECRET` | yes | Signs the session cookie; 32+ random characters. Rotating it ends every session. |
| `VAULT_PASSCODE_HASH` | recommended | Salted scrypt record(s) from `npm run passcode:set -- --print`. Checked together with any record in `data/passcode.txt`. |
| `VAULT_DATA_KEY` | only for sealed files | 32+ random characters. Derives the AES-256-GCM key used by `npm run vault:seal`. |
| `KEY` | legacy only | Verifies an existing `PROBOY-TXT-V1` record. Not used for scrypt passcodes. |
| `VAULT_ROOT`, `PORT`, `HOST`, `TRUST_PROXY` | optional, local server | `VAULT_ROOT` defaults to the project root, `PORT` to 3000 and `HOST` to `127.0.0.1`. Set `HOST=0.0.0.0` only when a container or proxy must reach the server. |
| `NODE_VERSION` / `engines` | — | `package.json` pins `"node": "22.x"` so Vercel does not auto-upgrade to a future major. |

If configuration is incomplete the lock screen shows an owner checklist and the API stays
locked. Missing credentials are never guessed or generated at runtime. `GET /api/auth?action=status`
returns only `{ ok, configured }`; which secret is missing is not exposed.

## Local setup

```bash
npm ci
cp .env.example .env.local
# SESSION_SECRET: openssl rand -base64 48
npm run passcode:set              # writes data/passcode.txt (scrypt hash, mode 600)
# or: npm run passcode:set -- --print   (prints the hash for an env var; writes no file)
npm run dev                       # http://localhost:3000 (Vite + API)
```

Scripted setup:

```bash
printf '%s' "$LONG_PASSPHRASE" | npm run passcode:set -- --stdin
printf '%s' "$LONG_PASSPHRASE" | npm run passcode:set -- --stdin --print
npm run passcode:set -- --file /tmp/test-vault/passcode.txt
```

Passphrase rules: at least 12 characters (use a unique 20+ character passphrase), no
leading/trailing spaces, not a single repeated character. There is no recovery; a server
operator can only replace the hash.

### Encryption at rest (optional but recommended if data ever enters Git)

```bash
# VAULT_DATA_KEY=<32+ random chars> in .env.local or the environment
npm run vault:seal -- --dry-run     # preview
npm run vault:seal                  # seals data/, data1/, data2/ in place
```

- Every file except `passcode.txt` becomes `CVSEAL1:` + base64(AES-256-GCM). Already-sealed
  files are skipped; plaintext files remain readable (mixed vaults are fine).
- The key is read from the environment only. With sealed files present and no valid
  `VAULT_DATA_KEY`, `/api/vault` answers `503` instead of returning ciphertext.
- Media byte ranges still work: sealed media is decrypted in memory; plaintext media keeps
  the low-memory range read.
- Keep the key backed up. Losing it makes sealed files unrecoverable.

## Vault file layout

```
data/
  passcode.txt          # scrypt hash (or legacy record) — never served
  message_1.json        # Instagram-style export: { participants, messages }
  stories.json          # optional: { ig_stories: [...] }
  tiktok_chats.json     # optional: [{ From, Date, Content }]
  photos/…, videos/…    # media referenced by relative paths inside the JSON
data1/, data2/          # optional additional conversations, same layout
```

Allowed reads through `/api/vault` (session required):

```text
GET /api/vault?folder=data&file=message_1.json      → JSON (allowlisted names only)
GET /api/vault?folder=data&path=photos/photo.jpg    → media (allowlisted MIME types, Range supported)
```

The client does not load third-party media. External `http(s)` URIs in old exports are
ignored inside the vault so opening the archive cannot notify an outside server.

On Vercel, `functions.includeFiles` bundles `data/**` into the functions. That covers the
`data/` folder. `data1/` and `data2/` are optional and git-ignored by default; if you use
them on Vercel, add them to `includeFiles` once those folders exist in the repository.

## Production (self-hosted)

```bash
npm run build      # vite build + verify-dist (fails on any unexpected public file)
npm start          # Express in production mode, serves dist/ + secured APIs
```

`npm run preview` is an alias for the same production-mode Express server. **A bare static
host serving only `dist/index.html` cannot unlock the vault** — by design the passphrase
check and session cookie are server-side. Use `npm run dev`, `npm start`, or Vercel with the
required environment variables.

Run behind HTTPS in production. The session cookie automatically uses the `__Host-` prefix
with `Secure` when the request is HTTPS (or when `VERCEL` is set); behind a reverse proxy
set `TRUST_PROXY=1` only if that proxy is trusted.

## Look, performance and Studio (latest round)

### PROBOY studio look

- The interface now follows the PROBOY theme (`shahan.is-a.dev`): warm paper `#faf9f6`, solid ink
  `#161616`, one orange `#ff591c`, hairline borders, flat cards and a 5% film grain. The old pink
  glass themes are replaced; the portfolio's own navigation/footer and external links are not
  copied, because this is a private vault.
- Type: **Jakarta** for headings and body, **Bebas Neue** for sender names, numbers and the Studio
  wordmark, **Instrument Serif** italic for the single quote. All three are self-hosted from
  `static/fonts` with their OFL licence files; total 84 KB, no Google Fonts request.
- Two surfaces are kept from the earlier eight themes: **Studio Paper** (default) and **Studio
  Ink** (`data-theme="midnight"`). Saved settings from old theme ids snap to Studio Paper
  automatically and the chat's "You / other" colouring is preserved.
- Lock screen, vault chooser, chat, composer, settings, stats, gallery, stories and the
  romantic modules were remapped through tokens and scoped overrides rather than rewritten; the
  pink/rose utility names in older components now resolve to the orange accent.
- Accessibility was re-checked with axe-core (WCAG 2 A/AA): zero violations on the lock screen,
  vault chooser, chat (paper and dark) and Studio; Settings was missing names on its close
  button and three selects, which are now labelled.

### Performance for very large exports (12–15 MB JSON, thousands of media files)

| Change | Effect |
| --- | --- |
| Server parses each `message_N.json` once, normalises it (repair mojibake, drop unused fields, drop invalid rows and duplicates, sort by time, strip empty media arrays) | The browser receives a clean payload and no longer walks every string. For a 14.7 MB / 26,003-message export the payload shrinks to 13.0 MB raw (fields the UI never used are gone). |
| Server keeps an LRU of prepared responses keyed by path + mtime + size + key id (max 8 entries / 96 MB) and gzips them once | First load: **0.44 s** to parse, normalise and gzip. Cached loads: **~3 ms** for 231 KB of gzip instead of 14.7 MB. Responses carry `X-Vault-Cache` and `Vary: Accept-Encoding`. |
| Browser chat mounts 150 rows at first and grows in 150-row batches; every row is `content-visibility: auto` | A 26,001-message conversation opens in **~1.0 s** in headless Chromium on this machine (server normalisation + transfer + first render) and moved only 150 nodes into the DOM. |
| Search index is built lazily on the first search, not when a chat opens | Opening a huge chat no longer lower-cases every message; first search builds the index once. |
| Generator screens (Statistics, gallery, stories, settings, profile, music player, milestones, AI report, video player) are lazy chunks | The vault entry chunk dropped from 296 kB to **203 kB** (63 kB gzip). Statistics (32 kB) and the AI report (23 kB) load only when opened. |
| Remote video removed earlier; backdrop is pure CSS | No network wait, no third-party request. |

These numbers are from a synthetic 14.7 MB / 26,003-message export on the bundled Express
server; they are measurements, not a score guarantee. Real exports with thousands of photos add
media transfer time, which is why media stays lazy and streamed through `/api/vault` with Range
support.

### Studio — record a scrolling video of a conversation

A new **Studio** button (film icon in the chat header) opens a recorder that turns the open
conversation into a video of the chat scrolling itself, first message to last:

1. Pick a scroll speed — **Cinematic** (110 px/s), **Brisk** (280 px/s) or **Hyper** (640 px/s).
   The panel shows the message count and an estimated duration.
2. Choose whether to add **microphone narration** (off by default).
3. Press **Start recording**. The browser asks which surface to capture; pick **This tab** for a
   clean capture (or the window, if you want the video itself in frame). The page then scrolls
   steadily; when it reaches the last message it stops on its own after a short hold. **Pause /
   Resume** and **Stop** are available the whole time.
4. When it finishes you get a preview, the length, size and format, and buttons for **Download**
   (`.mp4` in Chromium, `.webm` in Firefox), **Record again** and **Close**. The filename is
   `our-vault-<chat>-<date>.<ext>`.

How it works and what it does not do:

- It uses the browser's own `getDisplayMedia` + `MediaRecorder`. Nothing is uploaded; the file
  exists only in the tab's memory until you download it.
- **Desktop Chrome or Edge is required** for tab capture and MP4 output; Firefox records WebM.
  Phones and tablets cannot capture a tab, so the button explains that instead of failing.
- If the app is shown inside an embedded preview iframe, the parent page may not grant
  display-capture, so the browser refuses; open the app in its own browser tab and try again.
- While recording, keep the vault tab in front and avoid resizing the window. Scrolling follows
  a fixed speed; if the browser cannot render new batches fast enough the recorder waits at the
  bottom for them instead of cutting the video short.
- Audio narration is optional and depends on the device having a microphone.

## Notes on the earlier security review

The report against the old deployment (`assets/index-RinN_hjO.js`) found issues that are
largely addressed in this codebase:

| Finding | Status |
| --- | --- |
| Plaintext JSON at rest; AES only on the password | Password is now a scrypt hash; vault files never enter `dist/`; optional AES-256-GCM sealing at rest. Full client-side E2E was not implemented (see above). |
| Prefix-only `/data*` guard | No public vault route exists; only `dist/` is served; `/api/vault` is session-protected with path confinement; legacy paths are also blocked by `middleware.js` and `server.ts`. |
| No CSP / Permissions-Policy / COOP | All present in `vercel.json` and `server.ts`; the meta CSP remains as a fallback. No inline scripts. |
| Brute-force window too generous | Five failures → escalating 15 min / 1 h / 6 h / 24 h cooldowns per client IP; generic errors; still per-instance (documented). |
| `session` / `device-auth` unrated-limited | `device-auth` (a password-less token issuer) is removed. `session` is a read-only cookie check; only login issues a session. |
| Reversible password storage | scrypt hash for new records; legacy path requires explicit `KEY` and is documented for migration. |
| Real identities in metadata | Title, description, Open Graph, Twitter and the lock-screen eyebrow are neutral. In-vault personalisation (names, handles, romantic copy) is intentionally kept and remains in the lazily loaded vault chunk. |
| Token lifecycle | HttpOnly cookie, 2 h server TTL, logout revocation, 30 min idle auto-lock in the client, `SESSION_SECRET` rotation as global revoke. |
| Anti-devtools security theatre | Removed entirely. |
| Config oracle | Status returns only `{ ok, configured }`. |
| Malformed JSON → 500 | Malformed/unknown requests now return 400 (oversized bodies 413) without stack traces. |
| CORS wildcard | Not set by this configuration; APIs are same-origin and CSP limits `connect-src` to `'self'`. |
| Preview deployments / repository exposure | Make the GitHub repo private and enable Vercel Deployment Protection; the build no longer ships vault files even if old copies remain in the repo. |

Any remaining item needs your decision or your account access (repository visibility,
Deployment Protection, a shared rate-limit store, or a full E2E redesign).

## Verification

```bash
npm run lint     # TypeScript check
npm run build    # production bundle + fail-closed public-file allowlist
npm audit        # dependency advisories
```

Verified during this round (in addition to the previous round's checks):

- Build succeeds even when a stray `public/assets/aistudio/leak-test.txt` exists in the
  workspace; the file is ignored and `dist/` stays clean.
- Core tests: scrypt login from `VAULT_PASSCODE_HASH` without any passcode file; legacy
  record only with `KEY`; login throttling escalates 15 min → 1 h → 6 h → 24 h; sealed JSON
  and media read correctly with `VAULT_DATA_KEY`; 503 without the key; tampered ciphertext
  → 500; traversal and symlink escapes still rejected; cookie-only access only.
- Live HTTP: unauthenticated vault reads 401; public `/data/*` 404; malformed JSON login →
  400; oversized body → 413; cookie flags HttpOnly + SameSite=Strict; wrong-origin requests
  rejected; logout clears and revokes.
- Real Chromium against the production build (isolated QA tooling, no project dependencies):
  the lock screen shows neutral metadata and a single `h1`; a wrong passphrase stays locked;
  the correct passphrase opens the vault with the session cookie invisible to
  `document.cookie`; sealed chat data renders with emoji intact; no page errors, no external
  requests, no CSP violations.
- axe-core (WCAG 2 A/AA): zero violations on the desktop and mobile lock screens, the vault
  chooser and the chat view.
- Idle auto-lock: with the built chunk's idle window shortened to 3 s through response
  interception (no source change), the vault locked itself after 3.3 s, cleared in-memory
  messages and browser storage, and `/api/vault` answered 401 afterwards.
- Not-configured server: the lock screen shows the generic owner checklist, disables the
  input, and exposes no configuration reason.
- Live rate limiting: four wrong passphrases → 401, the fifth → 429 with `Retry-After: 900`
  and no attempt counters in the response body.

Verified in the latest round:

- Server timing on a 14.7 MB / 26,003-message export: cold 0.44 s, cached ~3 ms with 231 KB gzip;
  normalisation repaired double-encoded text, kept emoji, dropped duplicates and bad rows.
- Headless Chromium: 26,001-message chat opened in about 1.0 s; 150 rows in the DOM at first.
- Studio recorder exercised end to end with a stub capture stream: auto-scroll ran, the recording
  stopped itself at the last message, produced a 10-second MP4 and downloaded it (68 KB); after
  closing, the chat remained usable. The real share-picker dialog itself is browser UI and was not
  clicked through by automation.
- axe-core: zero violations on lock (desktop and mobile), vault chooser, chat in both surfaces,
  and Studio; Settings' three selects and close button were given accessible names.
- Final build: 24 public files, no vault data or sensitive artifacts; `npm audit` clean.

## Known limitations

- In-memory throttling and revocation per instance (see above).
- No second factor (TOTP) was added; it is a sensible next step if you want one.
- Large media on Vercel is held in memory while sealed; prefer the self-hosted Express
  server or private object storage with short-lived signed URLs for very large libraries.
- Older in-vault modals (statistics, gallery, stories, settings, music player) were only
  partially accessibility-reviewed.
- Security improvements were validated with automated checks, not a third-party audit, and
  no SEO/security score is claimed.
