# A Perm 2.0 — Release & Operations Guide (N18)

## 1. Local Development

```bash
# Terminal 1 — Local Multiplayer & Community Worker (port 6003)
npm run dev:multiplayer

# Terminal 2 — Frontend Vite Dev Server (port 6001)
VITE_MULTIPLAYER_URL=http://127.0.0.1:6003 npm run dev -- --port 6001
```

Production preview (with PWA Service Worker active):

```bash
npm run build
npm run preview -- --port 4175
```

## 2. Automated Verification Commands

```bash
npm run typecheck
(cd worker && npm run typecheck)
npm run lint
npm test
npm run build
PLAYWRIGHT_PROD_PORT=4175 npm run test:production
npx playwright test
cargo check --manifest-path src-tauri/Cargo.toml
```

## 3. Pre-Release Checklist (Do Not Deploy Without Authorization)

### Web / PWA (Cloudflare Pages or Static Host)
- [ ] Set production `VITE_MULTIPLAYER_URL` in CI/host build environment (never hardcode LAN IPs or `.trycloudflare.com` URLs).
- [ ] Deploy `dist/` with `public/_headers` intact (`Content-Security-Policy`, `X-Frame-Options`, `X-Content-Type-Options`).
- [ ] Verify `/manifest.webmanifest`, `/icons/icon-192.png`, `/icons/icon-512.png`, `/icons/icon-maskable-512.png`, `/icons/apple-touch-icon-180.png`, and `/sw.js` return HTTP 200.
- [ ] Verify offline reload and prompt-based update notice (`UpdateNotice`) do not interrupt active solves or battle rooms.

### Cloudflare Worker (`worker/`)
- [ ] Configure production `ALLOWED_ORIGINS` in `worker/wrangler.toml` (add final production HTTPS web domain alongside native wrapper origins; never use `*`).
- [ ] Run `(cd worker && npm run typecheck)` and verify Durable Object migrations (`v1` `RoomDurableObject`, `v2` `CommunityDurableObject`).

### Desktop (Tauri v2 — `src-tauri/`)
- [ ] Build `dist/` with production `VITE_MULTIPLAYER_URL`.
- [ ] Install `@tauri-apps/cli` (and optionally `@tauri-apps/plugin-dialog` / `@tauri-apps/plugin-fs` for native save dialogs).
- [ ] Run `cargo tauri build` on macOS (Developer ID signing + notarization) and on Windows (Authenticode signing + WebView2 verification).

### Mobile (Capacitor — `capacitor.config.ts`)
- [ ] Install `@capacitor/core`, `@capacitor/cli`, `@capacitor/ios`, `@capacitor/android`.
- [ ] Install CocoaPods (`pod`) for iOS and Android SDK/Gradle for Android.
- [ ] Run `npx cap sync` after `VITE_MULTIPLAYER_URL=<prod> npm run build` and verify real-device safe-area insets, touch hold-to-arm, IndexedDB persistence, and backup export/import on iOS & Android.

## 4. Rollback Plan

- **Web/PWA:** Roll back the static deployment to the previous build artifact; `registerType: "prompt"` ensures clients safely transition on next idle reload without wiping IndexedDB stores.
- **Worker:** Roll back via Cloudflare Workers deployment history; Durable Object schemas remain backward-compatible.
- **User Data:** Users can export/restore `ApermBackupV1` JSON files at any time via **Settings -> Backup & Restore**.
