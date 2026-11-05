# CubeLab Phase 1 handover

Built in `/Users/ayaanahmed/Desktop/RubixApp`. Run `npm ci --ignore-scripts`, then `npm run dev`; open http://localhost:5173. `npm run build` produces the static `dist/` folder. README includes Cloudflare Pages and Vercel instructions. No deployment performed.

## Implemented

Responsive single-task shell, device-default light/dark theme with saved overrides, self-hosted IBM Plex Sans, visible focus and mobile safe-area/touch handling. Explicit idle/arming/ready/running/stopped timer uses monotonic time, a 300ms hold, requestAnimationFrame display updates, fractional raw milliseconds and floored centiseconds. Keyboard and pointer controls share the state machine. Legitimate cubing.js random-state 333 scrambles support copy and regeneration, generation races are guarded, active controls lock and each solve retains its starting scramble. IndexedDB stores stable ID, duration, scramble and completion timestamp. Recent history supports confirmed deletion/clear and per-solve scramble disclosure. Failed saves retain a retryable solve in memory.

## Architecture and files

`src/core/timer.ts` — pure timing transitions and formatting.
`src/core/scramble.ts` — cubing.js and latest-request guard.
`src/data/solves.ts` — validation and transactional repository.
`src/hooks/useTimer.ts` — keyboard/pointer ownership and interruption lifecycle.
`src/hooks/useSolves.ts`, `useTheme.ts` — history and preferences.
`src/components/` — Shell, Scramble, TimerFace and History.
`src/App.tsx` wires these together. `src/styles.css`, DESIGN.md and `.impeccable/design.json` hold the design language. `public/` contains manifest, icon and hosting headers. No global state library or backend.

## Executed checks

- TypeScript strict check: passed.
- ESLint: passed.
- Vitest: 10 passing tests for hold/start/stop transitions, early releases, duplicate presses, interruption cancellation, raw duration, centisecond flooring, minute formatting, repository persistence across instances, delete/clear/validation and stale asynchronous scramble results.
- Playwright against installed Google Chrome: seven passing scenarios covering keyboard repeat/hold/release, pointer hold/release, fast taps, pointer cancellation, focus interruption, real scramble generation, active scramble lock, exact stored scramble, reload persistence, theme persistence, deletion confirmation/cancel, clear history, refresh during running, native keyboard disclosure, touch-event emulation and simulated storage failure. The main end-to-end flow collected no page errors.
- Responsive captures and horizontal overflow assertions: 360, 390, 768, 1280 and 1440px. Light at all five widths, dark at 390 and 1440. Touch-emulated 390px capture includes a real test solve, not seeded history.
- Production build: passed. Vite warns about cubing.js's lazy 671kB WebAssembly wrapper chunk; recorded, not suppressed.
- Design detector: empty findings. Taste inspector: zero failures and two warnings. Large timer digits and intentional rest space follow the explicit timer brief. Source design lint: zero failures, two numeric-padding warnings, required for time formatting.
- Dependency audit: zero high/critical, seven moderate development-only reports tracing to minimatch in the ESLint toolchain. Not part of the built app; no forced downgrade applied. Review by December 5, 2026 or before public release. Signature/provenance audit was not performed.

## Design review

Framed sheet, taste seed 72474461. Teal-grey outer frame, inset quiet work surface, timer as dominant measurement and minimal secondary history. One typography adjustment from the first render: DM Sans was replaced with the sheet's IBM Plex Sans to resolve the inspector's mismatch. No imagery or third-party visual assets beyond Lucide and licensed bundled fonts. No fabricated solves in screenshots; the mobile touch image contains an actual automated timing attempt.

ROUND 2
Seen in one second: a 3×3 solve timer with the next scramble.
Idea: the hold/release ritual becomes the central quiet interaction surface.
Live thing: the real timer and random-state scramble.
Layout: desktop=sidebar / flexible timer / history; mobile=compact header / scramble / touch timer / recent solves.
Scores (self critique): design 8 · usability 8 · creativity 6 · content 8 → overall 7.6.
Caps: creativity limited by deliberate familiar utility conventions. App-screen rules apply; marketing imagery and motion floors do not.
Issues: the utility deliberately uses large empty areas for timing focus; metadata stays small; no real-phone hardware capture. No further decorative motion proposed. Frequent timer actions, digits, scramble changes and history reading were deliberately excluded from animation; the occasional destructive-confirmation dialog alone has a 160ms fade/8px translation, reduced-motion safe.

Independent source/screenshot review found a keyboard conflict on View scramble. It was fixed by excluding native summary controls from the global shortcut and adding a passing browser regression.

## Acceptance and remaining limits

Phase 1's software functionality, static build and responsive browser criteria are met by executed checks. Complete real-device sign-off remains open: no physical iPhone/Android or Safari tests, screen reader session, installed-PWA session, or deployment/header verification occurred. Touch screenshots and inputs are Chromium emulation. No full offline support, service worker or complete PWA installation guarantee. No Phase 2 features or algorithm data are included.

Focus loss, tab hiding, pointer cancellation and reload discard an active attempt; no background timing guarantee. Keep the tab open when a save error is shown. Browser storage can be cleared by the user/browser; export is outside Phase 1. Multiple tabs do not live-sync their displayed lists. Latest 20 solves are rendered; older solves remain stored. A stopped attempt can be lost if the tab closes before its transaction completes. No account, cloud, tracking or external runtime data calls exist.

Research was brief and limited to csTimer, CubeTime, CubeDesk, Twisty Timer, SpeedCubeDB and cubing.js documentation; source links and findings are in README. No proprietary code/assets were copied. Lau and method-library research is deferred with all algorithms to a later phase.
