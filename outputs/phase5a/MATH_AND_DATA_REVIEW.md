# Phase 5A — independent mathematics and practice-data review

Reviewed 2026-11-06. Expected load is a person practicing locally in a browser, with saved sessions and occasional multiple-tab access. Read `src/practice/{collections,presentation,session,repository,usePractice,Question,Practice,Setup,Summary}.tsx/ts`, the reused cube/stage/diagram helpers, App integration and the three practice unit suites plus browser assertions. No source files or algorithms were edited by this reviewer, and no browser was launched.

**What this change does:** Both training modes use the same saved session engine and existing verified algorithms. Questions apply a real U-layer adjustment to a legal cube state, classify it, show an exact-state lightweight diagram, and reveal the unchanged reference algorithm with its required inverse alignment.

**Looks good. Ship after the main final regression/build gate.** The one concrete persistence/UI finding below was fixed and has a passing targeted regression. No unresolved must-fix issue remains in the reviewed source. Final full-suite totals belong to the main verification report, not this independently scoped review.

## Resolved finding

**Retrying a new-session save could hide the acknowledged active session behind Setup.** From a completed/ended session, New session sets `setup=true`. If Start failed and the separate Retry action later succeeded, the repository correctly saved an active new session but only the original Start callback knew to clear Setup. The interface therefore stayed on the configuration screen. The retry callback now detects a new session ID and clears Setup/request only after successful acknowledgement. `tests/browser/phase5a.spec.ts` has the exact ended-session → New session → failed Start → successful Retry scenario; `work/phase5a/start-retry-browser.log` reports **1/1 passed**. The test checks that the prior saved session remains latest until retry succeeds and that the new question becomes visible afterward.

## Mathematics and identity

- `presentation()` applies actual `[identity, U, U2, U']` moves to `casePattern()`. Diagram arrays are taken from that transformed KPattern. It does not mirror stickers, rotate a camera or silently use whole-cube rotations.
- Full OLL classification uses corner/edge orientation classes against the existing independent numbered fixtures, after legality/F2L prerequisites. The solved orientation is a skip; permutation is irrelevant to OLL identity.
- Full PLL classification uses the shared position/label cyclic canonical key over explicit named piece-permutation records. The existing separate-reference PLL suite establishes those named records independently of the chosen primary move sequence.
- Before implementation, this reviewer independently checked all 288 legal oriented last-layer permutations: the key produces 22 classes, consisting of the 21 named cases and solved/AUF skip. All 21 named records remained correctly classified at four actual cubing.js U presentations and solved after inverse AUF plus unchanged reference sequence: **84 checks**. Exploratory evidence is under ignored `work/phase5a/`.
- The implementation's permanent presentation domain is exactly **376** states: 57 OLL ×4, 21 PLL ×4, and 16 two-look role representatives ×4. Symmetric cases can look identical at some AUFs; this is not a claim of four visually distinct diagrams per case.
- Two-look classification reuses independently defined stage fixtures and prerequisites: EO ignores corners; CO requires oriented edges; CP ignores edge permutation; EP requires corners in an AUF-alignable solved order. Partial goals stay partial rather than claiming every stage solves the cube.
- Reveal displays the inverse alignment separately, then the original reference notation. Playback's adapter executes that alignment from the shown state; persisted records retain the original primary variant ID and AUF. No alternative algorithm or new reference dataset is invented.
- Tests verify the transformed diagram state round-trips to the exact KPattern, the SDK setup produces that state, the stage goal is achieved, choice IDs are unique/adapted to collection size, and an incorrect reference algorithm is rejected. Additional tests cover classification of all 288 oriented PLL permutations and 48 representative irrelevant-piece variations across EO/CO/CP AUFs. These augment, not replace, the existing independent OLL/PLL/two-look suites.

This is exhaustive within the generated 376-presentation reference domain. It is not a claim to generate every legal cube state or every execution angle/algorithm variant. Existing broader two-look tests retain their separately stated orientation/permutation domains.

## Recognition and Recall semantics

- Unanswered Recognition supplies a neutral SVG accessible label. It does not render the case name as a question heading, algorithm, tooltip or hidden answer label. The correct name appears only as one ordinary option among distinct same-collection choices, then as feedback after the committed answer.
- Recall shows the name immediately but has no notation or assessment controls before Reveal. Saved recall attempts have `revealed:true` and a `got/missed` assessment; they have neither objective `correct` nor a recognition duration. Summary labels explicitly identify self-report rather than physical execution verification.
- Timing starts after prepared view rendering/animation-frame readiness, uses `performance.now()`, and ends at the guarded first answer. Hidden workspace, document hiding, blur, modal interruption or restored pending question invalidates the duration. Prior acknowledged durations remain unchanged. This is browser response timing, not hardware-latency measurement.
- A question's first selection is guarded synchronously before asynchronous saving, preserving the exact selected answer/time on failure and retry. Next/assessment is disabled while a write is pending or needs retry. Balanced bags cycle through eligible case IDs and avoid an immediate repeated boundary case when alternatives exist.

## Persistence and trust boundaries

- A separate version-1 `cubelab-practice` IndexedDB database holds versioned sessions; normal solves, favorites and preferences remain in their existing stores/namespaces.
- Session records distinguish objective recognition from self-reported recall. Stable question/attempt IDs, primary variant ID, collection/stage ID, case ID, AUF, timestamp, interruption and session status preserve meaning. Ended unanswered questions are retained as unscored rather than fabricated attempts.
- `isSession()` validates known collection/case/variant IDs, choices, AUF range, scores, durations, mode-specific fields, ordinal relationships, status and version. No persisted arbitrary notation/HTML is trusted for rendering or execution.
- Repository save uses one read/write transaction for session plus latest pointer and checks the prior revision. A stale same-session writer aborts instead of silently replacing acknowledged progress. The UI acknowledges only transaction completion. Failed writes retain an explicit retry candidate and do not optimistically show a scored result.
- Invalid saved records produce an honest load error without deletion. New sessions get new IDs; prior completed records stay stored. Latest-session restoration resumes the exact saved question/feedback, with restored pending recognition timing marked interrupted. No full historical Progress dashboard is added.
- Native React escaping remains; no new dependency, backend, sensitive personal-data category or network integration is introduced by the reviewed practice code.

## Evidence and limits

Read passing main-agent evidence: `work/phase5a/summary-final-unit.log` (**175 unit tests** at that checkpoint), Practice browser tests/assertions, `start-retry-browser.log` (**1/1 exact corrective regression**) and `visual-browser.log` (**1/1 visual matrix**). These logs are evidence examined by this reviewer, not claims of separate execution. Main-agent final verification may include more tests or later reruns.

**Not checked:** physical phones, Safari, VoiceOver, hardware response latency/frame pacing, every possible corrupted local database or enormous endless-session history. This review did not run a separate browser or final full regression suite. Read the final verification report for actual executed totals and any remaining limitations.

## Subsequent mandatory integration fix — requested playback initialization

After the first review, the main agent's actual production Practice test exposed a blocking optional-viewer startup failure. The SDK waits for a positive-height IntersectionObserver intersection before constructing its 3D puzzle. Diagnostic source tracing and `work/phase5a/viewer-intersection-repro.json` showed an initial lower-viewport-edge mount stuck at Loading; moving the player fully out and back in initialized it through puzzle/render completion. This was a renderer initialization/placement issue, not an invalid algorithm or mathematical setup.

Reviewed fix `771543f`: the existing CubeViewer has a small optional `revealOnMount=false` prop. Only explicitly requested Practice playback passes it. Its fixed-size container is scrolled into view instantly **before** importing/constructing the SDK player and registering its observer. The existing library viewer keeps its default behavior, reference palette and lifecycle. Closing Practice's solution/holding disclosure unmounts the optional viewer, preventing invisible continued playback. The player remains lazy, uses the actual randomized setup plus documented inverse alignment, and does not autoplay.

The exact previously failing production/CSP scenario now passes: `work/phase5a/viewer-production.log` records **1/1**, including Practice lazy entry, both saved modes, randomized stage setup and the partial “Edges oriented” playback goal. The full production/regression rerun remains the main agent's final gate. Temporary diagnostic logs are absent from the reviewed fix. This reviewer read the source and evidence; no additional browser was launched.

No unresolved must-fix issue was found in this scoped follow-up. Do not treat the earlier review or targeted pass as a replacement for the final complete build and test results.
