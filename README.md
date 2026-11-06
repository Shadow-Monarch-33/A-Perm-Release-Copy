# CubeLab — Phase 5B

A focused, responsive 3×3 speedcubing timer, algorithm library and Recognition, Algorithm Recall and physical Execution practice tool, with optional inspection, independent penalties and shared settings. No account or backend. Solves and practice sessions stay in separate browser IndexedDB databases; versioned preferences stay in localStorage. No telemetry or runtime requests to external services.

## Run

Requires Node 22.12+ (tested on Node 24.21) and npm 11.

```sh
npm ci --ignore-scripts
npm run dev
```

Open http://localhost:6001. Vite uses `server.port = 6001` and `strictPort = true`; an occupied port is an error, never a silent fallback. The server also binds to your LAN for phone testing; use the Network URL printed in the terminal on the same Wi-Fi.

```sh
npm run typecheck
npm run lint
npm test
npm run test:browser
npm run build
npm run test:production
npm run preview
```

Browser tests use an installed Google Chrome via Playwright. Close any other test run before running them; the development server must already run at strict port 6001. Output screenshots go in `outputs/`. `test:production` requires a fresh production build and starts/reuses a local preview at port 4173; it enforces the intended CSP in Chrome and checks the worker, lazy viewer, solve/save and failed-viewer fallback. Dependency install scripts are disabled in `.npmrc`; no blanket script approval is needed. The platform-specific optional esbuild binary works without its postinstall script. Only npm's committed lockfile is authoritative.

## Controls and interruption policy

With inspection off (default), hold Space or the main timer surface for the configured 200/300/500ms (default 300ms). The ready label appears; release to start. Press Space or the surface to stop. Releasing before ready cancels arming. Repeated keydown events and secondary pointers are ignored. Normal timing accepts a deliberate next hold immediately; short taps cannot start a solve. Inspection retains its 300ms tap guard. Editable fields, native selects and dialogs retain their keyboard interaction; intentional Tab-focused links/buttons do too.

Timing uses `performance.now()`; animation frames only redraw it. Raw milliseconds retain fractional precision; display floors to centiseconds and extends to minutes. Browser-tab hiding, focus loss, page departure and pointer cancellation cancel active attempts without recording a valid solve. Refresh discards an in-progress attempt. There is no background-timing guarantee or interrupted-attempt recovery. A stopped solve is saved immediately, but closing a tab before the IndexedDB transaction completes can still lose it.

Scrambles use `randomScrambleForEvent('333')` from cubing.js, not a random-move approximation. Stale asynchronous results are ignored. Active scramble controls are locked, the exact scramble is captured at start, and the next scramble generates after stopping. Failed generation disables starting and offers Retry. Failed saves keep the completed result in memory and block the next attempt until Retry succeeds. Keep the page open when a save error is shown.

## Inspection, settings and penalties

Inspection is off by default and configured only in Settings. With inspection enabled, the first Space press/release or timer tap begins inspection and cannot also begin a solve, however long it is held. During inspection, hold the timer/Space until ready, then release to start solving. Cancel inspection or Escape discards the attempt. Focus/tab loss, pointer cancellation and refresh also discard it; no unstarted inspection is saved. Inspection remains cancellable after DNF, or you may finish a physical solve recorded as DNF.

The official [WCA Regulations A3b/A4d/A4e](https://www.worldcubeassociation.org/regulations/#A4d) define the modeled behavior: 8/12 second warning points, +2 at exactly 15.000 seconds, DNF at exactly 17.000 seconds, cumulative independent start penalties. Boundaries use unrounded monotonic timestamps at release, never displayed countdown digits. Visual updates can lag by one animation frame. This personal browser utility is not an official competition timing system.

Settings is a centered native dialog on desktop and a full-screen scrollable panel on mobile. It includes inspection, hold duration, hidden running time, warning indicators, optional muted-by-default 8/12 second tones, and Light/Dark/System appearance. Native dialog focus confinement and global shortcut exclusions keep form interaction safe. Timer configuration, scramble actions and penalty editing lock while arming, inspecting or running. Appearance still follows device changes in System mode. Keyboard shortcuts and measured data are not animated.

Settings uses one `Preferences` model in `cubelab-preferences` localStorage. Version 1 fields are validated individually; invalid JSON or an unknown version uses safe defaults. A saved Phase 1 `cubelab-theme` light/dark preference is read when the new record does not exist, and carried into the new record on the first preference change. System is the default. Storage write failures show a message and keep preferences for the current visit.

Manual OK/+2/DNF controls appear below the timer for the last solve and inside each recent solve's details. OK clears only the manual penalty; it never clears an automatic inspection penalty. Two independent +2 penalties add four seconds; any DNF wins. Raw measured duration, ID, timestamp and scramble are never modified by penalty editing. The last stopped timer result updates with its manual penalty, and details retain measured time.

## Legacy data normalization

The IndexedDB database remains `cubelab`, physical store version 1. No object store is deleted or recreated. A versioned normalization (`resultVersion: 2`) interprets missing legacy inspection/manual penalties as `none` on read and writes normalized fields on the next write. Historical records keep their original IDs, raw durations, timestamps and scramble strings. `inspectionDuration` is optional. Manual penalty edits perform read/modify/write within one transaction, reject deleted records instead of resurrecting them, and update UI only after transaction completion. Failed edits keep the old result. Failed new solves retain Phase 1's retry mechanism.

## Interface and navigation

The desktop sidebar keeps Timer → Algorithms → Practice → Settings in that order. Its accessible collapse control sits within the brand header and reveals an icons-only rail and returns the space to the workspace; the validated `sidebarCollapsed` preference survives refresh. Pointer-triggered layout reflow uses 220ms with the existing ease-out token; keyboard/reduced-motion changes are immediate. Navigation never resets a running attempt.

Desktop recent history lives beneath navigation across Timer, Algorithms and Practice and scrolls independently; collapsed mode hides it. On phones it appears only below Timer. One History component preserves disclosure and confirmation state when its portal moves between hosts. The timer uses a full-width scramble header, central timing/statistics, and an optional lower-right preview (below the timer on mobile).

Algorithms follows **Methods → Method → Collection → Case**. CFOP provides Full/2-Look OLL/PLL. Back returns to the originating collection or CFOP, preserving collection filters and case-grid scroll; two-look cases retain their stage. Existing internal view-state navigation remains—this phase adds no URL router or new browser-history contract. Returning from Timer keeps the library's last view. Method variants sit near the heading; source metadata and documentation retain the references removed from the visual panel. [All 15 method audit findings](outputs/phase4d/METHOD_AUDIT.md) explain Belt's unimplemented layer/parity prerequisites and the removed misleading links.

## Timer experience

Pointer-used Timer controls hand Space back to timing; intentional Tab navigation keeps native button/summary behavior. Inputs, selects, dialogs and Algorithms own their normal keyboard interaction. Settings closes its native dialog before returning input, and timer options update before the next browser event. No per-button blur workaround is used.

Inspection is configured only in Settings. Tap the main timer surface or press/release Space to inspect, then hold/release to solve. The separate Start Inspection control is removed. Normal timing accepts a deliberate next hold immediately after stopping; short taps still cannot start a solve. Inspection retains its tap guard and all hold durations/penalty thresholds remain unchanged.

A completed solve saves immediately. Contextual OK / +2 / DNF choices target its stable ID and disappear after a successful edit or the next attempt. Failed edits retain the choices and a retry message. Older penalties remain editable in expanded History. Raw duration and automatic inspection penalties remain independent.

Ao5, Ao12 and PB derive from the entire loaded persisted history, not just the 20 rendered rows. The averages trim one best and one worst effective time; two DNFs produce DNF. Ao12 is a practice statistic. Raw milliseconds are averaged without intermediate rounding; display truncates to centiseconds like the timer. PB excludes DNF. Failed saves/edits do not alter the metrics.

The optional 54-sticker cube net is derived from the actual scramble using cubing.js. It defaults collapsed, retains yellow U / white D and loads no 3D player. The original net renderer uses an SDK-derived facelet map; attribution is in `src/core/cubeGeometry.LICENSE`. Memoized scramble content does not redraw on timer frames.

## Algorithm library

Timer, Algorithms and Practice share the existing shell. Switching sections is blocked during arming, inspection and running, with visible feedback; idle/stopped navigation preserves the displayed scramble, timer result and browsing filters. Timer Space shortcuts do not run while Algorithms or Practice is open. The cube pauses when returning to Timer.

Algorithms opens directly to 15 documented solving methods and their ordered stages. Only explicitly validated CFOP OLL/PLL stages expose runnable collections. Other shared family relationships are explanatory overviews, not inherited case libraries. PLL supplies 21 verified cases and OLL supplies all 57 standard numbers, one primary algorithm each. Both use the same exact-state diagrams, copy, previous/next navigation, favorites and lazy interactive player. OLL previews mask permutation colors; playback reports orientation success with PLL remaining. Browse OLL by its documented 14 shape groups, sort by number/group, or search an exact number, OLL label, Sune/Antisune, family or group. Family switching remembers query/group/sort for the visit; returning from a case restores the grid position.

CFOP OLL/PLL stages and the compact Full / 2-Look selector open the two-look variants: 3 edge + 7 corner orientation roles, and 2 corner + 4 edge permutation roles. All 16 roles share existing reference records and favorite IDs. Stage-specific diagrams, prerequisites, skips and partial completion labels explain each look; the references remain compact; Practice is a separate workspace. See [two-look coverage and proof](docs/TWO_LOOK_CONTENT.md).

Favorites use a separate validated `cubelab-algorithm-favorites` version-1 localStorage record; missing/unknown IDs are ignored. Failed writes retain current-visit changes with feedback. Bundled reference data is never modified. Phases 3/4A/4B make **no IndexedDB changes**; Phase 1/2 solve data and migration remain intact.

See [content provenance, stages, sources and validation](docs/ALGORITHM_CONTENT.md). Lau/PseudoFOP is a documented experimental proposal, distinct from beginner LBL. PLL sequences retain their existing provenance. OLL primary move records are adapted from the MIT-licensed Alg-Trainer source with its notice preserved; independent numbered sticker fixtures and all legal orientation classes are checked. No proprietary website code, diagrams or bulk algorithm database is imported. The unmodified cubing.js dependency uses its MPL-2.0 option; notices/source links ship in `public/THIRD_PARTY_NOTICES.txt`.

## Recognition and Algorithm Recall

Practice opens with one compact Setup: Recognition, Full PLL, all 21 cases and 10 questions by default. Choose Full PLL (21), Full OLL (57), 2-Look OLL edge orientation (3) or corner orientation (7), or 2-Look PLL corner permutation (2) or edge permutation (4). These 16 two-look roles reuse the verified full-case records. Choose all, favorites, selected cases, or a Full OLL/PLL group; session lengths are 10, 20 or endless. Empty selections cannot start. Contextual Practice actions exist only on populated CFOP collections.

Recognition shows an unnamed state-derived SVG and distinct same-collection answer choices (up to four, adapting to small stages). An acknowledged first answer reveals correctness and identity; Next is deliberate. Algorithm Recall shows the case name immediately, hides notation until Reveal, then offers Got it / Missed it as self-assessment. Required inverse AUF is shown separately before the unchanged verified notation. On short phones, revealed Recall keeps notation and assessment primary, moving the already-seen diagram into Holding & playback. Notation is selectable; native keyboard controls provide the keyboard workflow, with no added shortcuts or copy button.

Navigation pauses practice without discarding saved progress. Leaving Practice, opening Settings or a history confirmation, blur/document hiding, and refresh exclude the current question's response duration. Recognition correctness can still be recorded. Timing starts after the prepared diagram renders, uses a monotonic clock and excludes loading. Completed prior attempts retain their valid timings. Recall never claims objectively verified physical execution.

Summaries keep Recognition accuracy/mean valid response separate from self-reported Recall. Review missed cases starts a new session over the distinct missed IDs using the same mode, collection and length. End session leaves unanswered work unscored. The latest saved session/question or summary restores on refresh; older session rows remain stored without a history dashboard. Writes are acknowledged only after a transaction completes, with failed-save Retry and stale same-session revision protection. See [practice behavior, storage and exact mathematical domain](docs/PRACTICE.md).

## Structure

- `src/algorithms/`: typed method/stage/family/case/variant content, lightweight SVG recognition diagrams, validated favorites, method explorer and case detail; cubing.js viewer loads only on case selection.
- `src/practice/`: lazy-loaded setup, questions, balanced selection, AUF/classification, distinct result models, summaries and transactional practice repository.
- `src/core/timer.ts`: explicit pure state machine and centisecond formatter.
- `src/core/scramble.ts`: cubing.js integration and latest-request protection.
- `src/data/preferences.ts`, `src/hooks/usePreferences.ts`: validated, versioned shared preferences.
- `src/core/penalties.ts`: independent penalties and derived results.
- `src/core/inspectionAudio.ts`: optional user-activated tones with visual fallback.
- `src/components/TimerWorkspace.tsx`: frame-updated timer subtree; App, History and Settings do not rerender every timer frame.
- `src/hooks/`: input lifecycle, history operations and resolved theme.
- `src/data/solves.ts`: typed IndexedDB repository, validation and transactional writes.
- `src/components/`: responsive shell, scramble controls, timer surface, confirmed history deletion.
- `src/styles.css`, `DESIGN.md`: shared light/dark design tokens and responsive rules.
- `tests/`: state/data unit tests and actual Chromium browser integration tests.

React local state is sufficient. Stable UUID solve IDs and the repository interface leave storage replaceable without a speculative backend. Font files are bundled locally. A manifest, icon and mobile-safe layout prepare for future PWA work; there is deliberately no service worker, offline guarantee or complete installability claim.

## Static deployment — not deployed

Cloudflare Pages: build `npm ci --ignore-scripts && npm run build`, output `dist`, Node 24. `public/_headers` adds security headers.

Vercel: Vite preset, build `npm run build`, output `dist`, install `npm ci --ignore-scripts`. `vercel.json` adds equivalent headers. No environment variables or secrets are required. Use HTTPS. Hosts generally supply HSTS; configure it on a custom host if needed. Verify headers after deploying; Vite dev/preview do not apply host header configuration.

The build preserves cubing.js module boundaries and disables page-only module-preload injection, so its URL-based search worker never imports the React/DOM entry. This is covered by a production browser regression test. The CSP permits local workers/blob workers and WebAssembly for cubing.js, and inline styles for theme application. No external domains are allowed. Subpath hosting requires setting Vite's `base` to the deployed path and retesting asset paths.

## Limits

PLL (21) and OLL (57) have verified case data; other algorithm families have descriptive stages and references. Practice supports reference-case recognition and self-reported recall sessions. Smart-cube execution detection, new case datasets, spaced repetition, a Progress dashboard, accounts and social features remain deferred. Custom selection chooses existing cases; it does not author new cases or algorithms. History renders the latest 20 solves; all completed solves remain saved. Data belongs to this browser/profile and may be erased by browser cleanup; backup/export is a later feature. Concurrent tabs are not live-synchronized; reload to refresh their lists. Practice rejects stale revisions of the same session instead of replacing acknowledged results.

cubing.js includes a lazy-loaded ~671kB minified WebAssembly wrapper and ~511kB 3D-renderer chunk; Vite warns about its size. It is a dependency asset, not duplicated app logic. Avoid fetching algorithms or fonts remotely. The npm audit currently reports seven moderate development-tool advisories from one minimatch glob-amplification issue in typescript-eslint's dependency chain; no high/critical advisory. Not shipped in the static runtime, and lint uses only our fixed local file paths. Review by 2026-12-05 or before a public release; avoid npm's suggested forced downgrade across tooling versions.

## Research references

Brief inspection informed interaction and hierarchy only. No competitor code or assets were copied.

- [csTimer](https://www.cstimer.net/): hold/release timing and clear scramble presentation.
- [CubeTime](https://apps.apple.com/us/app/cubetime/id1600392245): restrained mobile utility and legitimate scramble emphasis.
- [CubeDesk](https://www.cubedesk.io/): opens directly to timer, with history secondary.
- [Twisty Timer](https://github.com/aricneto/TwistyTimer): mobile-first timer workflow and local solve management.
- [SpeedCubeDB](https://speedcubedb.com/a/3x3), [J Perm](https://jperm.net/algs/pll), [Speedsolving Wiki](https://www.speedsolving.com/wiki/index.php/3x3x3_speedsolving_methods), [speedcube.quest](https://speedcube.quest/algorithms/3x3) and [Alg-Trainer](https://github.com/tao-yu/Alg-Trainer): family taxonomy, orientation conventions and compact recognition. See the content document for attribution.
- [cubing.js scramble documentation](https://js.cubing.net/cubing/scramble/): documented fair random-state event API.

## Verification

See [Phase 4C verification](outputs/phase4c/VERIFICATION.md), [Phase 4B verification](outputs/phase4b/VERIFICATION.md), [two-look source/validation details](docs/TWO_LOOK_CONTENT.md), [Phase 4A verification](outputs/phase4a/VERIFICATION.md), [all OLL sources and validation](docs/OLL_CONTENT.md), [Phase 3 verification](outputs/phase3/VERIFICATION.md), [content sources](docs/ALGORITHM_CONTENT.md), and the retained Phase 1/2 reports under `outputs/`. Screenshots show actual Chrome output. Phone interactions use touch emulation, not physical-device or Safari testing.

Phase 4D evidence: [verification](outputs/phase4d/VERIFICATION.md) · [independent review](outputs/phase4d/INDEPENDENT_REVIEW.md).

Phase 5A evidence: [verification](outputs/phase5a/VERIFICATION.md) · [mathematics/data review](outputs/phase5a/MATH_AND_DATA_REVIEW.md) · [independent review](outputs/phase5a/INDEPENDENT_REVIEW.md) · [design documentation review](outputs/phase5a/DESIGN_REVIEW.md). Final executed totals and production/bundle results are recorded in the verification report. Real browser-tab visibility interruption was not established by the headed diagnostic (Chromium kept the document visible); emulated visibility and navigation/refresh/blur paths were checked. No physical-device, Safari or VoiceOver testing is claimed.

## Curated batch imports

The library now also exposes checked F2L (36 FR cases), CMLL (23 cases) and COLL (42 cases), plus imported OLL/PLL alternatives. Coverage is partial where reported; the original 78 reference cases and Practice primaries are unchanged. Run `npm run import:fetch`, then `npm run import:algs` for pinned, deterministic regeneration. [Pipeline, coverage and limits](docs/ALGORITHM_IMPORTS.md) · [source/license review](data/imports/SOURCE_REVIEW.md).

## Execution practice

Choose Execution in Practice, or Practice Execution on a full algorithm case to retain its selected variant. All 78 primaries and 612 accepted imported variants have checked physical setups. F2L FR (36 cases) and CMLL (23 cases) remain subsets; COLL has 42 source cases. Hold Space/timer to arm, release to start, press/tap to stop; inspection is disabled only here. Setup is outside the measured interval; the app does not detect physical completion.

Each variant has separate PB/Ao5/Ao12, mean valid time, attempt count and recent records. OK/+2/DNF retain measured milliseconds; deletion is confirmed. The separate version-1 `cubelab-execution` IndexedDB stores case/variant IDs, a notation-content key, setup hash and complete reference snapshots. A changed notation gets a separate history; missing variants retain a read-only Saved variant histories view. Failed writes retain a retryable draft while this page remains open. Refresh before acknowledgement can lose an unsaved draft; active interrupted/refresh attempts are not saved. No execution data enters ordinary solves or Recognition/Recall sessions.

[Phase 5B verification and screenshots](outputs/phase5b/VERIFICATION.md). Your local Vite edit remains unchanged; `npm run dev -- --port 6001` uses the requested port.
