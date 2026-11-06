# CubeLab Phase 5A — Recognition and Algorithm Recall

Verified 2026-11-06 against Phase 4D `264c6c0`, in `/Users/ayaanahmed/Desktop/RubixApp`. Development remains **http://localhost:6001/** with strict port configuration. No Phase 5B, deployment, backend, accounts, new reference algorithms or dependencies.

## Implementation

- Added one lazy **Practice** destination between Algorithms and Settings. Compact Setup defaults to Recognition → Full PLL → 10 questions, as confirmed by the user. Mode, six collections, all/favorites/custom/group selection, eligible count and 10/20/endless length are functional.
- **Recognition:** neutral, exact-state cube diagram; distinct 2–4 choices from the same collection; one committed answer; explicit correct/incorrect feedback, selected/correct identity, optional verified solution/playback and deliberate Next. No case identity in the SVG accessible label or hidden solution markup before an answer.
- **Recall:** case name shown immediately; reference notation absent until Reveal; then necessary AUF, unchanged verified sequence and Got it/Missed it. Assessment is self-reported memory, never objective physical execution. Optional holding/source/playback follows the primary comparison. On short phones the already-seen diagram moves inside that existing disclosure after Reveal.
- **Sessions:** balanced shuffled cycles, no adjacent repeat when alternatives exist, accurate separate summaries, missed-case review and saved current-session recovery. Navigation pauses timing without discarding the question. Saved feedback/reveal survives refresh; an unanswered restored question does not receive an uninterrupted response time.
- **Sidebar:** collapse is integrated beside branding rather than floating in the workspace. Existing persisted width/reversal/reduced-motion behavior remains. Expanded desktop Recent Solves stays visible and functional on Timer, Algorithms and Practice. One existing History component remains shell-owned; mobile accesses it below Timer.
- **Library integration:** contextual Full OLL/PLL and two-look stage Practice actions preselect the corresponding collection. An active session is retained rather than silently replaced. Method-first navigation, Belt/other overview safeguards, favorites and all original timer features remain.

Modules are deliberately small: `collections.ts`, `presentation.ts`, `session.ts`, `repository.ts`, `usePractice.ts`, and Setup/Question/Summary/Practice UI. No global state package or generic training workflow engine was introduced. Stable existing case/variant IDs are reused.

## Supported domain and algorithms

| Collection | Non-skip roles | Four-AUF presentations |
| --- | ---: | ---: |
| Full PLL | 21 | 84 |
| Full OLL | 57 | 228 |
| 2-Look OLL · Orient edges | 3 | 12 |
| 2-Look OLL · Orient corners | 7 | 28 |
| 2-Look PLL · Permute corners | 2 | 8 |
| 2-Look PLL · Permute edges | 4 | 16 |
| Total roles / presentations | 94 | **376** |

These are **78 unique existing reference records**, with 16 reused two-look roles—not 94 unique algorithms. No primary sequence, reference setup, algorithm dataset, independent fixture, favorite ID, normal solve schema or color convention changed. Sources/licensing remain as documented in [algorithm content](../../docs/ALGORITHM_CONTENT.md), [OLL](../../docs/OLL_CONTENT.md) and [two-look](../../docs/TWO_LOOK_CONTENT.md). cubing.js remains unmodified with existing MPL/third-party notices; no proprietary images or datasets were imported.

## Mathematical verification

Every one of the **376 generated presentations** applies an actual `U`, `U2`, `U'` or identity transformation to an existing validated KPattern. Diagrams are projected from the transformed piece/orientation arrays using the existing exact sticker geometry. The viewer setup is independently checked against the actual transformed state. Reveal explicitly supplies the inverse holding AUF before the unchanged primary notation; this is not a new alternative algorithm or camera-rotation claim.

Full OLL is classified against the independent numbered orientation fixtures. Full PLL uses a canonical joint piece-permutation key over U-position/cyclic color offsets, backed by the pre-existing independently checked named PLL fixtures. All **288 legal oriented last-layer permutations** classify into named PLL/skip classes. Stage recognizers reuse independent edge-orientation, corner-orientation, corner-permutation and edge-permutation fixtures. Tests assert prerequisites and partial goals rather than requiring every stage to solve the cube.

An additional **48 stage/AUF variations** alter irrelevant permutations while retaining stage identity (EO/CO piece relabeling; CP edge cycles). Negative checks reject unknown/mismatched collection-case pairs, invalid AUF, deliberately wrong reference notation, corrupt choices/scores and invalid persisted session records. All six classifiers recognize solved skips, which are excluded from advertised practice roles.

This is exhaustive for the implemented **reference-state × four U-AUF presentation domain**. It is not exhaustive generation of every legal cube state, camera angle, mirrored state or execution variant. Existing stronger OLL/two-look procedure/permutation suites are preserved and rerun, not replaced. [Independent math/data review](MATH_AND_DATA_REVIEW.md) explains the boundaries.

## Timing, answers and persistence

Question preparation is asynchronous. Response timing starts from `performance.now()` at the ready animation frame, once the prepared diagram can be displayed and controls enabled. Loading is excluded; no decorative question transition is added. Only the first committed answer is accepted. Navigation away, Settings/History modal interaction, visibility/blur/pagehide signals and restored unanswered questions invalidate uninterrupted timing; accuracy can still be recorded. Invalid response time is stored as null and excluded from speed summaries.

Question timestamps record wall-clock creation; response duration uses the monotonic clock. Recognition attempts store stable attempt/session/collection/case/variant IDs, answer, correct identity, objective correctness, AUF, timestamp, interruption flag and valid duration/null. Recall attempts instead store revealed=true and Got it/Missed it, with no objective-correctness or response-time field. No mastery metric mixes the modes.

Separate version-1 IndexedDB **`cubelab-practice`** has session rows and a latest-session pointer. A session snapshot includes configuration, remaining shuffled bag, current question/reveal and completed attempts. Writes and latest-pointer updates are transactional. Revision checks reject stale overwrites; stable question/attempt IDs prevent duplicates. Earlier session rows remain stored; the compact interface resumes/shows only the latest rather than adding a Progress/history dashboard.

The UI acknowledges only completed transactions. Failed writes keep an unacknowledged draft and Retry; closing before retry can lose that unsaved draft, not acknowledged results. A review found Start → failed save → Retry could leave Setup visible after success; the shared retry transition now opens the acknowledged active question, with an exact regression. Ending an unanswered question records an abandoned question and leaves it unscored. No ordinary solves/statistics/favorites are rewritten.

Examples from executed browser tests: a 10-question Recognition session with one deliberately wrong answer yielded **9/10 and 90%**, then missed-case review restricted the next session to that missed ID. Recall Got it stored a self-assessment with no objective correctness/duration fields; a separate Missed it capture shows **0/1 self-reported recall**. These are automated practice interactions, not physical-cube performance claims.

## Executed checks

| Check | Final result |
| --- | --- |
| TypeScript / ESLint | Passed |
| Unit | **175 passed** (14 new) |
| Complete Chrome browser suite | **61 passed** (13 new) |
| Production/CSP | **6 passed** (1 new) |
| Production build | Passed; JSON import-attribute consistency and lazy SDK size warnings retained |
| Native npm audit | 0 critical/high, 7 existing moderate dev-tool advisories |

Final total: **242 passing tests, 28 new** (175 unit + 61 browser + 6 production). All 61 browser scenarios were rerun after the final playback correction and passed in 4.7 minutes.

The entire 214-test Phase 4D baseline was executed before substantial changes: 161 unit, 48 browser and 5 production passed. Every original scenario remains. New coverage includes all six collections/choice counts, neutral disclosure, Recall hidden/revealed state, first-answer uniqueness, 10/20/endless selection, favorites/groups/custom/empty selection, summaries/review, refresh/retry/stale revision safety, active-session library launches, persistent sidebar history editing, keyboard-only practice, and short-phone long-notation action placement.

The separate 360×667 **touch-emulated** browser check used taps through Recognition and Recall and returned to mobile History successfully (`work/phase5a/touch-check.json`). It is not counted as an additional automated-suite test. SVG/3D reference color, existing worker/CSP behavior and timer regressions remain under the original suites.

### Visibility diagnostic limitation

Synthetic browser visibility events, navigation, refresh and interruption handlers are verified. A separate attempt to establish a real tab-hide transition through Chrome automation did **not** succeed: the automated page continued reporting `visible` after `bringToFront`, including a headed attempt with focus emulation disabled. Those diagnostics are **not passing tab-switch evidence** and are not included in the pass count. Real browser/device tab-signal behavior remains a limitation to verify; the app makes no background timing guarantee or claim to detect an interruption the browser does not signal.

### Production playback correction

The first final production run found optional Practice playback stalled when its container began exactly at the viewport edge. The SDK waits for a positive-height intersection before creating its renderer. The explicitly requested Practice player now brings its container into view before SDK initialization, through a default-off `revealOnMount` flag in the shared CubeViewer. Existing library callers retain their defaults. Closing the solution disclosure unmounts playback. Temporary diagnostics were removed. The exact failing test passed, then all six production/CSP scenarios passed; the original failure was fixed rather than waived. Both independent reviewers examined the narrow change and found no further blocker.

## Actual visual review

Captures cover 360/390/768/1280/1440px in both themes, with **667px short-phone heights**. The longest primary notation (Na) is deliberately tested at both 360×667 and 390×667, both themes, with actual AUF1; the full notation/alignment and assessment remain within the initial viewport. Recognition, correct/incorrect feedback, Recall before/after/reported assessment, summaries, empty favorites, storage failure, sidebar and persistent History are captured. All 63 PNGs decode and representative states were opened for inspection.

- Sidebar: [before](sidebar-before.png) · [after](sidebar-expanded-light-1440.png) · [collapsed before](sidebar-collapsed-before.png) · [collapsed after](sidebar-collapsed-dark-1440.png)
- [Algorithms with History](algorithms-history-dark-1440.png) · [Practice setup](setup-light-1440.png) · [phone setup](setup-dark-390.png)
- Recognition: [desktop](recognition-dark-1440.png) · [phone](recognition-light-360.png) · [correct](recognition-correct-light-390.png) · [incorrect](recognition-incorrect-dark-1440.png)
- Recall: [before Reveal](recall-before-light-390.png) · [after Reveal](recall-revealed-light-390.png) · [longest reference/AUF at360px](recall-longest-light-360.png)
- [Recognition results](recognition-summary-dark-1440.png) · [Recall results](recall-summary-light-390.png) · [empty favorites](empty-favorites-light-390.png) · [failed-save recovery](storage-failure.png)
- Requested playback: [starting state](playback-start.png) · [edges oriented, corners remain](playback-oriented.png)
- Actual emulated taps: [Recognition](touch-recognition-360.png) · [Recall](touch-recall-360.png)

Before screenshots are preserved actual Chrome Phase 4D captures from commit264c6c0; current after images are freshly rendered Phase5A. They are not generated mockups or physical-phone photos. Historical screenshots regenerated by old regression tests are restored before handover.

[Independent UI/code review](INDEPENDENT_REVIEW.md) initially found short-phone assessment below the fold. The reviewer scored that fix **resolved**, including longest-notation evidence; its final ship disposition covers that correction, not independent execution of the full suite. [Math/data review](MATH_AND_DATA_REVIEW.md) found and verified the new-session retry correction. [Design documentation review](DESIGN_REVIEW.md) inspected thirteen captures and preserves the established design files/known stale sidecar. The mechanical detector reported 24 advisory typography/palette entries and no blocking findings; no extra design world or motion dependency was introduced.

## Performance and limits

Decimal minified/gzip kB, Phase4D → Phase5A:

| Asset | Before | After |
| --- | --- | --- |
| Main | 260.90 / 81.23 | 261.75 / 81.47 |
| CSS | 50.72 / 10.39 | 56.93 / 11.42 |
| Practice route | — | 22.52 / 7.62 lazy |
| Algorithms route | 57.37 / 14.75 | 31.67 / 10.24 |
| Shared CaseDiagram/content | Previously in library | 34.29 / 7.04 shared lazy |

Main increases **0.24kB gzip**, CSS1.03kB. The new lazy route and extracted shared content are not all net new algorithm data. The shared viewer wrapper is 3.36 / 1.55kB; SDK3D/WASM sizes remain unchanged. The build still reports mixed JSON import attributes for the existing OLL fixture and SDK chunks over 500kB; warnings were not suppressed. Production checks verify Timer startup does not fetch Practice or the heavy viewer; Practice uses lightweight SVG until playback is explicitly requested. State preparation occurs per question, outside timer animation frames. No physical-device frame-time or very-large endless-session benchmark is claimed.

Existing seven moderate typescript-eslint/minimatch development-tool advisories remain tracked for 2026-12-05 or before public release; no forced remediation. No dependencies, new external services, telemetry, authentication, sensitive-data category, secrets or CSP relaxation were added. Data remains local and validated; normal solve storage/favorites are unchanged.

Physical phones, Safari, VoiceOver, real-device browser chrome/keyboard feel and real tab visibility transitions remain unverified. Native keyboard navigation is supported; no extra trainer shortcuts, copy button, spaced repetition, custom algorithms, execution timing, account synchronization or Phase5B was added. Reference notation remains selectable and existing library Copy remains available.

## Run and checkpoints

`npm run dev` → **http://localhost:6001/**; strict port remains configured. `npm run build` creates static `dist/`; production/CSP tests use independent4173.

Checkpoints: `4abee3e` sidebar; `3823b80` shared validated foundation; `2154def` Recognition; `106aa57` Recall; `b9bfdc7` summaries/review/library launch. `771543f` adds final recovery/short-phone polish and the production playback correction. The final documentation commit and clean working-tree status accompany the handover.
