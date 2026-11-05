# CubeLab — Phase 4A verification

Verified 2026-11-05 in `/Users/ayaanahmed/Desktop/RubixApp`. Version **0.4.0**. Phase 4A is complete within the hardware/API limits below. No F2L, CMLL, training, statistics, social feature or deployment was added.

## Delivered coverage and UI

- **OLL 1–57: 57 verified primary algorithms**, 14 documented shape groups, independent numbered orientation fixtures, precise lightweight recognition diagrams and playback.
- **PLL: all 21 existing algorithms and independent fixtures retained.** There are 78 available cases total; every other algorithm family remains an informative overview.
- Shared family selector, exact numeric searches (`27`, `OLL 27`), Sune/Antisune identification, shape search/filter, Number/Group sort, previous/next, copy and persistent favorites. Family switching remembers its query/group/sort for the visit. Returning from a case restores the large grid's scroll position.
- Existing IBM Plex/neutral-teal design, responsive two-column phone grid and shared detail layout. OLL phone controls remain compact; Favorites retains an accessible name and 44px target. Side-sticker outlines preserve graphical boundaries in light mode.
- One on-demand interactive cube. Manual Play/Pause/Reset/Replay, speed and orbit interaction remain; no autoplay or decorative animation. OLL ends with “Last layer oriented · PLL remains.”

## Corrected CFOP reference frame

The user's mid-phase correction applies to **both OLL and PLL**: **U yellow, D white, F green, B blue, R red, L orange**. Diagrams, viewer materials, labels, current documentation and fixture conventions agree.

This is a palette correction. **None of the 21 PLL sequences or the 57 OLL sequences were changed to compensate**, and piece coordinates, numbering, orientation classes and AUFs were not transformed. A source comparison confirmed all PLL notation strings match the Phase 3 commit; all OLL strings match the initial data commit before the palette request. The existing OLL 52 closing y′ belongs to its original reference-frame normalization, not this color change.

The SDK has no per-player face-palette option. A small isolated helper clones its white/yellow sticker materials locally, swaps their colors and retains the palette through rendering. Shared SDK materials and the puzzle model are untouched; owned clones are disposed on unmount. The cube is revealed after the corrected palette renders. Browser regressions inspect the actual U/D center materials for both families, check all six colors remain distinct with the requested adjacent colors, verify all nine U-color recognition stickers are yellow, and repeat after pause/reset. This uses an experimental/deprecated SDK object-access hook; dependency upgrades must rerun these checks.

## Mathematical validation

Every OLL record parses, matches its exact representative setup/state, has legal corner/edge permutations and matching parity, legal twist/flip sums, solved F2L before/after, aligned centers, and a uniform oriented U face after execution. Success does **not** require solved last-layer permutation. Primary setups deliberately finish at the existing T-permutation so the distinction is visible.

Numbered fixtures in `src/algorithms/data/oll-patterns.json` are independent geometric facts reconstructed from the numbered SpeedCubeDB diagrams; J Perm's numbered reference sequences were separately cross-checked during research. They encode top/side U-sticker positions and orientation vectors. All 57 primary classes match the references. Sune is 27; Antisune is 26. Taxonomy merges big/small lightning into one group and explicitly documents conventions.

An algorithm-independent enumeration produces **216 legal last-layer orientation states**, **58 rotational classes**, and exactly **57 non-skip classes**. The dataset covers each once, with no duplicate IDs or orientation classes and no solved skip counted.

For each OLL, tests run **all 288 legal last-layer permutations** sharing its orientation: **16,416 permutation checks**. Every execution preserves F2L, orients the upper layer and retains legality. All four AUFs are checked. Wrong numbers/groups, invalid orientation/permutation/parity, missing algorithms, invalid notation, incorrect setup and mismatched algorithms are rejected. Every independent recognition mask is compared with the shared sticker projection. All 21 original PLL state/name/solve tests still pass.

These checks use independently sourced geometry and references, but cubing.js remains the transformation engine. No independent second solver or physical-cube execution claim is made.

## Executed tests

Baseline at clean commit `ca28746`: 53 unit, 22 browser and 2 production tests passed, plus typecheck/lint/build.

| Final check | Result | New tests |
| --- | --- | --- |
| `npm run typecheck` | Passed, strict app TypeScript | — |
| `npm run lint` | Passed | — |
| `npm test` | **121 passed** | **68** |
| `npm run test:browser` | **28 passed** | **6** |
| `npm run test:production` | **3 passed** | **1** |
| Total automated tests | **152 passed** | **75** |
| `npm run build` | Passed; dependency chunk advisories remain visible | — |

The complete original Phase 1–3 suite was rerun, including timing/hold/repeat input, pointer cancellation, interruptions, exact inspection boundaries, manual/cumulative penalties, scramble association, history/save failure/retry, legacy IndexedDB normalization, theme/settings and navigation locks. No prior test was deleted. Catalog coverage assertions were extended to recognize the newly available family while retaining explicit PLL counts and relationships.

New browser checks cover CFOP→OLL, family switching/filter-state restoration, exact number and nickname searches, sorting, groups, clipboard contents, old PLL favorites plus OLL edits/removal/refresh, empty favorites, keyboard isolation, phone touch browsing and scroll restoration. Representative OLL 1, 3, 26, 27, 33, 52 and 57 viewers are compared with their stored patterns; reset/replay/orientation success and non-solved PLL finish are verified. Both families have actual renderer-material color regressions.

Production tests run the static build with its intended CSP enforced. Real scrambles, solve/save/persistence, PLL playback, OLL data/playback, family switching, missing-viewer fallback and lazy imports pass. No application console errors occurred in successful flows. The intentional failed-resource test expects the browser's network failure message. The Phase 3 worker/CSP build fix is unchanged.

## Visual evidence

Actual Chrome rendering inspected at **360, 390, 768, 1280 and 1440px**, both light and dark, for OLL grid and detail. Checked wrapping, full labels, contrast boundaries, alignment, controls, overflow, real cube rendering, selected state and large-list navigation. No horizontal overflow was found. Phone interaction used touch emulation, not physical hardware.

All current Phase 4A screenshots were replaced after the yellow-U correction; superseded white-U evidence is not shipped as Phase 4A proof. Older phase reports remain historical snapshots.

| View | Actual capture |
| --- | --- |
| OLL desktop grid | [Light 1440](oll-light-1440.png) |
| OLL phone viewport | [390 touch emulation](oll-mobile-viewport.png) |
| Shape subgroup | [Desktop](group-1440.png) · [Phone](group-390.png) |
| OLL detail | [Desktop](detail-light-1440.png) · [Phone](detail-light-390.png) |
| Playback | [Mid-sequence](playback-light-1440.png) · [Oriented production finish](production-oriented.png) |
| PLL after correction | [Grid](pll-1440.png) · [Yellow-U viewer](pll-color-viewer.png) |
| Timer after integration | [Desktop](timer-1440.png) · [Phone](timer-390.png) |

Adjacent files contain the full width/theme matrix (31 actual captures). The final independent visual review returned **ship**, with no material fixes. It required replacing stale palette captures; the completed review used the corrected set. The one detector run returned no findings before the mid-phase palette change; corrected colors and outlines were then checked by actual browser tests and the final manual review, without rerunning the detector.

## Sources, licensing and 2-look scope

[OLL content/provenance](OLL_CONTENT.md) lists all 57 numbers, groups, selected algorithms, exact source revision, independent fixtures, validation and the two-look relationship. Primary records are adapted from Tao Yu's **MIT-licensed** Alg-Trainer, commit `cb95945c3e4839ee1e4b058d4a79bc022615b220`; its full required notice is retained and served. Numbered geometry and identity were checked with SpeedCubeDB/J Perm; no proprietary diagrams, page code, assets, prose or bulk algorithm database are shipped. cubing.js remains unmodified under its existing MPL option.

Two-look OLL is documented as edge orientation followed by corner orientation. OLL 21–27 form the seven oriented-edge corner patterns. The edge stage has a separate partial goal and must not be treated as three arbitrary full-OLL cases. No two-look trainer or extra collection was built.

## Persistence, security and architecture

**No solve schema, IndexedDB version, timer state-machine or settings persistence change.** Existing PLL IDs and favorite format version 1 are retained. The known-ID set now accepts `oll-*` alongside `pll-*`; no reset/migration is needed. Browser tests retain a seeded legacy `pll-t` favorite through OLL changes and refresh. Reference data stays separate from personal favorites.

The existing model is extended as a typed OLL/PLL union, with OLL orientation fields and family-specific success validation. Shared `caseStickers` drives both preview types; `browsing.ts` handles tested query/sort behavior; `colors.ts` isolates the palette adapter. No backend, account, new dependency or heavyweight UI library was introduced. The timer, App shell and production worker/CSP configuration are preserved.

Native npm audit: **0 high/critical, 7 existing moderate development-tool advisories** in the typescript-eslint/minimatch chain. No forced remediation was applied. Registry check: **241 signatures verified, 102 verified attestations**. Existing dev-only deferral/review date remains 2026-12-05 or before public release. Search uses React escaping; local favorites are version/type/known-ID validated. No new external runtime service or sensitive data category was introduced.

## Bundle changes

Minified / gzip sizes, decimal kB:

| Asset | Phase 3 | Phase 4A | Change |
| --- | --- | --- | --- |
| Main entry | 253.33 / 79.20 | **253.34 / 79.21** | +0.01 / +0.01 |
| Algorithm library | 42.39 / 10.47 | **51.36 / 13.01** | +8.97 / +2.54 |
| Viewer wrapper | 2.88 / 1.30 | **3.31 / 1.51** | +0.43 / +0.21 |
| Shared CSS | 40.74 / 8.63 | **41.59 / 8.78** | +0.85 / +0.15 |
| SDK 3D chunk | 511.59 / 133.75 | **511.59 / 133.75** | unchanged |
| SDK WASM wrapper | 670.64 / 209.03 | **670.64 / 209.03** | unchanged |

The library and 3D renderer remain absent from initial Timer network requests. The OLL grid mounts 57 SVG previews and no player; selecting a case mounts one player. Large lazy dependency warnings are retained, not hidden. These are bundle/network observations, not physical-phone frame-rate measurements.

## Handover and limits

Implementation commit: **`862a411`**; verified data slice: `10f2d0d`. Final documentation/screenshots are committed separately. The final handover records that commit and clean working-tree status.

Run `npm run dev` in `/Users/ayaanahmed/Desktop/RubixApp` and open http://localhost:5173. Build with `npm run build`; static output is `dist/`. `npm run test:production` verifies the built app locally. No environment secrets, backend, account setup or deployment is required; README retains Cloudflare Pages/Vercel guidance. Nothing was deployed.

All Phase 4A completion requirements are met for the delivered browser app. Remaining limits: no physical device, Safari, VoiceOver or broad GPU testing; no full offline/PWA-installation guarantee; experimental SDK palette/model APIs need upgrade regression checks; favorites remain local to this browser, not synchronized. Algorithms are correct reference variants, not universal fingertrick/speed recommendations. Only OLL and PLL have populated case data. No subsequent phase was started.
