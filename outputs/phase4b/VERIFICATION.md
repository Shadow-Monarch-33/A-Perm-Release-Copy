# CubeLab Phase 4B — verification

Verified 2026-11-05. Baseline `47818c7`; stage-model slice `c9ed30e`. Phase 4B is complete for the browser application within the limits below. Nothing deployed; no next phase started.

## Delivered

- CFOP OLL/PLL now expose Full and 2-Look learning variants. User confirmed the compact selector and two clearly labeled stage controls.
- 2-look OLL: **3 EO + 7 CO roles**. Dot, line, L; OLL 21–27 with H/Pi/Headlights/T/Bowtie/Antisune/Sune names.
- 2-look PLL: **2 CP + 4 EP roles**. T/Y for adjacent/diagonal corners; Ua/Ub/H/Z for edges.
- **16 reused existing primary records, zero newly added algorithm records.** Total remains 78: 57 full OLL and 21 full PLL. Existing reference notation, independent full-family fixtures, IDs and favorites format are unchanged.
- Typed stage prerequisites, classification, success and skips; reference-case links and representative setup overrides. No generic workflow engine or solve wizard.
- Exact-state SVG diagrams mute irrelevant EO corners/CP edges; full 3D states retain all colors. EO examples finish with unoriented corners, CP examples with H edge permutation remaining. Both families retain yellow U, white D, green F, blue B, red R, orange L.
- Existing copy, favorites, filtered previous/next, search, lazy viewer, pause/reset/replay/speed and recovery behavior reused. Compact collections and mobile controls reuse existing design tokens.

## Mathematical results

Independent EO fixtures encode the four edge-orientation categories; CO fixtures reuse the independently numbered OLL 21–27 vectors. CP/EP fixtures encode independent piece permutations and AUF equivalence. Recognition is fixture matching, not candidate algorithm trial-and-error. See [complete stage definitions, mapping, sources and proof scope](TWO_LOOK_CONTENT.md).

Two-look OLL resolves **all 62,208 legal fixed-center F2L-solved states** in its domain: 216 orientation vectors × 288 permutation pairs. EO is identified/applied, its partial goal asserted, then CO identified/applied, with final orientation and F2L assertions. Skips and all non-skip roles occur.

Two-look PLL resolves **all 288 oriented permutation states**, each with four additional starting AUFs (**1,152 executions**, not 1,152 distinct states). CP success allows AUF and unsolved edges. Corners are aligned, EP applied, final AUF aligned and full solution asserted. Both skips occur.

Every role's setup matches its stored actual piece state and independent recognition fixture. Illegal twists/flips/parity, broken F2L, wrong states, missing references and wrong algorithms are rejected. Geometry tests check T headlights, Y no-headlights and dot/line/L patterns. Original 57 OLL and 21 PLL suites remain intact, including their 16,416 full-OLL permutation checks.

These are exhaustive enumerations of the stated cubie domains using cubing.js transformations, not physical execution or independent second-solver verification.

## Executed checks

| Check | Result | Added |
| --- | --- | --- |
| TypeScript | Passed | — |
| ESLint | Passed | — |
| Unit tests | **144 passed** | 23 |
| Chrome browser tests | **33 passed** | 5 |
| Production/CSP tests | **4 passed** | 1 |
| Total | **181 passed** | **29** |
| Production build | Passed | Existing large lazy dependency warnings retained |

Baseline TypeScript/lint/121-unit/build passed. Initial baseline browser run was 27/28: the settings test's timed hold yielded idle instead of running once; isolated rerun passed. Final complete 33-test run passed, including that unchanged test. This transient failure is disclosed, not hidden by removing a test or claiming every run passed. Baseline production 3/3 passed; final 4/4 passed.

Browser checks cover CFOP entry, all stage counts, full/2-look switching, exact numeric/nickname search, empty/reset, shared old favorites and refresh, clipboard content, previous/next, keyboard isolation, emulated touch, actual starting cubie states, pause/reset/replay, no autoplay and all four partial/final outcomes. The production build verifies real scrambles and save/persistence, existing PLL/OLL rendering, worker/CSP behavior, lazy chunks and partial-stage playback. No application page errors in successful flows. Deliberate failed-chunk recovery remains tested.

## Visual evidence

Actual Chrome grids inspected at **360, 390, 768, 1280, 1440px**, both themes, both procedures. Detail overflow checked at all five sizes; detail captures at 390/1440 in both themes. Second stages and intermediate goals captured at 390/1440 light. **37 PNGs**: 36 reviewed UI captures plus a production yellow-cross capture. No horizontal overflow assertions failed. PNGs decoded and matrix inspected, with representative full-sized captures opened. Phone interaction is touch emulation, not physical-device testing.

- [OLL desktop](oll-light-1440.png) · [OLL phone](oll-light-390.png)
- [PLL desktop](pll-light-1440.png) · [PLL phone](pll-light-390.png)
- [EO detail](oll-detail-light-390.png) · [CP detail](pll-detail-light-1440.png)
- [Yellow cross, corners remaining](oll-intermediate-1440.png) · [Corners positioned, edges remaining](pll-intermediate-1440.png)
- [CO cases](oll-second-stage-390.png) · [EP cases](pll-second-stage-390.png)
- [Production yellow cross](production-yellow-cross.png)

Independent visual reviewer returned **ship**, no material fixes: [review](DESIGN_REVIEW.md). One detector run reported only pre-existing CSS type/color advisories; no second detector was run. Incumbent DESIGN.md and sidecar remain unchanged; context's stale-sidecar warning is pre-existing drift.

## Persistence, scope and separate timer UX correction

No IndexedDB/schema/version, timer state machine, hook, solve model, App navigation lock, preferences or full algorithm data change. All two-look favorites use the exact underlying `oll-*`/`pll-*` IDs. No new namespace or data migration; old stars survive new route edits and refresh. Existing storage-failure and migration regressions pass.

**The separately requested Spacebar focus ownership / redundant timer controls / post-solve penalty UX correction is not present as a separate completed change on this branch. It remains pending and was not implemented by this algorithm phase.** Existing timer form-control isolation and penalty UI were preserved and tested. No claim that the separate correction is fixed.

## Sources/security

See [TWO_LOOK_CONTENT.md](TWO_LOOK_CONTENT.md) for all role mappings, primary references, holding conventions and license provenance. J Perm and Speedsolving independently establish stage structure and partial goals. Existing MIT-licensed OLL move records and PLL named-case references are reused; required notices unchanged. No proprietary images/code/prose or bulk dataset imported. No added dependency, telemetry, external runtime service or sensitive data category.

Native npm audit: **0 high/critical; 7 existing moderate dev-tool advisories**. Dev-only deferral remains 2026-12-05 or before public release. No forced remediation. React escaping, known-ID favorites validation and static CSP remain intact.

## Bundle impact

Decimal minified / gzip kB, compared with Phase 4A:

| Asset | Before | After |
| --- | --- | --- |
| Main entry | 253.34 / 79.21 | 253.34 / 79.21 |
| Algorithm library | 51.36 / 13.01 | 58.72 / 15.16 |
| Viewer wrapper | 3.31 / 1.51 | 3.31 / 1.51 |
| CSS | 41.59 / 8.78 | 42.93 / 8.98 |
| SDK 3D | 511.59 / 133.75 | unchanged |
| SDK WASM wrapper | 670.64 / 209.03 | unchanged |

Algorithm library increases **2.15 kB gzip**, CSS 0.20 kB. Timer entry is unchanged in measured size. Library/3D remain absent from initial Timer requests; grids mount SVGs, selected detail mounts one player. Existing >500kB lazy dependency warnings remain visible. No broad GPU/FPS measurements claimed.

## Run and limitations

In `/Users/ayaanahmed/Desktop/RubixApp`: `npm run dev`, then http://localhost:5173 (or the printed free port). Build: `npm run build`; static output `dist/`. Commands and deployment guidance remain in README. No account/environment secrets required; no deployment performed.

No physical phone, Safari, VoiceOver, independent second solver, physical-cube execution, full offline/PWA guarantee or cross-device favorites sync tested. Existing experimental viewer palette APIs require SDK-upgrade checks. This is a reference library, with no automatic physical-case recognition or training mode. No F2L/CMLL/advanced algorithms, statistics, backend or social features added.

Implementation commit: **`3fa59ee`**. The documentation/screenshots commit follows; its final identifier and clean status are recorded in the handover.
