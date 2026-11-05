# CubeLab — Phase 2 verification and handover

Implemented in `/Users/ayaanahmed/Desktop/RubixApp` on November 5, 2026. No deployment, backend or new dependency was added. Run `npm run dev`; the existing preview is at http://localhost:5173 (another local instance may choose 5174). Use `npm run build` for static `dist/`; hosting instructions remain in README.

## Changes and before/after

The IBM Plex Sans, teal-grey palette, framed sheet and large tabular timer remain. The scramble's filled panel, sheet hairline and vertical history divider were removed. Duplicate footer messages were removed. Phone spacing is tighter; primary timer controls remain within the initial phone viewport. A compact Inspection On/Off control and Settings action replace the event label. Settings is a centered opaque native dialog on desktop and a full-screen independently scrollable surface on mobile. Existing focus, hover capability gating, safe areas, dynamic viewport sizing, touch capture and zoom support remain.

Before screenshots: `before-desktop.png`, `before-mobile.png`. Final screenshots include both themes at 360, 390, 768, 1280 and 1440px (`light-*.png`, `dark-*.png`), Settings at those widths (`settings-*.png`), and arming/running/stopped/inspection states. Screenshots are actual browser output. Phone views are Chromium emulation, not physical devices. Test-generated solve history is produced by running the real timer, not by fabricating UI records.

## Functionality

- One validated, versioned preferences record with safe field defaults. Shared quick toggle/Settings state; default inspection OFF, 300ms hold, visible running time, visual warnings ON, sound muted, System appearance.
- Settings: inspection, 200/300/500ms hold, hidden running time, 8/12-second warning indicators, optional warning tones, Light/Dark/System theme, concise local-data explanation and WCA source link. Existing Phase 1 light/dark overrides are preserved.
- Inspection: the first press/release begins inspection without arming a solve; a main-area tap or Start inspection action works on phones. Subsequent hold/release starts the solve. The exact unrounded monotonic release timestamp determines no penalty below 15,000ms, +2 from 15,000ms, and DNF from 17,000ms. The countdown is merely visual and can lag by one frame.
- Inspection displays 8/12-second reminders and +2/DNF threshold states. A DNF attempt may continue to completion or be cancelled. Cancel, Escape, tab hiding, focus loss, pointer cancellation or refresh never record an unstarted/interrupted attempt as valid.
- Raw time stays unchanged. Independent inspection/manual penalties are stored separately; +2 and +2 add 4 seconds; any DNF takes precedence. Manual OK clears only the manual contribution. The last solve has a compact editor; each recent solve also has one inside its scramble details. DNF details retain measured time.
- Conflicting preferences, scrambling and penalty edits lock during active inspection/arming/timing. Per-attempt preferences are captured at attempt start. Failed new solves retain the existing retry mechanism; failed penalty edits keep the previous saved result.

Source: [WCA Regulations A3b/A4d/A4e](https://www.worldcubeassociation.org/regulations/#A4d), version April 1, 2026, inspected for this phase. This models normal personal inspection practice, not official competition equipment or the full judging process. Warning tones are not spoken judge calls.

## Architecture and migration

Kept React/TypeScript/Vite, cubing.js, native controls and the existing small IndexedDB repository. Added `data/preferences.ts`, `usePreferences`, penalty derivation, optional audio and focused Settings/Switch/PenaltyControl components. Timing updates now live inside `TimerWorkspace`; App, History and Settings do not rerender on every animation frame. No global store, backend or component library was introduced.

The physical IndexedDB database/store version remains **1**; no stores are dropped or recreated. `normalizeSolve` reads legacy records as result version 2, interpreting absent inspection/manual penalties as none. Normalized fields persist on subsequent writes. IDs, exact scramble strings, completion timestamps and raw fractional durations are retained. Manual edits read/modify/write in one transaction and cannot resurrect a deleted solve. A real version-1 fixture was tested in unit tests and Chromium across refresh.

Preferences use `cubelab-preferences`, version 1. Existing `cubelab-theme` light/dark is read only when no new preferences record exists, then carried forward on the next preference write. Invalid JSON, invalid field values and unknown versions fall back safely. No data is sent anywhere.

## Executed checks

- Baseline before changes: all 10 Phase 1 unit tests and all seven Phase 1 browser scenarios passed.
- Final unit/data suite: **27 passing**. Includes 14.999s, 15.000s, 16.999s, 17.000s boundaries; arming across thresholds; first press/release consumption; cancelled inspection; all hold durations; toggling between attempts; floored time formatting; independent cumulative penalties; DNF precedence; legacy records; transactional manual edits; deleted-record protection; invalid preferences and legacy theme; scramble generation races.
- Complete browser suite: **16 passing**. All seven Phase 1 regressions retained. Added preference/quick-toggle synchronization, setting persistence, native form Space behavior, hidden running time, settings lock, exact 15.000s inspection-to-solve recording, automatic+manual cumulative penalties, continuation after DNF, correct scramble association, Escape cancellation, simulated document hiding, pointer cancellation, refresh during inspection, legacy browser database/penalty refresh, emulated touch hold/release, optional audio-unavailable fallback and failed manual-write recovery.
- Visual matrix: timer and Settings in both themes at 360, 390, 768, 1280, 1440px; arming, running, inspection, stopped/penalized and expanded history. No horizontal overflow in matrix assertions. Final visual captures use normal browser time so resizing and compositor frames can settle; exact timing boundary tests and the brief arming-state capture retain a controlled clock.
- TypeScript strict check, ESLint, production build and diff whitespace check: **passed**.
- Taste inspector: **0 failures**, two intentional warnings for oversized digits and focus space, both required by this timer's brief. Impeccable detector produced only typography/radius documentation advisories; design documentation updated to reflect the intentional controls and measurements.
- Dependency audit: **0 high/critical**, the same seven moderate development-only reports from one minimatch glob-amplification advisory in the lint toolchain. No new dependency or forced downgrade. Existing December 5, 2026/before-public-release review date remains.
- Registry signature audit: **241 packages verified**, **102 with verified attestations**.
- Build warning retained: cubing.js has a lazy ~671kB minified WebAssembly wrapper chunk. No new warning was suppressed. Source design lint had zero failures; its warnings concern the audio method name `unlock`, required clock zero-padding and the existing floating-dialog shadow.

Independent source/screenshot review found no material correctness or visual issue and returned **Ship**, with the documentation update requested and completed in this handover. Review assumed a single local user/browser; cross-tab live synchronization remains out of scope.

## Design critique and motion

ROUND 2
Seen in one second: the current 3×3 timer with Inspection Off/On and the next scramble.
Idea: the hold/release ritual remains central while secondary choices move into Settings.
Live thing: the real timer, inspection and scrambles.
Layout: desktop=quiet frame / open scramble and timer / recent solves; phone=compact utility row / scramble / timer / quick result / recent solves; Settings=grouped native controls.
Scores (self critique): design 8 · usability 8 · creativity 6 · content 8 → overall 7.6.
Caps: familiar utility conventions intentionally limit creativity; app-screen rules apply, not marketing imagery/motion floors.
Top issues resolved: native dialog centering after reset; accidental inherited transparency/entrance on Settings; redundant framing/footers. No further material visual issue found in the inspected states. No new art direction or seed was dealt; the incumbent framed-sheet direction (72474461) was refined.

Motion gate: timer, inspection digits and keyboard shortcuts are high-frequency functional data, so no new movement was added. Switches update immediately. Settings opens immediately to avoid inherited decorative motion. Existing occasional deletion-confirmation motion remains reduced-motion safe. Physical feel and warning volume still require device testing.

## Remaining limits and acceptance

Phase 2's software/browser completion criteria are met by the executed checks. No algorithm libraries, statistics, sessions, accounts, multiplayer or other roadmap features were implemented.

Not tested on physical iPhone/Android, Safari, a screen-reader session, installed PWA, deployment headers or background guarantees. Audible tone volume/feel was not manually assessed; only visual fallback was browser tested. Tab hiding is event-simulated in Chromium, while focus loss and refresh are separately exercised. Browser cleanup can erase local data; export and cloud backup remain out of scope. Settings changes in another tab do not live-sync. Only 20 recent solves render; all remain stored. A completed solve can be lost if the tab closes before its IndexedDB transaction completes. There is no service worker or full offline guarantee.

## Local history

- `507e275`: validated preferences and lossless penalty normalization.
- `722db77`: inspection/settings UI, independent penalties, isolation of timer frames and automated coverage.
- Final documentation/screenshot commit is reported in the chat and `git log -1`.
