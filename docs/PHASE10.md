# Phase 10 — Challenges and Ghost Race

## Delivered architecture

- `src/challenges/engine.ts`: version-1 fixed definitions, participant entries, reserved/pending/confirmed attempts, shared ghost metadata, eligibility, comparison and scoring. Reuses existing effective penalties and trimmed-average utilities.
- `generation.ts`: cubing.js event scrambles for created challenges; UTC daily version-1 deterministic legal random-move sequences for the six cube events (222–777). Daily sequences are explicitly not official WCA random-state scrambles. Other events remain available for ordinary challenges and recorded ghosts.
- `repository.ts` / `useChallenges.ts`: separate `aperm-challenges` IndexedDB v1, transactional revision checks, pre-timing reservations, stopped-result recovery journal, refresh-to-DNF for unfinished reservations. Confirmed attempts cannot be resubmitted. No normal solve/session/practice/Battle databases are migrated or modified.
- `Arena.tsx`: reuses Gemini Hydrogen’s current `RaceTimer` and its single-attempt / non-cancelling / inspection-DNF protections. Penalty confirmation automatically reveals/reserves the next fixed scramble. Only explicit creation/rematch starts a new ghost entry.
- `sharing.ts`: bounded version-1 portable URL/JSON parsing, legal puzzle-notation checks, penalty/effective-result consistency, daily definition verification. No network submission, implicit history upload or hosted account requirement.
- `BattleModes.tsx`: Live Battle and Ghost Race entry choices; room occupancy prevents switching into Ghost mid-room. Live round/protocol logic is retained. Deep-linked Ghost mode does not mount/connect a Live Battle client.
- `App.tsx` / `Shell.tsx`: lazy Challenges destination and validated-routing hint for portable fragments. Imported data is not accepted until explicitly imported.

Single Sprint uses the best valid result from five attempts. Ao5 Duel and Daily trim best/worst once, including correct multiple-DNF behavior. PB Hunt is one explicit attempt against an actual saved PB. Ghost selection supports PB, previous solves filtered by event/session, and portable friend records; its original scramble is retained exactly. Ghosts provide only a total-time target, never invented moves, inspection, or splits. Future protocol versions can carry genuine telemetry; v1 contains none.

## Privacy and sharing

All attempts remain separate from solo solves and Live Battle history. Completed challenge links carry one fixed definition plus the sender’s results. A second participant imports it, completes the same scrambles and returns their result link; the original participant explicitly imports that reply for comparison. Results do not automatically sync. Individual ghost links contain only the selected recorded target. Copies are opt-in, portable and non-revocable. Browser-measured results are casual and unverified, not official competition or anti-cheat proof.

No hosted challenge database, revocable hosted shares, public feed, leaderboard or account infrastructure was deployed. Cloudflare Live Battle remains unchanged. Daily support outside cube events is not implemented. Local operation needs the app/puzzle assets available; this phase does not add an offline service worker.

## Manual test

Run `npm run dev -- --port 6001`, then open `http://localhost:6001`. Local Challenges and Ghost Race do not require the multiplayer worker. Live Battle retains its existing backend configuration.

1. Open Challenges, choose Single Sprint/Ao5/Daily or an actual-PB Hunt, then create/open the entry.
2. Start consumes the attempt. Hold Space/touch to arm, release to run, press/tap to stop, then OK/+2/DNF. Next scramble advances without a countdown.
3. Refresh a reserved entry and reopen its history: an immutable inspection-side DNF is retained and can be confirmed to continue. Refresh a stopped entry: its raw result is recovered.
4. Complete and copy a result link. Open on another browser/device, import, complete and return its link. Import the reply on the first client to compare.
5. In Battle, choose Ghost Race. Select a recorded target or import a ghost, create the race and verify the original scramble. Complete it and explicitly rematch.

## Verification

Results are recorded in `work/phase10-*.log`; screenshot captures stay under ignored `work/phase10/`, not Git. Frontend and worker typechecks, lint and build pass. All 234 unit tests pass; the first restricted run could not bind the existing WebSocket test server, so it was rerun with local-server permission. Portable sharing was exercised using two independent browser contexts. Full browser and production outcomes are recorded at handover. Existing changed output images and `src/vite-env.d.ts` are preserved. No automatic Git commit is made.

## Review and boundaries

Only relevant Gemini Hydrogen integration points were inspected: app shell/routing, RaceTimer/Multiplayer, scoring, event scrambles and persistence, plus their regression tests. The existing `useTimer` implementation and Live Battle round protocol were not changed. The new seventh destination initially wrapped the six-column mobile navigation and displaced Recall assessment controls; a seven-column row restores the original height with 44px minimum targets. Its regression and the unchanged short-phone Recall assertions pass.

The Challenges chunk is about 21.92 kB (7.73 kB gzip), loaded separately from the Timer entry. BattleModes is about 39.92 kB (11.26 kB gzip), retaining the existing Live Battle implementation. The main entry is 296.46 kB (91.75 kB gzip). Existing mixed-import and large cubing.js chunk warnings remain visible; no dependencies were added. Browser testing uses desktop Chrome and mobile emulation, not physical phones or Safari.

Screenshots: `work/phase10/challenges-desktop.png`, `challenges-mobile.png`, `ghost-desktop.png`, `ghost-mobile.png`. Ghost screenshots deliberately use a labeled test target; no public opponent or PB is fabricated.

## Final executed results

- Frontend typecheck, worker typecheck, ESLint and production build: passed.
- Full Vitest: 234 tests in 28 files passed (including five new Challenges unit tests). The final legacy-session eligibility adjustment was additionally covered by the five focused Challenges tests.
- Full Chrome browser regression: 109/109 passed in 7.2 minutes. Includes five new Phase 10 browser tests; portable results completed the full A → B → A round trip using independent contexts.
- Final production Chrome/CSP suite: 9/9 passed, including the new daily reservation/refresh recovery test.
- Mobile navigation regression and unchanged longest-Recall assertions: passed at 360/390px in light/dark. Representative Challenges/Ghost screenshots inspected at 1280px and 390px; no mobile horizontal overflow.
- `git diff --check`: passed.

No automatic commit was created. HEAD remains `59180b9` on the existing `feature/multiplayer-phase9` branch. All 362 pre-existing modified tracked output images were restored byte-for-byte from backups after browser testing, along with the original untracked Phase 9 round-result image. Existing `src/vite-env.d.ts` was preserved. New screenshots are ignored under `work/phase10/`. Source changes remain uncommitted for review.
