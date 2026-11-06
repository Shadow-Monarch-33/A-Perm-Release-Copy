# CubeLab algorithm content — PLL and OLL

Phase 4D retains **15 documented method entries, 21 independently checked PLL cases and 57 independently checked OLL cases**, one primary variant per case. The CFOP two-look OLL/PLL routes supply 10/6 stage roles by sharing 16 existing records, with no added unique algorithms. See [two-look prerequisites, partial goals and proof](TWO_LOOK_CONTENT.md). Other families remain descriptive overviews without case data. A method overview is not a supplied algorithm course. See [all OLL entries, independent fixtures, licensing and 2-look distinctions](OLL_CONTENT.md).

## Methods and documented routes

| Entry | Ordered stages shown | Reference |
| --- | --- | --- |
| CFOP / Fridrich | Cross → F2L → OLL → PLL | [Wiki](https://www.speedsolving.com/wiki/index.php/CFOP_method), [J Perm](https://jperm.net/3x3/cfop) |
| Roux | First block → Second block → CMLL → Last six edges (EO, UL/UR, M edges) | [Wiki](https://www.speedsolving.com/wiki/index.php/Roux_method) |
| ZZ | EOLine/EOCross → F2L blocks → COLL → EPLL, a representative route; OCLL/PLL (already-oriented edges) and ZBLL are alternatives | [Wiki](https://www.speedsolving.com/wiki/index.php/ZZ_method) |
| Beginner LBL | Cross → first corners → middle edges → last-layer orientation → last-layer permutation; teaching orders vary | [Wiki](https://www.speedsolving.com/wiki/index.php/Layer_by_layer) |
| Petrus | 2×2×2 → 2×2×3 → EO → finish two layers → position corners → orient corners → position edges | [Lars Petrus](https://lar5.com/cube/) |
| Belt / Equator first | E-slice belt → separate U/D → orient each layer with orientation/parity exceptions → correct permutation parity and permute U/D separately | [Wiki](https://www.speedsolving.com/wiki/index.php/Belt_Method) |
| Mehta, 6CP route | First block → 3QB → EOLE → 6CO → 6CP → L5EP | [Wiki](https://www.speedsolving.com/wiki/index.php/Mehta) |
| CFCE | Cross → F2L → CLL → ELL (CLL may change edge orientation; this is not COLL/EPLL) | [Wiki](https://www.speedsolving.com/wiki/index.php/CFCE) |
| Waterman | Left layer minus LU → R corners → LU + two R edges → remaining R edges / M orientation → M permutation | [Wiki](https://www.speedsolving.com/wiki/index.php/Waterman_Method) |
| Heise | Four squares → match squares / EO → edges + two corners → final three corners | [Ryan Heise](https://www.ryanheise.com/cube/heise_method.html) |
| Lau / PseudoFOP | IB-1 / inverted base → inverted F2L then normal F2L → VHLL or ZB route | [Ralph Laurence’s proposal and updates](https://www.speedsolving.com/threads/thoughts-on-lau-method.96384/) |
| ZB | F2L minus final pair → ZBLS → ZBLL | [Wiki](https://www.speedsolving.com/wiki/index.php/ZB) |
| YruRU | CP-line → pEO-extension → EO-BF → F2L → 2GLL | [Creator’s guide](https://devagio.github.io/YruRU/about.html), [Wiki](https://www.speedsolving.com/wiki/index.php/YruRU) |
| Columns first | Representative intermediate route: four columns → last corners → centers / first-layer edges → EO → last edges | [Wiki](https://www.speedsolving.com/wiki/index.php/Columns_First_Methods) |
| Corners first | Representative broad route: first-face corners → other corners → edges / centers | [Wiki](https://www.speedsolving.com/wiki/index.php/Corners_First) |

Common/alternative/advanced are browsing categories, not rankings. Columns first and Corners first describe families, not single standardized methods. Belt parity procedures are not supplied. The displayed Mehta route is 6CP; APDR, JTLE, CDRLL and other routes are named alternatives, not implemented datasets. Algorithmic/intuitive/mixed labels describe the shown stage, not a mandatory way of learning it.

**Lau is a documented 2026 proposal, not a misspelling of LBL.** The author uses Lau/PseudoFOP and revised terminology including IB-1 (earlier BEO/Cross-1) and inverted F2L. The proposal describes VHLS→COLL→EPLL or ZBLS→ZBLL, with LXS extensions. CubeLab labels it experimental and makes no speed, efficiency or adoption claim. This description reflects the linked proposal as researched on 2026-11-05; its terminology may continue to evolve.

## PLL provenance and orientation

The 21 standard names are Aa, Ab, E, F, Ga, Gb, Gc, Gd, H, Ja, Jb, Na, Nb, Ra, Rb, T, Ua, Ub, V, Y and Z. The recommended functional move sequences were selected individually and cross-checked against [SpeedCubeDB’s PLL references](https://speedcubedb.com/a/3x3/PLL) and [J Perm’s PLL reference](https://jperm.net/algs/pll). Each case links to both references; every variant records its source and orientation. This is not a bulk import of either site's database.

Reference frame: **yellow U, white D, green F, red R; front is at the bottom of the top-view diagram**. The displayed starting state is the exact inverse of the displayed solving sequence. Whole-cube rotations are explicitly closed, and terminal AUF moves are included where needed, so playback ends aligned in the reference frame. Ja, Jb, Ra, Rb and Z therefore include final U-family alignment moves compared with some published presentations. These sequences are reference-correct, not a claim of best fingertricks or fastest execution.

## Independent validation

`src/algorithms/data/pll.ts` stores explicit four-corner and four-edge permutation fixtures separately from the algorithm strings. Lower-layer pieces and all orientations are fixed. `tests/pll.test.ts`:

1. Requires exactly 21 unique IDs and 21 distinct PLL equivalence classes.
2. Parses every recommended algorithm and its inverse setup with cubing.js.
3. Requires the setup to match the explicit permutation, with F2L solved, last-layer orientation preserved and centers in the reference frame.
4. Applies the algorithm to that state and requires an aligned solved cube (center-sticker orientation is ignored).
5. Independently compares each named case with a second J Perm reference sequence in `tests/pll-reference-fixtures.json`. Reference whole-cube orientation is normalized **before inversion**; canonical comparison allows pre/post AUF and y-conjugation. It is not merely an inverse-then-solve tautology.
6. Rejects invalid permutations, incorrect setups and bad notation; checks top-view sticker geometry.

The compact diagrams compute side-strip stickers from those explicit piece fixtures. The single detailed TwistyPlayer receives the exact setup and notation shown beside it. Browser tests additionally verify a non-solved start, real nonzero canvas, advancement, pause, reset to the exact starting pattern, playback to a solved pattern, no autoplay on case changes and pause when returning to Timer.

This validates the modeled 3×3 transformations and named case equivalence. It is not physical cube execution testing, recognition coaching or independent solver-engine verification; both transformation paths use the tested cubing.js puzzle model.

## Attribution and licensing

- Method summaries and UI are newly authored. Linked Wiki and creator descriptions were consulted for factual stage definitions; no article prose, images or diagrams are reproduced.
- CubeLab’s small move-notation records are functional solving sequences independently selected and verified. No open license for wholesale reuse of SpeedCubeDB or J Perm's site database is claimed. No proprietary website code, diagrams, assets, commentary or bulk dataset is imported. References remain visible per case. Reassess provenance before adding bulk collections.
- [cubing.js](https://github.com/cubing/cubing.js), installed unmodified at 0.63.8, supplies scramble generation, notation, puzzle transformations and TwistyPlayer. Its package offers MPL-2.0 OR GPL-3.0-or-later; this build uses the MPL option. See `public/THIRD_PARTY_NOTICES.txt` for license/source links.
- [Alg-Trainer](https://github.com/tao-yu/Alg-Trainer) (MIT, Tao Yu) supplies the selected OLL move records under its actual license, with the full notice retained. No app code or assets were imported; see OLL_CONTENT.md for the exact revision and changes.
- [speedcube.quest](https://speedcube.quest/algorithms/3x3), SpeedCubeDB and J Perm informed navigation/recognition concepts. CubeLab’s layout and SVG preview code are original.

## Data separation and future additions

Methods, stages, reusable families, cases, variants and references are typed separately in `src/algorithms/types.ts`. Stable IDs and bundled content version 1 belong to reference data. Stage routes and alternate-route family links remain distinct. Favorites are a separate validated version-1 local preference containing only known case IDs; invalid or removed IDs are ignored. A blocked write retains the change for the current visit with a clear message. No solve schema, database version or migration is changed in Phases 3/4A/4B.

Future phases may add F2L, CMLL and other collections only with the same case/state verification and provenance. No trainer, spaced repetition, progress tracking, account, backend or social feature is implemented here.

## Phase 4D method applicability audit

All fifteen ordered method records were checked against creator or reputable references. [The full audit](../outputs/phase4d/METHOD_AUDIT.md) records every source, distinction and unavailable creator-page fallback. Shared `familyIds`/variant references are descriptive; `collectionRoutes` separately permits the two validated CFOP OLL/PLL stage-family pairs with prerequisites. Belt and beginner LBL no longer inherit global OLL/PLL case buttons; unpopulated families have no fake overview action. Other methods retain informative stage descriptions and source metadata without runnable method-specific verification claims.

Belt legitimately reuses ordinary OLL/PLL in documented variants, but its U/D setup, orientation exceptions, parity correction and two-layer workflow are not implemented or validated here. ZZ's finish is accurately called OCLL/PLL after EO-preserving F2L. Columns First clarifies three-piece column geometry. No algorithm sequence, case setup, fixture, favorite ID, license notice or verified OLL/PLL/two-look dataset changed. Method-page reference panels were removed visually; all attribution remains in source and this documentation.
