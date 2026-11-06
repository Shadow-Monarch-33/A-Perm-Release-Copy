# Phase 5A Practice

Recognition and Algorithm Recall share the existing verified reference library, question generator, selection and local persistence. Practice loads lazily when first opened. Question diagrams are lightweight SVGs; the single optional playback viewer loads only on request. No dependency, account, backend or external runtime data fetch is added.

## Collections and selection

| Collection | Non-skip entries |
| --- | ---: |
| Full PLL | 21 |
| Full OLL | 57 |
| 2-Look OLL · edge orientation | 3 |
| 2-Look OLL · corner orientation | 7 |
| 2-Look PLL · corner permutation | 2 |
| 2-Look PLL · edge permutation | 4 |

The four two-look collections reuse 16 role references from the existing 78 full cases, not 16 additional algorithms. Stage prerequisites and goals remain those documented in [two-look content](TWO_LOOK_CONTENT.md).

Setup defaults to Recognition / Full PLL / All cases / 10 questions. Length can be 10, 20 or endless. All, Favorites and Selected cases filters are available throughout; Group is available on full collections. Favorites use the existing shared favorite IDs. Empty favorites or an empty custom selection explains the state and disables Start. A balanced shuffled bag visits each eligible ID once per cycle and avoids an immediate repeat at a cycle boundary when alternatives exist. A one-case subset necessarily repeats. Answer distractors come from the entire current collection, even when questions use a smaller selected subset; small stages receive two or three choices instead of fabricated distractors.

Contextual Practice actions launch the corresponding populated CFOP collection. An already-active session must be ended before replacing its collection. No unpopulated family receives a practice action.

## Question behavior

Recognition hides the case heading, notation and answer-bearing diagram labels. Its neutral accessible description gives the reference frame, not identity. Distinct choices include exactly one correct case. Only the first answer is accepted; saved feedback explicitly identifies the chosen and correct cases. Next is a separate action. The verified solution is available in a disclosure after answering.

Recall shows the case name before Reveal. Reveal is saved before assessment becomes available. The reference notation remains unchanged, with any required inverse AUF stated separately. Got it / Missed it records memory self-assessment, not objective correctness or physical execution. Holding & playback retains the reference diagram, orientation, partial stage goal where applicable, source and optional single viewer. On short phone viewports the already-seen diagram moves into this disclosure after Reveal so complete notation and assessment stay primary. Notation remains selectable; there is no added copy button or custom keyboard shortcut. Native Tab, Enter and Space behavior supports keyboard use without invoking Timer.

Each presentation applies one actual U-layer move from identity, U, U2 or U′ to the legal reference state. Stickers are extracted from that resulting cubing.js KPattern; neither camera rotation nor mirrored artwork substitutes for a cube transformation. Revealed inverse alignment and the original sequence achieve the declared full or partial goal from the displayed state. Playback includes that alignment. Explicitly requesting playback brings its container into view before renderer initialization; closing the solution disclosure unmounts it. Existing library viewer defaults remain unchanged. Symmetric presentations can look identical.

## Timing, navigation and summaries

Recognition response time starts with a monotonic `performance.now()` timestamp on animation-frame readiness after the prepared view renders. Loading time is excluded. Leaving Practice, document hiding, window blur, page departure or opening Settings/history confirmation interrupts timing. Refresh restores the exact saved current question and excludes its response duration. Correctness remains recordable; prior acknowledged timings remain unchanged. The UI labels interrupted timing and the summary counts uninterrupted responses used in its mean. This measures browser response time, not hardware input latency.

Navigation preserves the active question/feedback, selected scramble and existing solve data. Practice owns normal controls while visible; Timer shortcuts are inactive there. Optional playback pauses when Practice is hidden. Expanded desktop Recent Solves stays present on Timer, Algorithms and Practice. Mobile Recent Solves appears only below Timer. The persisted collapse control lives in the desktop brand header, with an icons-only rail when collapsed.

Recognition summary reports answered/correct counts, accuracy, mean valid response and unique missed cases. Recall reports assessed/Got it/Missed it counts and explicitly self-reported recall percentage. They are never combined into an overall mastery value. Ending early reports Session ended and retains an unanswered question as unscored. A finished fixed-length session reports Session complete. Review missed cases starts a new balanced session over unique missed IDs with the same mode, collection and length. New session returns to Setup.

Actual captured examples: `recognition-summary-dark-1440.png` shows 2 answered, 1 correct, 50% and 0.89s over 2 uninterrupted responses, with E missed. `recall-summary-light-390.png` shows 1 assessed, 0 Got it, 1 Missed it and 0% self-reported recall, with Gd missed. These are test-session outputs, not user performance or benchmarks.

## Persistence and failure semantics

`cubelab-practice` is a separate version-1 IndexedDB database with `sessions` (keyed by session ID) and `meta` (latest-session pointer). The existing `cubelab` solve database, favorite IDs/storage and preferences remain independent. No solve migration is introduced by Practice.

A versioned session stores its stable ID, revision, validated config, creation/update times, active/completed/ended status, remaining selection bag, exact current question, acknowledged attempts and optional abandoned question. Each question stores a stable ID derived from session ID and ordinal, case ID, real AUF index, distinct choices, creation timestamp and reveal state. Attempt timestamp is the question-creation timestamp, not an answer wall-clock timestamp.

Attempt records retain session/collection/case IDs, primary variant ID, AUF, timestamp and interruption flag. Recognition additionally stores selected/correct answers, objective correctness and a valid duration or null. Recall stores `revealed: true` and `got`/`missed` with no objective correctness or response duration. Stable variant IDs support later evolution; Phase 5A invents no alternative algorithms.

Reads and writes validate known IDs, version, field types, choices, timing, ordinal/status relationships and mode semantics. Session and latest pointer are written in one transaction. UI acknowledgement follows transaction completion; synchronous first-answer and pending guards prevent duplicates. A failed save retains the exact candidate in memory, blocks continuation and offers Retry. Keep the page open until retry succeeds; refreshing before acknowledgement can lose the uncommitted candidate. Starting a new session creates a new row, preserving prior rows. Latest restoration is the only exposed historical access; there is no full session browser or export.

Expected-revision checks reject stale writers to the same session. Tabs do not live-sync; independent new sessions can each be retained while the last acknowledged write owns the latest pointer. Invalid prior data produces an explicit load error without deleting saved rows; a new session may still be started. Local data remains browser/profile-specific and can be erased by browser cleanup.

## Mathematical evidence and limits

The permanent generated presentation domain is exactly 376: 57 OLL × 4 AUFs + 21 PLL × 4 + 16 two-look representative roles × 4. Checks cover case identity, exact diagram state, setup, inverse-alignment solution and stage goal, unique/adaptive choices, and rejection of a wrong algorithm pairing. Full PLL classification additionally covers all 288 legal oriented last-layer permutations (21 named cases plus solved/AUF skip); EO/CO/CP tests include 48 representative irrelevant-piece variations. Existing independently sourced OLL/PLL/two-look tests remain intact. This is exhaustive within the generated reference domain, not every legal cube state, execution angle or algorithm variant. See [independent mathematics/data review](../outputs/phase5a/MATH_AND_DATA_REVIEW.md).

Final executed suite totals, production/CSP results and bundle measurements belong to [verification](../outputs/phase5a/VERIFICATION.md). Screenshots are actual Chromium output with phone/touch emulation. The headed tab-switch diagnostic kept `document.visibilityState` visible, so real browser-tab interruption was not established; emulated visibility events plus navigation/refresh/blur paths are covered. Physical devices, Safari, VoiceOver, hardware latency and enormous endless-session histories were not verified. Endless sessions grow one locally stored session record; no stress-scale claim is made.

Physical execution timing, per-algorithm records/statistics, alternative algorithms, user-authored cases, new datasets, smart cubes/cameras, spaced repetition, accounts/cloud sync and a Progress dashboard remain outside Phase 5A.
