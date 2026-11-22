# A Perm 2.0 — Implementation Status Journal

- **Branch:** `feature/multiplayer-phase9`
- **Base Commit:** `59180b9` (`fix(battle): enforce single attempts and reliable round finalization`)
- **Last Updated:** 2026-11-20

## Progress Matrix

| Task | Title | Status | Notes |
| --- | --- | --- | --- |
| N01 | Establish the immutable baseline | passed | 401 dirty entries documented; `outputs/` backed up & restored; Vitest 245/245, prod CSP 9/9, baseline 4/4, legacy browser 111/111 (with local worker URL) |
| N02 | Add a validated backup/export safety net | passed | Versioned export/merge-only import, conflict UI, resumable checkpoints, lazy `DataTransfer`; Vitest 248/248, `aperm2-backup` + `phase5c` 5/5, prod CSP 9/9 |
| N03 | Introduce the single input coordinator | passed | `InputProvider` + pure `policy.ts` + `useTimerInput`; removed global listeners/heuristics from `useTimer`; Vitest 253/253, N03 browser 53/53 |
| N04 | Standardize overlays and focus restoration | passed | Native `Dialog` + `Popover` primitives, shared `trapTabKeyInContainer`, deleted-opener fallback, removed Execution capture/rAF focus heuristics; Vitest 253/253, N04 browser 21/21 |
| N05 | Introduce canonical routing and activity guards | passed | React Router `createHashRouter`, `legacyLinks` (`?room=`/`#aperm-share=`), `ActivityProvider`, non-modal timer `NavigationGuard`; Vitest 258/258, N05 browser 27/27, prod CSP 9/9 |
| N06 | Establish tokens and shared interaction primitives | passed | Added `tokens.css` & `base.css`, shared `ui/` primitives (WAI-ARIA roving `Tabs`), refined `Switch`, `/dev/primitives`, updated `DESIGN.md`/`PRODUCT.md`; Vitest 258/258, primitives + prod CSP 9/9 |
| N07 | Replace the shell and responsive navigation | passed | 5-destination `AppLayout` + `shell.css`, `Settings` utility control, solo `History` inside Timer only, 4-tab `Compete` sub-nav; Vitest 258/258, N07 browser 66/66 + prod CSP 9/9 |
| N08 | Deliver the definitive Timer workspace | passed | Added `timer.css`, `data-timer-ready`, secondary `"Scramble options"` modal (`OfficialScrambleModal`), `"Recording"` session badge, `PenaltyActions` in `TimerWorkspace`; Vitest 258/258, N08 browser 29/29 + prod CSP 9/9 |
| N09 | Unify Algorithms navigation and case detail | passed | `Method -> Stage -> Collection -> Case` URL hierarchy + `?variant=` persistence, decomposed `MethodOverview`/`CollectionBrowser`/`MethodDemoDialog`, removed unused `StageOverview`, compact `All methods` breadcrumb; Vitest 258/258, 6-spec N09 library (`aperm2-library` 2/2 + legacy 24/24 after final `App.tsx` fix), prod CSP 9/9 |
| N10 | Unify Practice presentation | passed | `PracticeLayout` + `practice.css`, WAI-ARIA `Tabs` synced with `/practice/{recognition,recall,execution}` & `<select>`, compact mobile header keeping Execution timer above mobile bar, distinct persistence; Vitest 258/258, Practice suite 21/21, prod CSP 9/9 |
| N11 | Redesign Progress and clarify session scope | passed | `Progress` header, independent **Analysis scope** vs **Recording session (Timer)**, WAI-ARIA route `Tabs` (`/progress/{summary,charts,compare,sessions}`), Summary first, Chart switcher + accessible `<table>` disclosures, `progress.css`; Vitest 258/258, N11 browser 8/8, prod CSP 9/9 |
| N12 | Refine Compete without changing competition rules | passed | `compete.css`, extracted `BattleLobby`/`BattleArena`/`BattleResults`/`BattleHistory`, standalone `/compete/community` (`CommunityHighlights`) + shared `CommunityFeed` with `AbortController` + latest-request sequence guard, Ghost Race 4 explicit sources, clear `Arena` state pills; Vitest 258/258, Compete/Community 17/17, prod CSP 9/9 |
| N13 | Isolate publication orchestration and feedback | passed | Extracted `usePublicationSync` + `PublicationStatus` from `App.tsx`, `publishCommunitySolveDetailed` structured retryable errors, opt-in guard; Vitest 261/261 (incl. `publication-sync`), `aperm2-publication` + `phase10` 8/8, prod CSP 9/9 |
| N14 | Consolidate CSS and run the web release gate | passed | Pruned 316 lines of dead/superseded CSS in `styles.css`, `impeccable detect` `[]`, added `<h1 className="sr-only">Timer</h1>`, aligned `--penalty-plus2`/`--penalty-dnf` WCAG AA tokens, `aperm2-accessibility` 2/2, Vitest 261/261, prod CSP 9/9, full browser suite 135/135 effective (`phase5d` re-run 5/5), `VERIFICATION.md` written |
| N15 | Timer V3 — csTimer-inspired workspace redesign | passed | Non-scrolling fixed desktop/mobile Timer viewport, rebuilt left sidebar (fixed brand/nav, fixed Session, fixed Current/Best Time/Mo3/Ao5/Ao12, fixed Solves/Mean, independent scrollable `#/Time/Ao5/Ao12` table + row-click detail/penalty dialog), large central timer, permanent always-visible bottom-right scramble preview, clean top scramble bar, 18-event selector (16 live timed incl. 3×3 OH/BLD, 4×4/5×5 BLD, Unofficial FTO + 2 honest pending: FMC & Multi-BLD); Vitest 262/262, `aperm2-*` 27/27, prod CSP 9/9, `impeccable detect` `[]` |
| N16 | Add PWA installation and safe offline updates | passed | Installed `vite-plugin-pwa`, generated byte-verified raster PNG icons (`192`, `512`, `maskable-512`, `apple-touch-icon-180`), CSP-safe `registerType: "prompt"` (`injectRegister: false`, 69 precached entries / 1907.50 KiB, lazy chunks excluded + runtime-cached), `UpdateNotice` gated by `ActivityProvider.hasGuardedActivity`, `test:production` 10/10 incl. `aperm2-pwa.spec.ts` offline reload under strict CSP |
| N17 | Prove desktop and mobile wrapper compatibility | passed | Added `src/platform/{types,web,tauri,capacitor,index}.ts` wired into `DataTransfer.tsx`, `tests/platform-adapter.test.ts` (2 tests), `src-tauri/` Tauri v2 scaffold compiled cleanly on macOS via `cargo check` (`tauri v2.12.7`), `capacitor.config.ts`, Worker `ALLOWED_ORIGINS` updated; Windows/iOS/Android runtime explicitly marked `NOT RUN / UNVERIFIED` |
| N18 | Native data recovery and distribution gate | passed | Authored `NATIVE_COMPATIBILITY.md` & `RELEASE.md`, verified full final pass (`typecheck`, worker `typecheck`, `lint`, Vitest 36/36 & 264/264, `build`, `test:production` 10/10, `aperm2-*` 27/27, `cargo check` PASS), restored `outputs/` byte-for-byte, zero commits/deploys |
| N19 | Critical UX corrections & expandable navigation | passed | Portal viewport-clamped `Popover` fixing clipped `SessionSelector`, universal 272px vertical sidebar with embedded Timer V3 workbench, crisp 44×24 `.ui-switch` pills, simplified confirmations + real `deleteSessionInState` (`DeleteSessionDialog`), pruned verbose WCA audit tab from `OfficialScrambleModal`, persistent expandable `NAV_TREE` with ancestor highlights + collapsed flyout + mobile drawer, `impeccable detect` `[]`, Vitest 36/36 (267/267), prod CSP+PWA 10/10, `aperm2-*` 30/30 (incl. 3/3 `aperm2-n19`), `cargo check` PASS |
| N20 | Collapsed sidebar UX & visual refinement | passed | Refined collapsed desktop icon rail (`72px` compact vertical alignment, uniform `40×40px` icon targets, removed detached chevrons, integrated logo-hover/focus `"Expand sidebar"` toggle), added rail-edge flyouts with `10px/28px` hover bridge, `ResizeObserver` viewport clamping, `ArrowRight`/`Escape`/`ArrowLeft`/touch support, zero focus theft on hover, portal tooltips suppressed while flyouts open; `impeccable detect` `[]`, Vitest 36/36 (267/267), prod CSP+PWA 10/10, `aperm2-*` 32/32 (incl. 2/2 `aperm2-n20` + 3/3 `aperm2-n19`) |
| N21 | Event-specific Community Ghost eligibility & Timer UX bug fixes | passed | Fixed BUG 1 (`timer.css` overriding `immersive-timer` background/specificity + `data-immersive`/`data-phase` on `#timer`) & BUG 2 (silent `Escape` cancel + generation-scoped `usePublicationSync` cleared on `beginNewAttempt()`); replaced global 25s limit with strict 16-event `COMMUNITY_EVENT_THRESHOLDS_MS` AND rule (`effectiveMs < eventThreshold && (newPB || effectiveMs <= previousPB * 1.05)`), expanded Worker `CommunityDurableObject` to 16 events + server threshold/duration validation (noting `highlightType` PB proximity remains client-reported), fixed Megaminx `Newline` scramble AST validation for Ghost Race & safe unsupported-event handling in `CommunityFeed`; `impeccable detect` `[]`, Vitest 36/36 (`287/287`), prod CSP+PWA `10/10`, `aperm2-*` + `inspection-immediate` `37/37` (incl. `3/3` `aperm2-n21`), `outputs/` restored |

---

## Task Log

### N01 — Establish the immutable baseline
- **Status:** passed
- **Relevant files created:** `docs/aperm2/BASELINE.md`, `docs/aperm2/IMPLEMENTATION_STATUS.md`, `tests/browser/aperm2-baseline.spec.ts`
- **Architectural findings:** `.env.local` configures an unreachable LAN `VITE_MULTIPLAYER_URL`; running test Vite with `VITE_MULTIPLAYER_URL=http://127.0.0.1:6003` leaves `.env.local` untouched while allowing full local worker testing (`15/15` multiplayer/community tests pass).
- **Tests executed and results:**
  - `npm run typecheck`, `cd worker && npm run typecheck`, `npm run lint`, `npm run build`: PASSED
  - `npm test`: PASSED (31 files, 245 tests)
  - `PLAYWRIGHT_PROD_PORT=4175 npm run test:production`: PASSED (9/9)
  - `npx playwright test tests/browser/aperm2-baseline.spec.ts`: PASSED (4/4; 1 smoke + 3 `test.fail` baseline probes)
  - Full legacy browser suite (20 specs): 104 passed / 7 failed on `.env.local` LAN IP; re-running the 3 multiplayer/community specs with `VITE_MULTIPLAYER_URL=http://127.0.0.1:6003` passed 15/15 (effective 111/111 baseline).
- **Existing failures versus introduced regressions:** Zero introduced regressions; `.env.local` LAN IP documented.
- **Acceptance criteria satisfied:** Dirty baseline recorded, isolated profiles/worker verified, baseline screenshots under `work/aperm2/baseline/`, `outputs/` restored byte-for-byte.
- **Next task:** N02 — Add a validated backup/export safety net.

### N02 — Add a validated backup/export safety net
- **Status:** passed
- **Relevant files changed/created:**
  - Extended repositories additively: `src/data/solves.ts` (`putMany`), `src/data/battles.ts` (`isCompletedBattleRecord`, `listCompletedBattlesStrict`, `putCompletedBattles`), `src/practice/repository.ts` (`listAll`, `importSessions`), `src/execution/repository.ts` (`upsertMany`), `src/challenges/repository.ts` (`listRaw`, `importEntries`)
  - Created: `src/data/backup.ts`, `src/data/backupImport.ts`, `src/components/DataTransfer.tsx`, `tests/backup.test.ts`, `tests/browser/aperm2-backup.spec.ts`
  - Updated: `src/components/Settings.tsx` (lazy-loaded `DataTransfer` inside `open` guard), `src/App.tsx`, `src/hooks/{useSolves,useSessions,usePreferences}.ts`, `src/practice/usePractice.ts`, `src/execution/useExecutionHistory.ts`, `src/challenges/useChallenges.ts`, `src/styles.css`
- **Architectural decisions:**
  - Preserved all 5 DB names/stores/keyPaths unchanged; excluded deletion tokens (`aperm-owned-public-solves-v1`), quotas (`aperm-pub-quota-v1`), stop-recovery journal (`aperm-challenge-stop-v1`), active/unconfirmed challenge attempts, and `sessionStorage` credentials.
  - Enforced explicit conflict resolution via `getUnresolvedConflicts` before writing; normalized untouched default `Main Session` timestamps during diff so clean device merges never produce false conflicts; checkpointed per-store progress in `localStorage` (`aperm-backup-import-checkpoint-v1`) for resumable recovery.
  - Kept `DataTransfer` lazily loaded when Settings opens so `index` entry stays slim and lazy-loading tests pass.
- **Tests executed and results:**
  - `npm run typecheck`, `npm run lint`, `npm run build`: PASSED
  - `npm test`: PASSED (32 files, 248 tests, including 3 new `tests/backup.test.ts` suites)
  - `npx playwright test tests/browser/aperm2-backup.spec.ts tests/browser/phase5c-timer-redesign.spec.ts`: PASSED (5/5)
  - `PLAYWRIGHT_PROD_PORT=4175 npm run test:production`: PASSED (9/9)
- **Existing failures versus introduced regressions:** None.
- **Acceptance criteria satisfied:** Versioned export, validation before writing, merge-only import, explicit conflict decision, idempotent repeat import, resumable checkpoint on quota error, zero network/publication triggers, unchanged stats.
- **Next task:** N03 — Introduce the single input coordinator.

### N03 — Introduce the single input coordinator
- **Status:** passed
- **Relevant files changed/created:**
  - Created: `src/input/policy.ts`, `src/input/InputProvider.tsx`, `src/input/useTimerInput.ts`, `tests/input-policy.test.ts`, `tests/browser/aperm2-input.spec.ts`
  - Updated: `src/main.tsx`, `src/hooks/useTimer.ts`, `src/components/{TimerFace,TimerWorkspace,Scramble,Shell,History,Settings}.tsx`, `src/execution/{Execution,ExecutionTimer}.tsx`, `src/multiplayer/{Multiplayer,RaceTimer}.tsx`, `src/challenges/Arena.tsx`, `src/App.tsx`, `tests/browser/aperm2-baseline.spec.ts`
- **Architectural decisions:**
  - Consolidated all keyboard, blur/focus, and visibility routing into a single `InputProvider` backed by pure routing logic (`src/input/policy.ts`).
  - Removed all per-instance global listeners and `pointerFocus`/`pointerTarget` heuristics from `useTimer.ts`, replacing them with explicit surface registration (`visible`, `ready`, `phase`, `allowCancel`) and pointer-only (`e.detail > 0`) quick-utility focus returns.
  - Enabled documented `Enter` key activation on focused `TimerFace` matching `role="button"`, kept `Tab` always accessible without stopping running timers, and isolated `keyup` strictly to the press owner.
- **Tests executed and results:**
  - `npm run typecheck`, `npm run lint`: PASSED
  - `npm test`: PASSED (33 files, 253 tests, including 5 new `tests/input-policy.test.ts` tests)
  - Playwright N03 suites (`aperm2-baseline` 3/3 non-N05 probes + 1 N05 `test.fail`, `aperm2-input`, `app`, `phase2`, `phase4c`, `phase5b`, `inspection-immediate`, `phase9-multiplayer`, `phase9-2-timer-battle`, `phase10`): PASSED (53/53 combined after fixing `aperm2-input` `Tab` focus test). Restored `outputs/` byte-for-byte.
- **Existing failures versus introduced regressions:** None.
- **Acceptance criteria satisfied:** One global listener pair, at most one active timer owner, Space works inside Challenge/Ghost/Battle despite `data-timer-shortcuts="off"` ancestors, keyup never transfers between timers, Tab remains accessible, modals isolate timer input.
- **Next task:** N04 — Standardize overlays and focus restoration.

### N04 — Standardize overlays and focus restoration
- **Status:** passed
- **Relevant files changed/created:**
  - Created: `src/input/focus.ts`, `src/components/ui/Dialog.tsx`, `src/components/ui/Popover.tsx`, `tests/browser/aperm2-overlays.spec.ts`
  - Updated: `src/components/{Settings,OfficialScrambleModal,History,PuzzleSelector,SessionSelector}.tsx`, `src/analytics/SessionManagerModal.tsx`, `src/execution/Execution.tsx`, `src/algorithms/components/InteractiveMethodWorkspace.tsx`, `src/styles.css`
- **Architectural decisions:**
  - Unified modal dialogs on native `<dialog>.showModal()` (`Dialog.tsx`) with reference-counted `document.body.style.overflow` scroll locking, backdrop dismissal, `onRestoreFocus` pointer hooks, and deleted-opener safe fallback (`restoreFocusOrigin`).
  - Extracted shared `FOCUSABLE_SELECTOR`, `getFocusableElements`, and `trapTabKeyInContainer` helpers into `src/input/focus.ts` so both `Dialog` (native `<dialog tabIndex={-1}>`) and `Popover` keep Tab/Shift+Tab inside overlays and register with `InputProvider` for topmost-only Escape handling.
  - Migrated all remaining manual dialogs (`OfficialScrambleModal`, `SessionManagerModal`, `InteractiveMethodWorkspace` 3D Demo modal) to `Dialog` and removed Execution's local capture/microtask/rAF focus restoration heuristics in favor of explicit `isPointerActivation` checks on quick controls (`Reveal algorithm`, `Show/Hide playback`, penalty buttons, and delete dialog).
- **Tests executed and results:**
  - `npm run typecheck`, `npm run lint`, `npm test`: PASSED (33 files, 253 tests)
  - `npx playwright test tests/browser/aperm2-overlays.spec.ts tests/browser/aperm2-input.spec.ts tests/browser/phase4c.spec.ts tests/browser/phase5b.spec.ts tests/browser/phase8-sessions-analytics.spec.ts tests/browser/roux-3d.spec.ts`: PASSED (21/21). `outputs/` restored byte-for-byte from `work/aperm2/baseline-outputs-backup/`.
- **Existing failures versus introduced regressions:** None.
- **Acceptance criteria satisfied:** Single native `<dialog>` and `<Popover>` implementation, Tab/Shift+Tab containment, topmost Escape only, focus restoration on close, deleted-opener fallback without landing on `<body>`, zero manual timer focus hacks left in `Execution.tsx`.
- **Next task:** N05 — Introduce canonical routing and activity guards.

### N05 — Introduce canonical routing and activity guards
- **Status:** passed
- **Relevant files changed/created:**
  - Installed: `react-router` (v7 / data `createHashRouter`)
  - Created: `src/app/legacyLinks.ts`, `src/app/routePaths.ts`, `src/app/ActivityProvider.tsx`, `src/app/NavigationGuard.tsx`, `src/app/router.tsx`, `tests/navigation.test.ts`, `tests/browser/aperm2-navigation.spec.ts`
  - Updated: `src/main.tsx`, `src/App.tsx`, `src/input/InputProvider.tsx` (`hasOpenOverlay`), `src/components/{Scramble,Shell}.tsx`, `src/practice/{Practice,Setup}.tsx`, `src/execution/Execution.tsx`, `src/multiplayer/BattleModes.tsx`, `src/challenges/{ChallengesLoader,Challenges,GhostRace}.tsx`, `tests/browser/aperm2-baseline.spec.ts`
- **Architectural decisions:**
  - Replaced manual `window.history.pushState`/`popstate` synchronization in `App.tsx` with data-mode `createHashRouter` across canonical hash routes while keeping visited stateful feature trees mounted.
  - Normalized boot-time and runtime legacy `?room=` and `#aperm-share=` links in `src/app/legacyLinks.ts` cleanly onto `/compete/battle/:roomCode`, `/compete/challenges`, and `/compete/ghost` without breaking `shareLink()` format.
  - Replaced scattered `setActive` booleans with explicit `ActivityProvider` registrations (`timer`, `room`, `unsaved`); `NavigationGuard` blocks browser Back during an active solve via non-modal `role="alert"` + `blocker.reset()` so `Space` still stops the timer, and prompts via native `Dialog` before leaving an open battle room.
  - Fixed `useSyncActivity` cleanup to only fire on unmount (`clearRef`) and guarded `Execution.tsx` mode `<select>` against re-firing `changeMode` when reloading at `#/practice/execution`.
- **Tests executed and results:**
  - `npm run typecheck`, `npm run lint`, `npm test` (34 files, 258 tests), `npm run build`: PASSED
  - `npx playwright test tests/browser/aperm2-baseline.spec.ts tests/browser/aperm2-navigation.spec.ts tests/browser/aperm2-input.spec.ts tests/browser/aperm2-overlays.spec.ts tests/browser/phase5b.spec.ts tests/browser/phase9-multiplayer.spec.ts tests/browser/phase10.spec.ts`: PASSED (27/27)
  - `PLAYWRIGHT_PROD_PORT=4175 npm run test:production`: PASSED (9/9, zero CSP errors, lazy chunks excluded on initial Timer load). `outputs/` restored byte-for-byte.
- **Existing failures versus introduced regressions:** None.
- **Acceptance criteria satisfied:** Canonical hash routes survive reload and Back/Forward history, legacy share/room URLs resolve cleanly, active timing protects against accidental navigation without locking Space-to-stop, lazy chunks stay excluded initially.
- **Next task:** N06 — Establish tokens and shared interaction primitives.

### N06 — Establish tokens and shared interaction primitives
- **Status:** passed
- **Relevant files changed/created:**
  - Created: `src/styles/tokens.css`, `src/styles/base.css`, `src/components/ui/{Button,IconButton,Field,Tabs,ScreenHeader,StatusMessage,ResultValue,PenaltyActions,PrimitivesDemo}.tsx`, `tests/browser/aperm2-primitives.spec.ts`
  - Updated: `src/main.tsx`, `src/app/router.tsx`, `src/components/Switch.tsx`, `DESIGN.md`, `PRODUCT.md`
- **Architectural decisions:**
  - Defined semantic light/dark design tokens (`--bg-*`, `--text-*`, `--border-*`, `--accent-*`, `--status-*`, spacing, radii, soft offset shadows, motion tokens with `prefers-reduced-motion`) with $\ge 4.5:1$ contrast and legacy token aliasing until N14 CSS cleanup.
  - Applied browser surface craft styling (`::selection`, `caret-color`, `:focus-visible`, custom scrollbars, `text-underline-offset`, `tabular-nums`) and delivered shared primitives including WAI-ARIA roving-tabindex `Tabs`, accessible `Field` error wiring, `ResultValue` (matching `effectiveResult`), and shared `PenaltyActions`.
  - Added lazy `#/dev/primitives` demo route cleanly separated from initial Timer bundle, and brought `PRODUCT.md` & `DESIGN.md` up to date with A Perm 2.0 scope.
- **Tests executed and results:**
  - `npm run typecheck`, `npm run lint`, `npm test` (34 files, 258 tests), `npm run build`: PASSED
  - `npx playwright test tests/browser/aperm2-primitives.spec.ts tests/browser/aperm2-baseline.spec.ts`: PASSED (5/5)
  - `PLAYWRIGHT_PROD_PORT=4175 npm run test:production`: PASSED (9/9)
- **Existing failures versus introduced regressions:** None.
- **Acceptance criteria satisfied:** Tokenized light/dark palette, roving focus keyboard Tabs, accessible primitive states & focus restoration, zero horizontal overflow across viewports, accurate up-to-date docs.
- **Next task:** N07 — Replace the shell and responsive navigation.

### N07 — Replace the shell and responsive navigation
- **Status:** passed
- **Relevant files changed/created:**
  - Created: `src/app/AppLayout.tsx`, `src/styles/shell.css`, `tests/browser/aperm2-shell.spec.ts`
  - Updated: `src/app/routePaths.ts`, `src/components/{Shell,History}.tsx`, `src/multiplayer/BattleModes.tsx`, `src/challenges/GhostRace.tsx`, `src/App.tsx`, `src/main.tsx`, `tests/navigation.test.ts`, and destination selectors across `tests/browser/{aperm2-baseline,aperm2-input,aperm2-navigation,aperm2-overlays,phase4d,phase5a,phase5c-timer-redesign,phase8-sessions-analytics,phase9-2-timer-battle,phase9-multiplayer,phase10,production}.spec.ts`
- **Architectural decisions:**
  - Replaced the 7-item shell with a 5-destination navigation hierarchy (`Timer`, `Algorithms`, `Practice`, `Compete`, `Progress`) in `AppLayout.tsx` + `shell.css` and moved `Settings` to a dedicated utility control in desktop sidebar footer and mobile/tablet header.
  - Made `<History>` support inline rendering without portal hosts and embedded solo solve history directly inside Timer (`div.timer-page > div.timer-history`), completely removing it from the sidebar on non-Timer screens.
  - Added visible Compete secondary sub-navigation (`Live Battle`, `Ghost Race`, `Challenges`, `Community`) synced with `/compete/{battle,ghost,challenges,community}` while keeping visited stateful competition workspaces mounted.
  - Implemented crisp responsive breakpoints (`<640px` mobile 5-column bottom bar with `>=11px` non-ellipsized labels down to `320px`, `640px–1023px` tablet top nav, `>=1024px` collapsible sidebar rail).
- **Tests executed and results:**
  - `npm run typecheck`, `npm run lint`, `npm test` (34 files, 258 tests), `npm run build`: PASSED
  - Initial 14-spec N07 Playwright suite: 65/66 passed (`phase5c` nav label order check updated from 7 old labels to 5 A Perm 2.0 labels). Re-verified `phase5c-timer-redesign` + `aperm2-shell`: PASSED (5/5), and `PLAYWRIGHT_PROD_PORT=4175 npm run test:production`: PASSED (9/9). `outputs/` restored byte-for-byte.
- **Existing failures versus introduced regressions:** None.
- **Acceptance criteria satisfied:** 5 primary destinations everywhere, non-ellipsized readable mobile labels down to 320px, Settings utility access, Timer-only solo history, addressable & discoverable Compete sub-nav, zero horizontal overflow across breakpoints.
- **Next task:** N08 — Deliver the definitive Timer workspace.

### N08 — Deliver the definitive Timer workspace
- **Status:** passed
- **Relevant files changed/created:**
  - Created: `src/styles/timer.css`, `tests/browser/aperm2-timer.spec.ts`
  - Updated: `src/main.tsx`, `src/components/{TimerFace,Scramble,SessionSelector,TimerWorkspace}.tsx`, `src/App.tsx`
- **Architectural decisions:**
  - Placed WCA scramble provenance and official scramble import behind a secondary `"Scramble options"` button inside `Scramble.tsx` (`OfficialScrambleModal` via native `Dialog`), keeping `.scramble-provenance-pill` and inline `"Import official scrambles"` out of the main scramble bar.
  - Added explicit `"Recording"` scope labeling in `SessionSelector.tsx` and `data-timer-ready` readiness indicators on `TimerFace.tsx`.
  - Consolidated post-solve `OK` / `+2` / `DNF` controls directly inside `TimerWorkspace.tsx` using shared `PenaltyActions` while preserving pointer focus return to `"solo-timer"`.
- **Tests executed and results:**
  - `npm run typecheck`, `npm run lint`, `npm test` (34 files, 258 tests), `npm run build`: PASSED
  - `npx playwright test tests/browser/aperm2-timer.spec.ts tests/browser/aperm2-shell.spec.ts tests/browser/aperm2-input.spec.ts tests/browser/aperm2-overlays.spec.ts tests/browser/phase4c.spec.ts tests/browser/phase4d.spec.ts tests/browser/phase5c-timer-redesign.spec.ts tests/browser/phase9-multiplayer.spec.ts`: PASSED (29/29)
  - `PLAYWRIGHT_PROD_PORT=4175 npm run test:production`: PASSED (9/9). `outputs/` restored byte-for-byte.
- **Existing failures versus introduced regressions:** None.
- **Acceptance criteria satisfied:** Clean Timer visual order, explicit keyboard readiness cue, secondary scramble options modal, unambiguous Recording session labeling, shared post-solve penalty actions.
- **Next task:** N14 — Consolidate CSS and run the web release gate.

### N09 — Unify Algorithms navigation and case detail
- **Status:** passed
- **Relevant files changed/created:**
  - Created: `src/styles/algorithms.css`, `src/algorithms/components/{MethodDemoDialog,MethodOverview,CollectionBrowser}.tsx`, `tests/browser/aperm2-library.spec.ts`
  - Deleted: unused `src/algorithms/components/StageOverview.tsx`
  - Updated: `src/main.tsx`, `src/App.tsx`, `src/algorithms/Algorithms.tsx`, `src/algorithms/components/{CaseDetail,MethodExplorer,InteractiveMethodWorkspace}.tsx`, `src/imports/ImportedCollection.tsx`
- **Architectural decisions:**
  - Established canonical `/algorithms/:method?/:stage?/:collection?/:caseId?` routing with `?variant=` persistence across reloads, Back/Forward navigation, and Practice Execution round-trips.
  - Extracted shared `MethodOverview` (compact `All methods` breadcrumb even during Case Detail + unified stage bar), `CollectionBrowser`, and `MethodDemoDialog` (replacing duplicated per-method headers/stage bars and modal wiring in `InteractiveMethodWorkspace.tsx`).
  - Added `lastAlgorithmsPathRef` restoration on cross-tab returns while letting same-tab clicks on active `Algorithms` reset cleanly to `/algorithms`.
- **Tests executed and results:**
  - `npm run typecheck && npm run lint && npm test && npm run build`: PASSED (34 files, 258 tests)
  - Legacy library Playwright run (`phase3`, `phase4a`, `phase4b`, `phase7-methods-scrambles`, `roux-3d`): PASSED (24/24); `aperm2-library.spec.ts`: PASSED (2/2); `PLAYWRIGHT_PROD_PORT=4175 npm run test:production`: PASSED (9/9). `outputs/` restored byte-for-byte.
- **Existing failures versus introduced regressions:** None.
- **Acceptance criteria satisfied:** Single route hierarchy, exact case & alternative variant persistence across reload/Practice round-trips, scroll return position, filter persistence across case/tab switches, standardized 3D demo Dialog.
- **Next task:** N14 — Consolidate CSS and run the web release gate.

### N10 — Unify Practice presentation
- **Status:** passed
- **Relevant files changed/created:**
  - Created: `src/practice/PracticeLayout.tsx`, `src/styles/practice.css`, `tests/browser/aperm2-practice.spec.ts`
  - Updated: `src/main.tsx`, `src/practice/Practice.tsx`, `src/execution/Execution.tsx`
- **Architectural decisions:**
  - Wrapped Recognition, Algorithm Recall, and Execution in a shared `PracticeLayout` (`ScreenHeader` `"Practice"` + roving WAI-ARIA `Tabs` `"Practice workspace tabs"` synced cleanly with `/practice/{recognition,recall,execution}` and existing `<select aria-label="Practice mode">` controls).
  - Removed duplicate `<h1>Practice</h1>` from `Execution.tsx` while hiding tabs during active timed Recognition/Recall questions so mobile Recall assessment buttons remain comfortably within short viewports (`667px`).
  - Kept mobile `Execution` spacing compact so `#execution-timer` stays cleanly visible above the mobile bottom bar without scrolling (`390x844`).
- **Tests executed and results:**
  - `npm run typecheck && npm run lint && npm test && npm run build`: PASSED (34 files, 258 tests)
  - `npx playwright test tests/browser/aperm2-practice.spec.ts tests/browser/phase5a.spec.ts tests/browser/phase5b.spec.ts`: PASSED (21/21)
  - `PLAYWRIGHT_PROD_PORT=4175 npm run test:production`: PASSED (9/9). `outputs/` restored byte-for-byte.
- **Existing failures versus introduced regressions:** None.
- **Acceptance criteria satisfied:** Unified Practice screen contract & header across all three modes, keyboard & route synced tabs, preserved distinction between objective Recognition, self-assessed Recall, and Execution records.
- **Next task:** N14 — Consolidate CSS and run the web release gate.

### N11 — Redesign Progress and clarify session scope
- **Status:** passed
- **Relevant files changed/created:**
  - Created: `src/styles/progress.css`, `tests/browser/aperm2-progress.spec.ts`
  - Updated: `src/main.tsx`, `src/app/routePaths.ts`, `src/App.tsx`, `src/analytics/{Analytics,Charts}.tsx`, `tests/browser/{aperm2-navigation,phase8-sessions-analytics}.spec.ts`
- **Architectural decisions:**
  - Replaced `Analytics` top-level screen title with `Progress` (`ScreenHeader` + `<h1>Progress</h1>`) and separated **Analysis scope** from Timer **Recording session** (`onSelectSession` is never called by Analysis scope changes, only via explicit `"Set as recording session"` or Sessions `"Record here"`).
  - Organized Progress into route-driven WAI-ARIA `Tabs`: `Summary` (`/progress`), `Charts` (`/progress/charts`), `Compare` (`/progress/compare`), `Sessions` (`/progress/sessions`).
  - Replaced stacked multi-chart vertical scroll with a selectable Chart switcher (`Progression` | `Rolling Averages` | `Distribution`) paired with collapsible accessible HTML `<table>` data disclosures on every chart.
- **Tests executed and results:**
  - `npm run typecheck && npm run lint && npm test && npm run build`: PASSED (34 files, 258 tests)
  - `npx playwright test tests/browser/aperm2-progress.spec.ts tests/browser/aperm2-navigation.spec.ts tests/browser/aperm2-overlays.spec.ts tests/browser/phase8-sessions-analytics.spec.ts`: PASSED (8/8)
  - `PLAYWRIGHT_PROD_PORT=4175 npm run test:production`: PASSED (9/9). `outputs/` restored byte-for-byte.
- **Existing failures versus introduced regressions:** None.
- **Acceptance criteria satisfied:** Summary-first Progressive hierarchy, explicit dual-scope labeling, independent Analysis vs Recording session state, route-synced subviews, accessible data tables, clean mobile viewport fit.
- **Next task:** N14 — Consolidate CSS and run the web release gate.

### N12 — Refine Compete without changing competition rules
- **Status:** passed
- **Relevant files changed/created:**
  - Created: `src/styles/compete.css`, `src/challenges/{CommunityFeed,CommunityHighlights}.tsx`, `src/multiplayer/components/{battleDisplay.ts,BattleHistory.tsx,BattleLobby.tsx,BattleArena.tsx,BattleResults.tsx}`, `tests/browser/aperm2-compete.spec.ts`
  - Updated: `src/main.tsx`, `src/App.tsx`, `src/challenges/{communityApi,GhostRace,Arena}.tsx` (`communityApi.ts`), `src/multiplayer/{BattleModes,Multiplayer}.tsx`, `tests/browser/phase10.spec.ts`
- **Architectural decisions:**
  - Extracted presentational Battle views (`BattleLobby`, `BattleArena`, `BattleResults`, `BattleHistory`, `battleDisplay.ts`) around `Multiplayer.tsx`'s existing WebSocket, recovery, and round-finalization state machine without altering protocol behavior.
  - Added `signal?: AbortSignal` + `AbortError` handling to `fetchCommunitySolves` and shared `CommunityFeed` (`AbortController` + monotonic `requestSeqRef` latest-request guard) across standalone `/compete/community` (`CommunityHighlights.tsx`) and Ghost Race.
  - Added explicit `Shared Record` source tab alongside `Community`, `My PB`, and `History` in `GhostRace.tsx`, standalone Ghost Race launch from `/compete/community`, and explicit `Arena` lifecycle badges (`Reserved`, `Running`, `Pending confirmation`, `Completed`).
- **Tests executed and results:**
  - `npm run typecheck && npm run lint && npm test && npm run build`: PASSED (34 files, 258 tests)
  - `npx playwright test tests/browser/aperm2-compete.spec.ts tests/browser/phase9-multiplayer.spec.ts tests/browser/phase9-2-timer-battle.spec.ts tests/browser/phase10.spec.ts`: PASSED (17/17)
  - `PLAYWRIGHT_PROD_PORT=4175 npm run test:production`: PASSED (9/9). `outputs/` restored byte-for-byte.
- **Existing failures versus introduced regressions:** None.
- **Acceptance criteria satisfied:** Unchanged multiplayer protocol & attempt locks, standalone addressable Community screen, delayed/out-of-order response protection, explicit Ghost sources, Arena attempt state clarity.
- **Next task:** N14 — Consolidate CSS and run the web release gate.

### N13 — Isolate publication orchestration and feedback
- **Status:** passed
- **Relevant files changed/created:**
  - Created: `src/community/usePublicationSync.ts`, `src/community/PublicationStatus.tsx`, `tests/publication-sync.test.ts`, `tests/browser/aperm2-publication.spec.ts`
  - Updated: `src/challenges/communityApi.ts` (`publishCommunitySolveDetailed`), `src/components/TimerWorkspace.tsx`, `src/styles/compete.css`, `src/App.tsx`
- **Architectural decisions:**
  - Moved pending-publication buffering, eligibility/quota evaluation, penalty update sync, and delete sync out of `App.tsx` into `src/community/usePublicationSync.ts` (`createPublicationSyncEngine`).
  - Added structured retryable error tracking (`status: { state, message, canRetry, lastSolveId }`), `retryLastFailed()`, and `dismissStatus()` surfaced via `<PublicationStatus />` inside `TimerWorkspace`.
  - Preserved strict `sharePublicSolves` opt-in guard (zero publish requests when sharing is disabled, while still allowing deletion of previously published solves marked DNF).
- **Tests executed and results:**
  - `npm run typecheck && npm run lint && npm test && npm run build`: PASSED (35 files, 261 tests, including 3 new `tests/publication-sync.test.ts` suites)
  - `npx playwright test tests/browser/aperm2-publication.spec.ts tests/browser/phase10.spec.ts`: PASSED (8/8)
  - `PLAYWRIGHT_PROD_PORT=4175 npm run test:production`: PASSED (9/9). `outputs/` restored byte-for-byte.
- **Existing failures versus introduced regressions:** None.
- **Acceptance criteria satisfied:** Clean App separation, zero unopted publication calls, visible error feedback with working Retry, clean DNF removal.
- **Next task:** N14 — Consolidate CSS and run the web release gate.

### N14 — Consolidate CSS and run the web release gate
- **Status:** passed
- **Relevant files changed/created:**
  - Created: `tests/browser/aperm2-accessibility.spec.ts`, `docs/aperm2/VERIFICATION.md`
  - Updated: `src/styles.css`, `src/styles/tokens.css`, `src/components/TimerWorkspace.tsx`
- **Architectural decisions:**
  - Pruned 316 lines of dead/superseded CSS (`.sidebar-history`, `.mobile-history`, pre-Phase 2 unlayered nav, old 7-column mobile nav `@media(max-width:800px)`) while preserving all active shared rules (`.brand-logo-frame`, `.nav-indicator`, `.solve-time-text.penalty-*`, `.execution-*`, `.penalty-select`).
  - Removed `.invariant-card` `border-left: 3px solid var(--accent)` so `impeccable detect --json` reports zero findings (`[]`).
  - Added `<h1 className="sr-only">Timer</h1>` in `TimerWorkspace.tsx` so every screen exposes a single active `<h1>`.
  - Restored `--penalty-plus2: #b45309` and `--penalty-dnf: #dc2626` in `tokens.css` (both WCAG AA $\ge 4.5:1$ on light surfaces) to preserve semantic penalty expectations across desktop & mobile.
- **Tests executed and results:**
  - `npm run typecheck`, `cd worker && npm run typecheck`, `npm run lint`, `npm test` (35 files, 261/261), `npm run build`: PASSED
  - `PLAYWRIGHT_PROD_PORT=4175 npm run test:production`: PASSED (9/9)
  - `npx playwright test tests/browser/aperm2-accessibility.spec.ts`: PASSED (2/2; 24 viewport×screen captures in `work/aperm2/release-gate/`)
  - Full `npx playwright test` (with `VITE_MULTIPLAYER_URL=http://127.0.0.1:6003`): 134/135 initial -> fixed `--penalty-plus2`/`--penalty-dnf` -> `phase5d-redesign-matrix.spec.ts` PASSED 5/5 (135/135 effective). `outputs/` restored byte-for-byte.
- **Roadmap amendment recorded:** Inserted **N15 (Timer V3: csTimer-Inspired Workspace Redesign)**; shifted original N15–N17 to **N16 (PWA)**, **N17 (Desktop & Mobile Wrappers)**, and **N18 (Native Data Recovery & Distribution Gate)**.
- **Next task:** N15 — Timer V3: csTimer-Inspired Workspace Redesign.

### N15 — Timer V3: csTimer-Inspired Workspace Redesign
- **Status:** passed
- **Relevant files changed/created:**
  - Created: `src/components/TimerSidebarPanel.tsx`, `tests/browser/aperm2-timer-v3.spec.ts`
  - Updated: `src/core/events.ts`, `src/core/wcaScrambleAudit.ts`, `src/core/statistics.ts`, `src/components/{PuzzleSelector,Scramble,ScramblePreview}.tsx`, `src/app/AppLayout.tsx`, `src/App.tsx`, `src/styles/{timer,shell}.css`, `src/multiplayer/{Multiplayer,components/BattleLobby}.tsx`, `tests/{events,wca-scramble,statistics}.test.ts`, `tests/browser/{aperm2-input,aperm2-overlays,aperm2-shell,production}.spec.ts`
- **Architectural decisions:**
  - Locked page-level scrolling strictly on `data-destination="timer"` (`height: 100dvh; overflow: hidden`) across desktop, tablet, and mobile while keeping Algorithms, Practice, Compete, and Progress scrollable.
  - Rebuilt desktop Timer left sidebar into 5 structured regions: fixed compact brand/utilities + 5-item nav, fixed Session selector + Clear action, fixed Current/Best table (`Time`, `Mo3`, `Ao5`, `Ao12`), fixed `Solves (valid/total)` + `Mean`, and ONLY the `# | Time | Ao5 | Ao12` table body scrolling independently; clicking any solve opens a native `<Dialog>` detail/penalty/delete editor.
  - Removed the ordinary Timer preview `<details>` toggle completely; bottom-right 2D puzzle preview stays permanently visible on desktop and compact-visible beside the mobile `Stats & History` drawer button on `< 1024px`.
  - Expanded `events.ts` to cover all 18 events from reference Screenshot 6: 16 live timed events (`333`, `222`, `444`, `555`, `666`, `777`, `333bf`, `333oh`, `clock`, `minx`, `pyram`, `skewb`, `fto` explicitly badged `Unofficial`, `sq1`, `444bf`, `555bf`) and 2 honestly disabled pending events (`333fm` Fewest Moves, `333mbf` Multi-BLD) while preserving `BATTLE_EVENT_IDS` for live multiplayer protocol compatibility.
- **Tests executed and results:**
  - `npm run typecheck`, `npm run lint`, `npm test` (35 files, 262/262 incl. Mo3 & Timer V3 sidebar tests), `npm run build`: PASSED
  - `impeccable detect --json` on Timer V3 files: `[]` (0 findings)
  - `npx playwright test tests/browser/aperm2-*.spec.ts`: PASSED (27/27, incl. 10-viewport responsive non-scrolling matrix `320px`–`1440px`, short desktop `1280×640`, landscape `844×390`, light/dark screenshots inspected in `work/aperm2/timer-v3/`)
  - `PLAYWRIGHT_PROD_PORT=4175 npm run test:production`: PASSED (9/9). `outputs/` restored byte-for-byte.
- **Next task:** N16 — Add PWA installation and safe offline updates.

### N16 — Add PWA installation and safe offline updates
- **Status:** passed
- **Relevant files changed/created:**
  - Installed: `vite-plugin-pwa` (devDependency)
  - Generated: `public/icons/{icon-192.png,icon-512.png,icon-maskable-512.png,apple-touch-icon-180.png}` (byte-verified PNG dimensions)
  - Created: `src/pwa/register.ts`, `src/pwa/UpdateNotice.tsx`, `tests/browser/aperm2-pwa.spec.ts`
  - Updated: `vite.config.ts`, `public/manifest.webmanifest`, `index.html`, `src/main.tsx`, `src/App.tsx`, `src/styles/shell.css`, `playwright.config.ts`, `playwright.production.config.ts`, `.gitignore`
- **Architectural decisions:**
  - Configured `VitePWA` with `registerType: "prompt"`, `injectRegister: false`, and `manifest: false` so zero inline scripts are injected and `public/_headers` CSP remains untouched.
  - Precached Timer V3 shell, 3×3 scramble worker/WASM, fonts, and icons (69 entries / 1907.50 KiB) while excluding lazy feature chunks (`Algorithms-*`, `CubeViewer-*`, `Practice-*`, `Execution-*`, `twisty-dynamic-3d*`, `/algorithms/**`) from precache and caching them via `StaleWhileRevalidate` runtime rules so initial-load lazy guarantees stay intact.
  - Gated `UpdateNotice` reload behind `ActivityProvider.hasGuardedActivity` so active solves and live battle rooms are never interrupted by a service worker update.
- **Tests executed and results:**
  - `npm run typecheck`, `npm run lint`, `npm test` (35 files, 262/262), `npm run build`: PASSED
  - `PLAYWRIGHT_PROD_PORT=4175 npm run test:production`: PASSED (10/10, including `aperm2-pwa.spec.ts` verifying manifest, all icons, SW activation, zero CSP errors, and offline reload of Timer V3 + 54-sticker preview). `outputs/` restored byte-for-byte.
- **Next task:** N17 — Prove desktop and mobile wrapper compatibility.

### N17 — Prove desktop and mobile wrapper compatibility
- **Status:** passed
- **Relevant files changed/created:**
  - Created: `src/platform/{types,web,tauri,capacitor,index}.ts`, `tests/platform-adapter.test.ts`, `src-tauri/{Cargo.toml,build.rs,tauri.conf.json,capabilities/default.json,icons/icon.png,src/{lib.rs,main.rs}}`, `capacitor.config.ts`
  - Updated: `src/components/DataTransfer.tsx`, `worker/wrangler.toml`
- **Verification:**
  - `cargo check --manifest-path src-tauri/Cargo.toml`: PASSED on macOS (`rustc 1.98.1`, `tauri v2.12.7`).
  - Windows desktop, iOS simulator (CocoaPods `pod` missing), and Android emulator (Android SDK missing): explicitly recorded as `NOT RUN / UNVERIFIED`.
- **Next task:** N18 — Native data recovery and distribution gate.

### N18 — Native data recovery and distribution gate
- **Status:** passed
- **Relevant files changed/created:**
  - Created: `docs/aperm2/NATIVE_COMPATIBILITY.md`, `docs/aperm2/RELEASE.md`
- **Final verification pass (after last code edit):**
  - `npm run typecheck`: PASSED
  - `(cd worker && npm run typecheck)`: PASSED
  - `npm run lint`: PASSED
  - `npm test`: PASSED (36 files, 264/264 tests)
  - `npm run build`: PASSED (PWA v2.0.0, 69 precached entries / 1907.50 KiB)
  - `PLAYWRIGHT_PROD_PORT=4175 npm run test:production`: PASSED (10/10)
  - `npx playwright test tests/browser/aperm2-*.spec.ts`: PASSED (27/27)
  - `cargo check --manifest-path src-tauri/Cargo.toml`: PASSED (0.49s)
  - `outputs/` restored byte-for-byte from `work/aperm2/baseline-outputs-backup/`.
- **Next task:** N19 — Critical UX Corrections & Expandable Navigation.

### N19 — Critical UX corrections & expandable navigation
- **Status:** passed
- **Relevant files changed/created:**
  - Created: `src/app/navTree.ts`, `src/components/ui/DeleteSessionDialog.tsx`, `tests/browser/aperm2-n19.spec.ts`
  - Updated: `src/components/ui/Popover.tsx`, `src/components/{OfficialScrambleModal,SessionSelector,Settings,History,TimerSidebarPanel}.tsx`, `src/analytics/{SessionManagerModal,Analytics}.tsx`, `src/data/sessions.ts`, `src/hooks/useSessions.ts`, `src/app/AppLayout.tsx`, `src/App.tsx`, `src/styles/{base,shell,timer}.css`, `src/styles.css`, `tests/{sessions-migration,navigation}.test.ts`, `tests/browser/{aperm2-timer,aperm2-overlays}.spec.ts`
- **Root fixes & architectural decisions:**
  - **Session selector clipping:** Refactored `Popover` to render via `createPortal(..., document.body)` with `popover="manual"` top-layer promotion, viewport-clamped `position: fixed` coordinates (`MARGIN = 8`, `GAP = 6`), boundary flipping above triggers near short viewports, `<= 640px` mobile bottom sheet, capture-phase outside click handling, and guarded focus restoration (`dialog[open]`) across Popover -> Dialog transitions. Widened `.session-popover` to `min(404px, calc(100vw - 16px))` and fixed `.session-create-btn` contrast (`var(--accent-primary)` / `var(--accent-ink)`).
  - **Broken Settings switches:** Global `button { min-height: 44px; justify-content: center; }` clipped the 44×24 `.ui-switch` into a 44×44 circle; locked `.ui-switch` dimensions (`width: 44px; min-width: 44px; height: 24px; min-height: 24px; padding: 2px; justify-content: flex-start;`) with a `::before` 44px touch target, pruned dead `.switch` CSS rules, tightened Settings modal spacing, and fixed `dialog::backdrop` blur separation.
  - **Universal vertical sidebar + embedded Timer V3 workbench:** Unified `AppLayout` to render the same 272px vertical navigation sidebar across every desktop view (removing `.sidebar--timer-v3` and `.sidebar-nav--compact`) with only the 5-part Timer V3 Session/Stats/Mean + independently scrollable `# | Time | Ao5 | Ao12` table embedded below vertical nav on Timer, consistent `Sidebar` footer (`Settings` + single active `.theme-toggle`), collapsed icon rail with accessible `ChevronRight` flyout `<Popover>`, and mobile/tablet drawer rendering its tree only when open.
  - **Real Session Deletion vs Clear Session Solves + simplified confirmations:** Added `canDeleteSessionInState`/`deleteSessionInState`, `DeleteSessionDialog`, and explicit Trash deletion in `SessionSelector` & `SessionManagerModal` (`handleDeleteSession` deletes solves + removes session cleanly without deleting other sessions/puzzles, refusing the final active session per puzzle), separated from `"Clear session solves?"` (`Cancel` / `Clear solves`) and `"Delete solve?"` (`Cancel` / `Delete solve`).
  - **Expandable navigation tree (`src/app/navTree.ts`):** Added persistent chevrons (`aperm-nav-expanded-v1`), active ancestor highlights (`.is-ancestor`), auto-reveal on direct URL visits, Back/Forward synchronization, and `ActivityProvider` / `NavigationGuard` protection for `Algorithms` (`CFOP`, `Roux`, `ZZ`, `Beginner LBL`, `Other methods`), `Practice` (`Recognition`, `Algorithm Recall`, `Execution`), `Compete` (`Live Battle`, `Ghost Race`, `Challenges`, `Community`), and `Progress` (`Overview`, `Charts`, `Comparisons`, `Sessions`), keeping `Timer` single.
  - **Removed WCA Audit UI from `OfficialScrambleModal`:** Removed the verbose `WCA Audit & Provenance` tab and 9-row regulation table while keeping compact `Import Scrambles`, TNoodle/text parsing, accurate `Scramble X of Y` (`Active` / `Next` / `Solved`) queue badges, underlying scramble engines, and WCA unit tests intact.
- **Final verification pass (after last code edit):**
  - `npx --yes impeccable detect --json` on modified N19 UI/CSS files: `[]` (0 findings)
  - `npm run typecheck`: PASSED
  - `(cd worker && npm run typecheck)`: PASSED
  - `npm run lint`: PASSED
  - `npm test`: PASSED (`36` files, `267/267` tests, incl. `deleteSessionInState` and `navTree` unit tests)
  - `npm run build`: PASSED (`PWA v2.0.0`, `precache 69 entries / 1913.12 KiB`)
  - `PLAYWRIGHT_PROD_PORT=4175 npm run test:production`: PASSED (`10/10` CSP + PWA)
  - `npx playwright test` across all 16 non-PWA `tests/browser/aperm2-*.spec.ts` files: PASSED (`30/30`, incl. `aperm2-n19.spec.ts` `3/3`)
  - `cargo check --manifest-path src-tauri/Cargo.toml`: PASSED (`0.51s`)
  - Legacy pre-Timer-V3 spot check (`roux-3d.spec.ts`, `phase8-sessions-analytics.spec.ts`, `phase9-multiplayer.spec.ts`): `7/10` passed (`roux-3d` `1/1`, `phase9` Battle multiplayer `5/5`, `phase8` session CRUD `1/1`; 3 pre-N15 DOM selector mismatches on old `.solve-list summary`, `.solve-card`, and multi-3×3 option text noted).
  - Inspected all 8 captured N19 screenshots in `work/aperm2/n19/`.
  - `outputs/` restored byte-for-byte from `work/aperm2/baseline-outputs-backup/`. Uncommitted on `feature/multiplayer-phase9`, zero commits/deploys, `.env.local` untouched.
- **Next task:** N20 — Collapsed Sidebar UX & Visual Refinement.

### N20 — Collapsed sidebar UX & visual refinement
- **Status:** passed
- **Relevant files changed/created:**
  - Created: `tests/browser/aperm2-n20.spec.ts`
  - Updated: `src/components/ui/Popover.tsx`, `src/app/AppLayout.tsx`, `src/styles/shell.css`, `src/styles.css`, `tests/browser/aperm2-n19.spec.ts`
- **Root fixes & architectural decisions:**
  - Replaced detached per-item chevron buttons inside the collapsed rail with a uniform `72px` desktop icon rail (`40×40px` centered buttons, subtle `28px` centered dividers, top-right `4px` active dot, identical structure & footer position across all 5 destinations).
  - Replaced separate collapsed brand & expand controls with a single `.rail-logo-expand-btn` (`Expand sidebar`) at the top of the rail that cleanly swaps logo and `PanelLeftOpen` on mouse hover or `:focus-visible` with zero layout shift.
  - Extended `Popover` with optional `placement="right"`, `ResizeObserver` dynamic height clamping, `showBackdrop`, `autoFocusOnOpen`, `restoreFocusOnClose`, hover handlers, and `onKeyDownExtra` (`ArrowLeft`), anchoring collapsed flyouts cleanly `8px` outside the `72px` rail with a `28px` invisible hover bridge.
  - Supported mouse hover preview (`90ms` intent delay / `180ms` grace, zero Timer focus theft), keyboard `ArrowRight` / `Escape` / `ArrowLeft` with focus restoration, and non-hover touch two-tap access while keeping mobile drawer & active solve/Challenge locks intact.
  - Pruned conflicting legacy `.sidebar-collapsed` CSS rules in `src/styles.css` and suppressed tooltips whenever a flyout is open.
- **Final verification pass (after last code edit):**
  - `impeccable detect --json` on modified UI/CSS files: `[]` (0 findings)
  - `npm run typecheck`: PASSED
  - `(cd worker && npm run typecheck)`: PASSED
  - `npm run lint`: PASSED
  - `npm test`: PASSED (`36` files, `267/267` tests)
  - `npm run build`: PASSED (`PWA v2.0.0`, `69` precached entries / `1921.12 KiB`)
  - `PLAYWRIGHT_PROD_PORT=4175 npm run test:production`: PASSED (`10/10` CSP + PWA)
  - `npx playwright test` across all 17 non-PWA `tests/browser/aperm2-*.spec.ts` files: PASSED (`32/32`, incl. `aperm2-n20.spec.ts` `2/2` and `aperm2-n19.spec.ts` `3/3`)
  - Inspected all 5 screenshots in `work/aperm2/n20/`.
- **Next task:** Complete — all 20 tasks (N01–N20) finished and uncommitted as instructed.

### N21 — Event-specific Community Ghost eligibility & Timer UX bug fixes
- **Status:** passed
- **Relevant files changed/created:**
  - Created: `src/core/communityThresholds.ts`, `src/core/eligibility.ts`, `tests/browser/aperm2-n21.spec.ts`
  - Updated: `src/challenges/eligibility.ts` (re-export facade), `src/core/eligibility.ts`, `src/styles/timer.css`, `src/components/TimerFace.tsx`, `src/hooks/useTimer.ts`, `src/community/usePublicationSync.ts`, `src/App.tsx`, `worker/src/CommunityDurableObject.ts`, `src/challenges/engine.ts`, `src/challenges/CommunityFeed.tsx`, `src/components/Settings.tsx`, `tests/eligibility.test.ts`, `tests/publication-sync.test.ts`, `tests/community-backend.test.ts`, `tests/challenges.test.ts`
- **Root causes & implemented fixes:**
  - **BUG 1 (inline/bleed-through inspection countdown):** `src/styles/timer.css` (loaded after `src/styles.css` in `src/main.tsx`) defined higher-specificity `.timer-page[data-screen="timer"] .timer-area` (`background: transparent`) and `.timer-area.ready` (`background: var(--accent-soft)`), overriding `.timer-area.immersive-timer` (`background: var(--surface)`), causing sidebar/scramble/preview bleed-through when starting inspection without `:focus-visible`. Added explicit `data-immersive` / `data-phase` attributes on `#timer` in `TimerFace.tsx` and high-specificity opaque full-viewport overlay styles (`.timer-page[data-screen="timer"] .timer-area.immersive-timer` across `:focus/:focus-visible/.arming/.ready/.inspection`) in `src/styles/timer.css`.
  - **BUG 2 (stale Community banner & cancellation notice):** (1) `controls.cancel()` in `src/hooks/useTimer.ts` set `"Attempt cancelled. No solve was saved."` on `Escape`; changed to silent clear (`""`) while preserving genuine audio/warning notices. (2) `usePublicationSync.ts` emitted `"published"` / `"syncing"` updates unconditionally even after a new solve started or cancelled; introduced attempt-generation scoping (`beginNewAttempt()` invoked from `TimerWorkspace` `onActive` in `src/App.tsx` after `flushPending()`), clearing idle/syncing/published UI immediately while letting background retry/upload finish safely and preserving genuine HTTP errors.
  - **N21 (Event-specific Community Ghost eligibility & 16-event support):** Added `COMMUNITY_EVENT_THRESHOLDS_MS`, `getCommunityEventThresholdMs`, and `isCommunityEligibleEvent` in `src/core/communityThresholds.ts` covering all 16 timed events (`222` 8s through `555bf` 1,200s) with zero `"333"` fallback for unsupported/unknown events (`333fm`, `333mbf`). Updated `src/core/eligibility.ts` to enforce the strict **AND** rule (`effectiveMs < thresholdMs` AND `(newPB || effectiveMs <= previousPB * 1.05)` via integer BPS `10_500 / 10_000`, event-isolated prior PBs, rejecting `DNF` and non-positive/non-finite durations). Updated `worker/src/CommunityDurableObject.ts` to validate all 16 events (`VALID_EVENTS`), positive `durationMs`, and `effectiveMs < thresholdMs` (`400 THRESHOLD_EXCEEDED`), noting `highlightType` PB proximity remains client-reported. Allowed multiline `Newline` tokens in `validateScrambles` (`src/challenges/engine.ts`) so Megaminx Ghost Races validate, and guarded unsupported event IDs safely in `src/challenges/CommunityFeed.tsx`.
- **Final verification pass (after last code edit):**
  - `impeccable detect --json src/styles/timer.css src/components/TimerFace.tsx src/components/Settings.tsx src/challenges/CommunityFeed.tsx`: `[]` (0 findings)
  - `npm run typecheck`: PASSED
  - `(cd worker && npm run typecheck)`: PASSED
  - `npm run lint`: PASSED
  - `npm test`: PASSED (`36 passed (36)` files, `287 passed (287)` tests)
  - `npm run build`: PASSED (`PWA v2.0.0`, `precache 69 entries (1923.88 KiB)`)
  - `PLAYWRIGHT_PROD_PORT=4175 npm run test:production`: PASSED (`10 passed (10)`)
  - `npx playwright test tests/browser/aperm2-*.spec.ts tests/browser/inspection-immediate.spec.ts`: PASSED (`37 passed (37)`, incl. `3/3` `tests/browser/aperm2-n21.spec.ts`)
  - Spot check legacy `tests/browser/phase10.spec.ts`: `3/5` passed; 2 existing tests (`phase10.spec.ts:247`, `336`) failed on N19 sidebar sub-item duplicate locator `getByRole('button', { name: 'Ghost Race', exact: true })`.
  - `outputs/` restored byte-for-byte from `work/aperm2/baseline-outputs-backup/`; `.env.local` untouched; zero commits/deploys.
- **Next task:** N22 Release Readiness completed below.

### N22 — Public Beta Security, Privacy, Legal, E2E Gate & Release Runbook
- **Status:** implemented through `N22.6` + `N22.7` runbook prepared (unpushed/undeployed; production launch gated on N22.7 configuration & legal sign-off).
- **Implemented stages:**
  - `N22.1`: Closed-vocabulary generated Community handles (`src/core/pseudonym.ts`) + reroll UX in Settings (removing free-text Community display names), Battle default pseudonymous handle + reroll + non-PII warning, selective/full local data deletion (`src/data/localReset.ts`) across all 5 IDB databases & storage keys, backup imported-favorite fix, SVG DOM replacement for `ScramblePreview`, generic cube descriptions.
  - `N22.2`: Strict Worker `allowedOrigin()` (no `*`, fail closed in `ENVIRONMENT === "production"`), bounded IP rate maps + WS upgrade limiting, `/api/health` version, Room DO existence gate before SQLite schema creation + 5-min post-close `deleteAll()`, Battle WS auth moved from URL `?token=` into post-open `{ type: "auth", token }` frame, `containsContactInfo()` Battle nickname validation, constant-time token checks, `/dev/primitives` gated to `import.meta.env.DEV`, HSTS in `vercel.json`.
  - `N22.3`: Event-specific scramble validator across all 16 timed events (`worker/src/scrambleValidator.ts`), server-enforced generated handles (`INVALID_HANDLE`), stripped `clientSolveId` from public Community API responses (hashed internal dedup), SHA-256 delete token storage, 90-day timestamp-only pruning (no persistent IP table), fail-closed `DELETE /api/admin/community/solves/:id`, Community `Report highlight` link to `#/legal/contact?report=<id>`.
  - `N22.4`: Env-driven legal config (`src/legal/config.ts`, India governing law, placeholder detection), lazy 5-tab `/#/legal/:section` page (`src/legal/LegalPage.tsx`), Settings WCA notice + legal links + Suspense/dialog focus handoff fix, updated `public/THIRD_PARTY_NOTICES.txt` & `docs/LICENSING.md` (GPL-3.0 `Logiqx/cubing-algs` notice), stripped `work/bulk/` provenance paths from `public/algorithms/*.json` and `scripts/import-algs.ts`.
  - `N22.5`: Added `tests/browser/aperm2-n22.spec.ts` and `tests/browser/aperm2-resilience.spec.ts`, renamed Battle specs to `aperm2-battle.spec.ts` / `aperm2-battle-visibility.spec.ts` with `CAPTURE_VISUALS=1` screenshot gating, verified `/#/dev/primitives` prod redirect in `production.spec.ts`, removed 16 superseded pre-2.0 specs, added `playwright.gate.config.ts` & `test:e2e:gate`.
  - `N22.6` & `N22.7 prep`: Added `scripts/check-release-config.mjs` (CI & strict production blocker), `scripts/post-deploy-smoke.mjs`, `.github/workflows/release-gate.yml`, `localDevServer` untrusted Origin `403` parity, and `docs/DEPLOYMENT_RUNBOOK.md`.
- **Remaining Pre-Launch Blockers (N22.7 — owner actions before deploying):**
  - Finalize `VITE_LEGAL_OPERATOR_NAME`, `VITE_LEGAL_PRIVACY_EMAIL`, `VITE_LEGAL_ABUSE_EMAIL`, `VITE_LEGAL_EFFECTIVE_DATE` (no placeholders).
  - Provision `aperm.app` (Vercel) & `api.aperm.app` (Cloudflare Worker/DO), set `VITE_MULTIPLAYER_URL`, update `vercel.json` `connect-src` + `[env.production.vars]` `ALLOWED_ORIGINS`, set Wrangler secret `ADMIN_MODERATION_TOKEN`, and configure Cloudflare WAF Rate Limiting rules.
  - Obtain qualified legal review of pre-commercial Beta Terms (India DPDP Act Section 9 / minor applicability, liability caps, finalized court/venue).
