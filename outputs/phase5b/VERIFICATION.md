# Phase 5B — Per-algorithm Execution

2026-11-07. Built on `6494d39`; no new datasets, dependencies, backend, deployment or mobile overhaul.

Execution is a third Practice mode. Compact family/case/variant controls and case-detail Practice Execution retain the exact selected variant. Accurate cube-net setup, optional notation, one requested lazy viewer, a prominent physical timer, variant statistics and recent history reuse the established design. Navigation and conflicting changes lock during arming/running. Recognition/Recall sessions remain mounted and paused; unsaved Execution drafts remain mounted across mode navigation.

**Coverage:** all 78 reference primaries + 612 accepted imported records = **690 verified setup/variant records**. Existing full PLL/OLL remain unchanged; imported F2L is 36 FR cases, CMLL 23 cases and COLL 42 cases. Setups are the validated reference state, not blindly assumed inverse sequences. Runtime preparation checks fixed centers, stage prerequisites, actual result and matching original or imported case signature. No unresolved/rejected imported variant is exposed. This verifies the prescribed prepared state, not every arbitrary physical position or a second simulator.

Timing reuses the existing pure state machine and input hook with a scoped keyboard owner, monotonic timestamps, RAF display, existing hold preference and inspection forced off only for Execution. The main Timer stays disabled on Practice. Pointer selectors/buttons return focus to timing; keyboard-native control focus remains available. Escape, blur, hidden document, pointer cancellation, departure and refresh do not record an unfinished attempt. Completion is manually signalled; no physical moves are detected.

Separate version-1 IndexedDB `cubelab-execution` stores acknowledged attempts transactionally. Records include stable attempt/case/variant IDs, raw milliseconds, timestamp, manual penalty, setup hash, notation-content variant key and original setup/notation/source snapshots. Variant keys include case + variant ID + SHA-256 of normalized whitespace notation. Changed notation cannot inherit old numbers under the same ID. Removed/changed variants retain read-only saved-history snapshots. Existing solve/practice databases, preferences, favorites and datasets are untouched. No migration is required.

The original statistics engine supplies PB and trimmed Ao5/Ao12 with DNF semantics. Mean valid explicitly excludes DNFs; total counts all attempts. Manual penalties never mutate measured time; failed edits keep the correction controls. Individual deletion is confirmed. Failed saves retain one retryable draft without incrementing statistics; keep the page open until acknowledged. Reload can lose an unacknowledged draft. Concurrent tabs do not live-sync their views; refresh to reload acknowledged history. Records accept finite durations up to 24 hours.

## Executed checks

- Focused data: three new tests, looping through all 690 setups, changed-content identity, two independent 12-attempt variant averages, raw penalties/DNFs, duplicate/invalid writes, persistence and deletion.
- Focused browser: six scenarios covering keyboard/touch, precise case-detail/imported launch, independent histories, corrections/deletion, refresh, failed-save retry, one optional viewer and a missing source case's retained snapshot.
- Full unit: **184 passed**.
- Browser: all 69 unique scenarios verified across the full run and affected retests. The full run found one paused-library-player regression (68 passed); cleanup was narrowed and the original test plus all six Execution tests then passed (7/7). A screenshot helper was corrected to expect the second retained attempt across theme reloads. A resume-time retry encountered a stopped dev server; it was restarted on 6001 before the passing run.
- Production/CSP: **8 passed**, including lazy Execution loading, isolated saving and the existing CSP.
- TypeScript, lint and production build passed. Existing SDK chunk-size / JSON attribute warnings retained. Audit: zero critical/high and seven existing moderate dev-tool advisories, unchanged lockfile; existing review deadline 2026-12-05 / before public release.

**261 distinct automated scenarios verified** (184 unit + 69 browser + 8 production), ten new. Targeted reruns are not counted as additional tests.

Actual Chrome captures: [light desktop](desktop.png) · [dark phone](mobile.png). Phone is 390px Chromium emulation (including real emulated touch input), not physical hardware. Captured durations are automated timer interactions, not human execution benchmarks. No horizontal overflow was found. No broad screenshot matrix was created.

Execution route: **17.96kB / 6.38kB gzip, lazy**. Main: 262.29 / 81.67 (previous 261.77 / 81.49); CSS: 58.64 / 11.71 (previous 57.16 / 11.47). Execution mounts a viewer only on request while visible; entering Practice releases the library player, while returning directly from Algorithms to Timer retains the established paused library player; Timer startup does not load Execution or the 3D player. No phone frame-time benchmark is claimed.

[Change review](REVIEW.md). Physical phones, Safari, assistive-technology hardware and real tab-hide signalling remain unverified; interrupted handling uses the established browser signals. No preferred-variant persistence, note editor, smart cube, new algorithms or mobile correction phase was added. The existing design sidecar drift remains outside this task.

All phase changes are committed. The user's pre-existing `vite.config.ts` edit (6002/tunnel host) is preserved and remains the only expected uncommitted file; use `npm run dev -- --port 6001`. Port 6001 was used for browser verification. Historical screenshots regenerated by old suites are restored before handover.

Checkpoints: `69f6d67` data/setup foundation; `297f888` Execution workspace and integration. The handover commit is reported alongside the final working-tree status.
