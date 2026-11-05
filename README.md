# CubeLab — Phase 1

A focused, responsive 3×3 speedcubing timer. No account or backend. All solves stay in your browser's IndexedDB; a small theme preference stays in localStorage. No telemetry or runtime requests to external services.

## Run

Requires Node 22.12+ (tested on Node 24.21) and npm 11.

```sh
npm ci --ignore-scripts
npm run dev
```

Open http://localhost:5173. The server also binds to your LAN for phone testing; use the Network URL printed in the terminal on the same Wi-Fi.

```sh
npm run typecheck
npm run lint
npm test
npm run test:browser
npm run build
npm run preview
```

Browser tests use an installed Google Chrome via Playwright. Close any other test run before running them; the development server must already run at port 5173. Output screenshots go in `outputs/`. Dependency install scripts are disabled in `.npmrc`; no blanket script approval is needed. The platform-specific optional esbuild binary works without its postinstall script. Only npm's committed lockfile is authoritative.

## Controls and interruption policy

Hold Space or the main timer surface for 300ms. The ready label appears; release to start. Press Space or the surface to stop. Releasing before ready cancels arming. Repeated keydown events and secondary pointers are ignored. A 300ms post-stop guard prevents a double tap from immediately arming the next attempt. Space shortcuts do not act on editable fields, links, buttons or dialogs.

Timing uses `performance.now()`; animation frames only redraw it. Raw milliseconds retain fractional precision; display floors to centiseconds and extends to minutes. Browser-tab hiding, focus loss, page departure and pointer cancellation cancel active attempts without recording a valid solve. Refresh discards an in-progress attempt. There is no background-timing guarantee or interrupted-attempt recovery. A stopped solve is saved immediately, but closing a tab before the IndexedDB transaction completes can still lose it.

Scrambles use `randomScrambleForEvent('333')` from cubing.js, not a random-move approximation. Stale asynchronous results are ignored. Active scramble controls are locked, the exact scramble is captured at start, and the next scramble generates after stopping. Failed generation disables starting and offers Retry. Failed saves keep the completed result in memory and block the next attempt until Retry succeeds. Keep the page open when a save error is shown.

## Structure

- `src/core/timer.ts`: explicit pure state machine and centisecond formatter.
- `src/core/scramble.ts`: cubing.js integration and latest-request protection.
- `src/hooks/`: input lifecycle, history operations and theme preference.
- `src/data/solves.ts`: typed IndexedDB repository, validation and transactional writes.
- `src/components/`: responsive shell, scramble controls, timer surface, confirmed history deletion.
- `src/styles.css`, `DESIGN.md`: shared light/dark design tokens and responsive rules.
- `tests/`: state/data unit tests and actual Chromium browser integration tests.

React local state is sufficient. Stable UUID solve IDs and the repository interface leave storage replaceable without a speculative backend. Font files are bundled locally. A manifest, icon and mobile-safe layout prepare for future PWA work; there is deliberately no service worker, offline guarantee or complete installability claim.

## Static deployment — not deployed

Cloudflare Pages: build `npm ci --ignore-scripts && npm run build`, output `dist`, Node 24. `public/_headers` adds security headers.

Vercel: Vite preset, build `npm run build`, output `dist`, install `npm ci --ignore-scripts`. `vercel.json` adds equivalent headers. No environment variables or secrets are required. Use HTTPS. Hosts generally supply HSTS; configure it on a custom host if needed. Verify headers after deploying; Vite dev/preview do not apply host header configuration.

The CSP permits local workers/blob workers and WebAssembly for cubing.js, and inline styles for theme application. No external domains are allowed. Subpath hosting requires setting Vite's `base` to the deployed path and retesting asset paths.

## Limits

Phase 2 has not started: no algorithm libraries, trainers, statistics, sessions, penalties, accounts or social features. No algorithm data is shipped and no claim about Lau is made in Phase 1. History renders the latest 20 solves; all completed solves remain saved. Data belongs to this browser/profile and may be erased by browser cleanup; backup/export is a later feature. Concurrent tabs are not live-synchronized; reload to refresh their lists.

cubing.js includes a lazy-loaded ~671kB minified WebAssembly wrapper chunk; Vite warns about its size. It is a dependency asset, not duplicated app logic. Avoid fetching algorithms or fonts remotely. The npm audit currently reports seven moderate development-tool advisories from one minimatch glob-amplification issue in typescript-eslint's dependency chain; no high/critical advisory. Not shipped in the static runtime, and lint uses only our fixed local file paths. Review by 2026-12-05 or before a public release; avoid npm's suggested forced downgrade across tooling versions.

## Research references

Brief inspection informed interaction and hierarchy only. No competitor code or assets were copied.

- [csTimer](https://www.cstimer.net/): hold/release timing and clear scramble presentation.
- [CubeTime](https://apps.apple.com/us/app/cubetime/id1600392245): restrained mobile utility and legitimate scramble emphasis.
- [CubeDesk](https://www.cubedesk.io/): opens directly to timer, with history secondary.
- [Twisty Timer](https://github.com/aricneto/TwistyTimer): mobile-first timer workflow and local solve management.
- [SpeedCubeDB](https://speedcubedb.com/a/3x3): separate algorithm-set taxonomy; deferred entirely in this phase.
- [cubing.js scramble documentation](https://js.cubing.net/cubing/scramble/): documented fair random-state event API.

## Verification

See `outputs/VERIFICATION.md` for executed checks and hardware limits. Screenshots show actual app output, not mockups. The narrow desktop captures show keyboard instructions; `mobile-touch.png` records the touch-emulated solve; `mobile.png` is the inspector’s phone capture with touch instructions.
