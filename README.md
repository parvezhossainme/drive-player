# Drive Player

A Next.js site that turns a Google Drive folder into a private video library. Sign in with Google, paste a folder link or open My Drive, and stream videos directly from Google Drive. Built for Vercel.

## What it does

- **Sign in with Google** using OAuth 2.0 Authorization Code + PKCE with the read-only Drive scope.
- Works with **private folders**, folders shared with your Google account, and public folders.
- Accepts `drive.google.com/drive/folders/...` links (including `/drive/u/0/folders/...` and `open?id=...`), plus **Open My Drive** for the signed-in account's root.
- Lists child folders and video files through the Google Drive API, with breadcrumbs and natural sorting.
- Filters the current folder by title and plays videos with [Plyr](https://github.com/raigon-pawa/plyr-gdrive-support), including seeking and chunked MP4 streaming through Media Source Extensions.
- Remembers recently opened folders in the browser and keeps the selected video in the URL (`?v=<fileId>`).
- Marks formats the browser probably cannot play (MKV, AVI, etc.) and skips them when auto-advancing.

## How authentication and playback work

1. The user clicks **Sign in with Google**.
2. `/api/auth/login` creates an OAuth state value and a PKCE verifier, stores them in short-lived HttpOnly cookies, and redirects to Google.
3. `/api/auth/callback` validates the state, exchanges the code for tokens **on the server** using the OAuth client secret, fetches the user profile, and stores the session in HttpOnly cookies.
4. Server components list folders with `Authorization: Bearer <access_token>`.
5. Access tokens last about an hour. Expired sessions are refreshed through `/api/auth/refresh`; the refresh token never leaves the server.
6. For video playback, a service worker intercepts same-origin `/api/drive/stream/<fileId>` requests, gets a short-lived access token from `/api/auth/token`, adds the `Authorization` and `Range` headers, and streams bytes **directly from Google to the browser**.
7. If a service worker is unavailable, `/api/drive/stream/<fileId>` falls back to a server route that proxies the range request.

No tokens are stored in `localStorage`. The refresh token and the server-side access token stay in HttpOnly cookies; only the short-lived access token is handed to the service worker, in memory.

## Local setup

Requirements: Node.js 22.18+ or 24.11+. Python 3 is only needed for the upstream fork demo, not this app. The runner invokes pnpm 12 through `npx`, so a global pnpm install is not required.

```bash
cp .env.example .env.local
# fill in the Google OAuth values described below
./run.sh
```

`./run.sh` installs dependencies on first run and starts the dev server at <http://localhost:3000>. Open it on the **same host** as `GOOGLE_REDIRECT_URI`; OAuth state cookies are host-specific, so `127.0.0.1` and `localhost` cannot be mixed unless you configure both the redirect URI and the Google console entry for that host. For a different port, use `PORT=4000 ./run.sh` (and update `GOOGLE_REDIRECT_URI`). Without the runner:

```bash
npx --yes pnpm@12.4.2 install
npx --yes pnpm@12.4.2 dev
```

## Google Cloud setup (OAuth)

No Google API key is used. You need an OAuth 2.0 **Web application** client.

1. Create or select a project in [Google Cloud Console](https://console.cloud.google.com/) and enable **Google Drive API**.
2. Configure the **OAuth consent screen**:
   - User type: **External** for a personal project, or **Internal** for a Google Workspace organization.
   - Scopes: `openid`, `email`, `profile`, and `https://www.googleapis.com/auth/drive.readonly`.
   - While the app is in **Testing**, add the Google accounts that will use it under **Test users**. Testing-mode apps are limited to those users.
3. Create **Credentials → OAuth client ID → Web application**:
   - Authorized JavaScript origins: `http://localhost:3000` and `https://watch.phme.dev`.
   - Authorized redirect URIs: `http://localhost:3000/api/auth/callback` and `https://watch.phme.dev/api/auth/callback`. The callback also works at the `/api/auth/callback/google` alias if that is the path registered on the client; `GOOGLE_REDIRECT_URI` must match it exactly.
4. Put the client ID and secret in `.env.local`:

```env
GOOGLE_CLIENT_ID=....apps.googleusercontent.com
GOOGLE_CLIENT_SECRET=...
GOOGLE_REDIRECT_URI=http://localhost:3000/api/auth/callback
```

`GOOGLE_CLIENT_ID` is public. `GOOGLE_CLIENT_SECRET` stays on the server and must never be prefixed with `NEXT_PUBLIC_`. Restart the dev server after changing either value.

The `drive.readonly` scope is a restricted Google scope. Personal use with test users works in Testing mode; letting people outside your test-user list sign in generally requires publishing the OAuth app and completing Google's verification for that scope.

## Drive limits and format notes

- The signed-in Google account must be able to open the folder. Private folders, shared folders, and public folders all work.
- Drive streams the original uploaded file, not Google's converted playback copy. MP4 (H.264/AAC) and WebM play broadly. MKV, AVI, HEVC/H.265, and some MOV files are unreliable outside specific browsers.
- Chunked streaming requires an MP4 and MSE support. Otherwise Plyr falls back to progressive playback and reports why in the status line.
- Links containing `resourcekey` are rejected: a plain video element cannot send the key. In Drive, use Share > Security update to remove it, or use a link without it.
- Folder contents are fetched live for each request. Large folders are read up to 10 pages of 1,000 items. Popular files may still hit Google's download quota.

## Production locally

```bash
./run.sh prod
```

This builds the production bundle and starts it at <http://localhost:3000>. Use `PORT=4000 ./run.sh prod` for another port.

## Checks

```bash
npx --yes pnpm@12.4.2 test
npx --yes pnpm@12.4.2 lint
npx --yes pnpm@12.4.2 typecheck
npx --yes pnpm@12.4.2 build
npx --yes pnpm@12.4.2 start
```

For local integration testing without Google credentials, the optional `GOOGLE_OAUTH_*` and `DRIVE_API_BASE_URL` variables in `.env.example` point the app at a mock OAuth/Drive server. Leave them unset in production.

## Deploying to Vercel (`watch.phme.dev`)

1. Import `parvezhossainme/drive-player` into Vercel. The framework preset is **Next.js**; keep the default build command (`next build`). The repository pins pnpm via `packageManager`, so Vercel installs with pnpm.
2. Add the production domain `watch.phme.dev` in Vercel's Domains settings and point its DNS record at Vercel.
3. Add these environment variables in Vercel for **Production**:

   ```env
   GOOGLE_CLIENT_ID=....apps.googleusercontent.com
   GOOGLE_CLIENT_SECRET=...
   GOOGLE_REDIRECT_URI=https://watch.phme.dev/api/auth/callback
   ```

   If the Google OAuth client registers `/api/auth/callback/google` instead, use that exact path in `GOOGLE_REDIRECT_URI`.
4. Add the exact production callback URL to the OAuth client's **Authorized redirect URIs** (and `https://watch.phme.dev` to Authorized JavaScript origins). Vercel preview URLs change per deployment; sign in through `https://watch.phme.dev` so the OAuth state cookie and callback share the same host.
5. Publish the OAuth app and complete verification if users outside your test-user list need access to the `drive.readonly` scope.
6. Add a Vercel Firewall rate-limit rule for `/folders/*`. The in-app limiter is best-effort and per serverless instance, not global.

Do not commit `.env` or `.env.local`; they are gitignored and Vercel supplies production values at runtime.

In normal use, video bytes go directly from Google to the viewer's browser through the service worker; no server proxy is involved. The server stream route is a fallback for browsers without a controlling service worker, and may be slower or subject to function limits for long videos.

## Player integration

The player is the fork's built `plyr.mjs` and `plyr.css`, vendored under `src/vendor/plyr/` with its MIT licence. `mp4box` 0.5.4 is self-hosted under `public/vendor/mp4box/` so chunked playback has no runtime CDN dependency. To rebuild from the pinned fork commit:

```bash
./scripts/sync-plyr.sh
```

The fork is based on Plyr 3.8.5, which upstream now maintains for security fixes only. The player is isolated in `src/components/player/plyr-drive-player.tsx` so it can be replaced without changing folder browsing or the Drive data layer.

## Project layout

- `run.sh` — install-if-needed runner for dev and local production (`./run.sh`, `./run.sh prod`).
- `scripts/sync-plyr.sh` — rebuilds the pinned player fork into `src/vendor/plyr/` and `public/vendor/mp4box/`.
- `public/sw.js` — service worker that authenticates and streams video requests directly from Google.
- `src/app/api/auth/*` — OAuth login, callback, refresh, token, session, and logout routes.
- `src/app/api/drive/*` — Drive config, metadata, and stream fallback routes.
- `src/lib/auth/*` — OAuth config, PKCE/token exchange, and HttpOnly cookie sessions.
- `src/app/page.tsx` — landing page and folder-link form.
- `src/app/folders/[...path]/page.tsx` — folder route; each path segment is a folder ID.
- `src/lib/drive/urls.ts` — Drive link parsing and folder-link validation.
- `src/lib/drive/folders.ts` — Drive API listing and breadcrumb lookup using the signed-in user's token.
- `src/lib/drive/mapping.ts`, `errors.ts` — response mapping and user-facing error messages.
- `src/components/folder-browser.tsx` — playlist, filtering, navigation, URL state.
- `src/components/player/plyr-drive-player.tsx` — client-only Plyr adapter and stream status.
- `src/lib/rate-limit.ts` — best-effort per-IP limiter.

## Troubleshooting

- **`redirect_uri_mismatch`** — `GOOGLE_REDIRECT_URI` must exactly match an Authorized redirect URI, including scheme, host, port, and path (`/api/auth/callback` or `/api/auth/callback/google`).
- **“The sign-in session expired or did not match”** — open the app on the same host as `GOOGLE_REDIRECT_URI` (`localhost` vs `127.0.0.1` matters), and make sure cookies are enabled.
- **“Google hasn't verified this app”** — expected in Testing mode; use an account added under Test users, or publish and verify the app.
- **“Access blocked”** — add the Google account to OAuth consent screen Test users, or use an Internal app in a Workspace organization.
- **Folder not found / denied** — sign in with an account that can open the folder, or ask the owner to share it.
- **Video does not start** — check that the file is MP4 (H.264/AAC) or WebM and that the signed-in account can download it.
