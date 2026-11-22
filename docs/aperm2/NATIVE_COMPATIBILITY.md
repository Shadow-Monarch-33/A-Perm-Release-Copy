# A Perm 2.0 — Native Compatibility & Data Recovery (N17 / N18)

- **Date:** 2026-11-19
- **Branch:** `feature/multiplayer-phase9`
- **Host Environment:** macOS (`node v24.21.0`, `npm 11.19.0`, `rustc 1.98.1`, `cargo 1.98.1`, `Xcode 26.6`, Google Chrome)

## 1. Platform Adapter Architecture (`src/platform/`)

- `src/platform/types.ts` defines the minimal `PlatformAdapter` contract (`kind`, `isNative`, `saveJsonFile`, `copyText`, `openExternal`).
- `src/platform/index.ts` detects `"tauri"` (`__TAURI_INTERNALS__` / `__TAURI__`), `"capacitor"` (`window.Capacitor?.isNativePlatform?.()`), or `"web"` without altering any web bundle behavior.
- `src/components/DataTransfer.tsx` delegates JSON backup export through `getPlatformAdapter().saveJsonFile(...)`.
  - **Web:** Blob URL download (`aperm-backup-YYYY-MM-DD.json`).
  - **Tauri:** Uses WebView Blob download fallback (`shortcut:` comment notes upgrading to `@tauri-apps/plugin-dialog` + `@tauri-apps/plugin-fs` when desktop signing/packaging is enabled).
  - **Capacitor:** Uses `navigator.share({ files: [file] })` when supported, falling back cleanly to Blob download (`shortcut:` comment notes `@capacitor/filesystem` + `@capacitor/share` for store builds).
- `src/pwa/register.ts` skips Service Worker registration automatically inside Tauri and Capacitor native wrappers so packaged local assets are never shadowed by a browser SW.

## 2. Native Data Preservation & Recovery

- All 5 existing IndexedDB databases (`cubelab`, `aperm-practice`, `aperm-execution`, `aperm-challenges`, `aperm-battles`) and `localStorage` keys remain unchanged in name, version, and schema.
- Moving solve data between Browser/PWA, Tauri Desktop, and Capacitor Mobile uses **Settings -> Backup & Restore** (`DataTransfer.tsx`):
  - **Export:** Versioned JSON (`ApermBackupV1`) excluding private deletion tokens, rate-limit quotas, active/unconfirmed attempts, and `sessionStorage` room credentials.
  - **Import:** Validated merge-only import with explicit conflict resolution (`Keep local versions` vs `Replace conflicting records`) and per-store resumable checkpoints (`aperm-backup-import-checkpoint-v1`) on storage quota errors.
- Imported solves never auto-publish to Community Highlights.

## 3. Worker Origin Compatibility (`worker/wrangler.toml`)

- Expanded `ALLOWED_ORIGINS` with explicit exact-match native wrapper origins (no wildcard `*`):
  `http://localhost:6001,http://localhost:6002,http://127.0.0.1:6001,tauri://localhost,http://tauri.localhost,https://tauri.localhost,capacitor://localhost,http://localhost`
- Packaged desktop/mobile builds MUST set `VITE_MULTIPLAYER_URL` to the production HTTPS Worker URL at build time (`src/multiplayer/client.ts` honors `import.meta.env.VITE_MULTIPLAYER_URL`).

## 4. Platform Verification Matrix

| Target | Scaffold / Artifact | Verification Status | Notes |
| --- | --- | --- | --- |
| **Web / PWA (Chromium)** | `dist/`, `dist/sw.js`, `public/manifest.webmanifest`, `public/icons/*.png` | **VERIFIED** | Strict CSP (`public/_headers`), SW activation, offline Timer V3 reload (`tests/browser/aperm2-pwa.spec.ts` + `production.spec.ts`) |
| **Desktop macOS (Tauri v2)** | `src-tauri/` (`Cargo.toml`, `tauri.conf.json`, `capabilities/default.json`, `icons/icon.png`) | **COMPILED (`cargo check` PASS)** | Compiled cleanly with `rustc 1.98.1` / `tauri v2.12.7` against `../dist`; GUI window smoke launch & Apple notarization/signing not run |
| **Desktop Windows (Tauri v2)** | `src-tauri/` (`windows_subsystem = "windows"`) | **NOT RUN / UNVERIFIED** | No Windows host / WebView2 toolchain available on this machine |
| **Mobile iOS (Capacitor)** | `capacitor.config.ts` (`appId: "app.aperm.speedcubing"`, `webDir: "dist"`, `ios.contentInset: "automatic"`) | **NOT RUN / UNVERIFIED** | `Xcode 26.6` is installed, but CocoaPods (`pod`) and `@capacitor/ios` native project sync/simulator run were not executed |
| **Mobile Android (Capacitor)** | `capacitor.config.ts` (`server.androidScheme: "https"`) | **NOT RUN / UNVERIFIED** | Android SDK (`adb`, `sdkmanager`) and emulator are not installed on this machine |
