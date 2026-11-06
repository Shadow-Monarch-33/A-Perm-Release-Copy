# CubeLab Phase 4C — Timer verification

Verified 2026-11-06 in `/Users/ayaanahmed/Desktop/RubixApp`. Baseline `54d6a69`; focused fix `09291d0`, statistics `bc594e5`, preview `773c9c9`, integrated timer `e479dda`. Final focus-origin refinement is `b9161a0`; documentation is committed in the handover commit. No deployment or subsequent phase.

## Implemented

- Central pointer-versus-keyboard Space ownership, including native dialog return. Deliberate Tab navigation, native buttons/summary/Enter, form fields, selects, dialogs and Algorithms keep their normal interaction.
- Inspection configuration only in Settings. The timer surface starts inspection; separate Start Inspection, quick toggle, duplicate settings shortcut and persistent hold/footer copy are gone.
- Immediate default solve save followed by contextual **OK / +2 / DNF**. Stable solve IDs target actions and the displayed stopped result. Successful selection/new attempt dismisses choices; failed edits retain choices and an explicit retry path. Historical edits remain inside expanded History.
- Cleaner timer/scramble/history hierarchy, dominant tabular digits, three compact real statistics, restrained semantic penalty colors and both themes. No timer-digit animation. A +2 suffix does not shrink the result as though it were a minute-formatted time.
- Collapsible original 54-sticker SVG scramble net, yellow U / white D / green F / blue B / red R / orange L. No always-on 3D renderer. Scramble rendering is memoized outside frame updates.
- Current Ao5, current Ao12 and all-history PB. No fabricated sessions, numbers, graphs, new algorithm data, backend, accounts or training.

## Actual focus root cause and solution

The old handler ignored every Space event whose target was a native button. Mouse-clicked controls retain browser focus, so a later Space reached the browser's button activation instead of timing. Copy reproduced the defect reliably; New Scramble sometimes hid it by temporarily disabling itself and losing focus. The exact Copy reproduction failed against the original Git version and passed with the fix.

One timer input boundary tracks pointer-originated focus. Tab explicitly restores keyboard ownership; focus moves unrelated to the pointer target also restore native control behavior. A native dialog's focus return preserves pointer intent once, then clears the stale pointer target. Editable content, native selects, open dialogs and the library always remain protected. Timer-owned Space prevents both keydown and keyup defaults; ownership/repeat checks prevent synthesized button clicks and duplicate timing transitions. No scattered blur calls or indiscriminate global interception.

Settings and History close their native dialogs before returning input. Timer options update in a layout effect, so the next input sees committed preferences/availability. The previously intermittent Settings/250ms-hold scenario passed **five consecutive executions**, then the complete regression suite. These checks address the observed close/input race; they are not a claim that every browser timing race is mathematically impossible.

**Intentional timing refinement:** the old normal-timing post-stop guard discarded an entire deliberate next hold if its first press arrived within 300ms. That broke immediate penalty-choice → next-Space use. Normal timing now accepts the next hold immediately, while the configured 200/300/500ms arming threshold still gates starting. A short repeated tap returns to the stopped state with unchanged raw duration/start/stop timestamps. Inspection retains its tap guard. The old ignored-press assertion was replaced with this explicit hold/short-tap safety check; no test was dropped to hide a failure.

## Browser evidence for the reported sequences

Real Chrome events verify mouse-used Copy, New Scramble, Timer navigation, history disclosure/delete-cancel, Settings enable/disable/close, and all three contextual penalty choices before Space. Tests assert actual arming/inspection/running/stopped states. Deliberate Tab-focused Copy performs a real clipboard write without starting the timer. Programmatic focus to a different control after pointer-closing Settings also retains native Space. Search accepts `R U`; focused algorithm Play responds to native Space while the main timer remains idle. Existing repeat, pointer cancellation, blur/tab interruption and refresh scenarios remain.

Penalty tests verify initially absent controls, immediate saved default, selection/next-attempt dismissal, failed-write retry, independent inspection/manual penalties, DNF precedence, original duration preservation, historical edits and exact scramble association. ID-based targeting avoids borrowing a prior solve's penalty when raw durations happen to match.

## Statistics methodology and fixtures

Input is the **entire persisted history**, newest first. Only History rendering is limited to 20 rows. Effective penalties are derived using the existing model; raw milliseconds are never overwritten. For five/twelve attempts, remove one lowest and one highest effective result and mean the remaining three/ten. One DNF is discarded as worst; two yield DNF. PB is the minimum valid effective single across all history. Missing sufficient data uses a dash.

No intermediate rounding: raw fractional milliseconds are averaged, then the final display floors to centiseconds, consistent with CubeLab's timer and the explicit brief. The trimming/DNF rules follow [WCA 9f8–9f9](https://www.worldcubeassociation.org/regulations/#9f8). Official WCA averages round under 9f1; CubeLab's explicitly requested truncating **practice display** is not an official submitted competition result. Ao12 is a practice statistic, not a WCA round format. [csTimer's utility organization](https://www.cstimer.net/) informed the compact averages/history/preview hierarchy; no csTimer code or graphics were copied.

Independent expected fixtures cover 10/20/30/40/50 seconds → Ao5 30; 1–12 seconds → Ao12 6.50; identical values, fractional minute values, one/two DNFs, cumulative +2 contributions, edited/deleted/cleared data and insufficient counts. A browser fixture retains a 1-second PB outside the latest 20 of 26 solves, checks refresh and clears all metrics with confirmed history clearing. Failed writes leave statistics based on saved data. Optional best-average tracking is deferred; only the three requested primary metrics are calculated/displayed.

## Scramble preview correctness

`cubeGeometry.json` maps the SDK's piece/facelet positions into an original rectangular net. `cubePreview.ts` applies the exact displayed scramble to cubing.js's solved pattern, then projects piece identity/orientation to 54 actual stickers. Geometry attribution/source form is retained in `src/core/cubeGeometry.LICENSE`. The installed SDK is unmodified; existing third-party notices remain.

Unit tests check 54 unique face/row/column positions, solved colors, independent R-turn strip expectations, inverse sequences and four-turn identities. A separate integer-coordinate/face-normal model constructs all expected sticker rotations without cubing.js or the application's geometry: **all 54 stickers match for R, L, U, D, F, B and two mixed prime/double scrambles**. The independent review model is now a permanent test. This is representative independent validation, not exhaustive enumeration of every scramble.

Preview mounts only when expanded, is keyed to the current scramble and ignores disposed asynchronous results. Existing race-safe scramble generation and active-attempt locks remain. Production checks assert 54 rendered stickers and no loaded 3D player/chunk on Timer entry/preview.

## Executed checks

| Check | Result | New tests vs Phase 4B |
| --- | --- | --- |
| TypeScript | Passed | — |
| ESLint | Passed | — |
| Unit tests | **158 passed** | 14 |
| Browser tests | **42 distinct passed** | 9 |
| Production/CSP tests | **5 passed** | 1 |
| Total | **205 passed** | **24** |
| Static production build | Passed | Existing large lazy SDK chunk warnings retained |

Baseline suites before the UI overhaul: 144 unit, 33 browser, 4 production, typecheck/lint/build passed. A new exact original-hook Copy regression demonstrated the reported failure. The Settings race was investigated rather than hidden by longer arbitrary waits; the five-run repeat check and subsequent full regression passed.

Old tests were migrated through real Settings controls/main timer surface/expanded History because this phase explicitly removes the old toggles and dropdown. History-specific selectors were scoped after adding a second native disclosure for preview. Functional scenarios remain; no algorithm fixture/sequence or existing mathematical suite was weakened.

Earlier browser runs failed with **ENOSPC** while writing screenshots/Chrome artifacts. These runs are not final passing evidence. Space recovered after browser processes exited and the machine's free space increased; no user files were deleted. The final complete browser run passed **42/42**, with no waived failures. A prior run exposed an older persistence test refreshing before its edit transaction committed. It now asserts the acknowledged saved result before reload and again after reload, strengthening persistence coverage without an arbitrary delay. No final test failure is waived as an environment issue.

## Actual visual evidence

**30 PNGs**: 28 current Chrome captures plus two valid historical before images. Current idle views cover **360, 390, 768, 1280, 1440px in light and dark**. Additional captures show arming, inspection, running, contextual choices, selected penalty, preview, Settings and Algorithms. Clock-controlled browser states are used to capture exact readable timing/inspection states; these are actual rendered UI, not mockups or physical-cube execution claims.

The initial startup/resize before captures were invalid and replaced. `before-desktop.png` and `before-mobile.png` are exact preserved actual Chrome timer PNGs from baseline `54d6a69:outputs/phase4a/timer-{1440,390}.png`. Timer appearance was unchanged through Phase 4B. They are **historical dark idle evidence**, not newly captured Phase 4C baseline screenshots. Current after captures use the updated application. All files decoded; full-sized representative views and the independent review checked clarity, overflow, font roles and states.

- Desktop: [before](before-desktop.png) · [after](idle-dark-1440.png)
- Phone: [before](before-mobile.png) · [after](idle-dark-390.png)
- Post-solve buttons: [desktop](completed-light-1440.png) · [phone](completed-light-390.png)
- Selected penalty: [phone](penalty-selected-light-390.png)
- [Preview](preview-light-1440.png) · [Inspection](inspection-light-390.png) · [Settings](settings-light-390.png)
- [Algorithms after integration](algorithms-light-1440.png)

Independent review: [INDEPENDENT_REVIEW.md](INDEPENDENT_REVIEW.md). Findings on native-action coverage and +2 typography were fixed and retested. Its source/math/visual review complements executed tests; a ship verdict alone is not correctness proof.

## Persistence, performance and security

No IndexedDB schema/version, saved ID, scramble, raw duration or legacy migration change. No algorithm reference sequence/fixture, favorite namespace or library color convention change. Full OLL 57, PLL 21 and both two-look procedures still pass their existing tests. The timer display retains monotonic timing and isolated requestAnimationFrame updates; History, Settings, statistics and the memoized preview do not render each timer frame.

No dependency, external service, telemetry, sensitive-data category, authentication flow or CSP relaxation was introduced. React escaping and local-data validation remain. Native npm audit: **0 high/critical; 7 existing moderate development-tool advisories** in the typescript-eslint/minimatch chain. Existing review date remains 2026-12-05 or before public release; no forced upgrade.

Measured decimal minified/gzip kB, Phase 4B → Phase 4C:

| Asset | Before | After |
| --- | --- | --- |
| Main entry | 253.34 / 79.21 | 259.15 / 80.72 |
| CSS | 42.93 / 8.98 | 45.46 / 9.48 |
| Algorithm library | 58.72 / 15.16 | 58.37 / 14.92 |
| Viewer wrapper | 3.31 / 1.51 | 3.28 / 1.50 |
| SDK 3D / WASM wrapper | 511.59 / 133.75; 670.64 / 209.03 | unchanged |

Main increases **1.51 kB gzip**, CSS 0.50 kB. Shared palette extraction changes library chunk placement, not data. The timer/preview do not mount an interactive player; the detailed library viewer remains lazy. Large dependency warnings remain visible. These are bundle/network observations, not physical-phone FPS measurements.

## Run and limits

Run `npm run dev` in `/Users/ayaanahmed/Desktop/RubixApp`; open the URL printed by Vite (normally http://localhost:5173). `npm run build` creates static `dist/`; README retains Cloudflare Pages/Vercel guidance. No secrets/backend/account needed. No deployment performed.

Physical phones, Safari, VoiceOver and broad GPU testing remain unverified; Chrome viewport/touch emulation does not establish native hardware feel. Preview validation covers the stated representative domain. Existing library SDK experimental palette APIs still require upgrade checks. Full offline/PWA guarantees, best-average tracking, sessions and all subsequent phases remain outside this delivery.
