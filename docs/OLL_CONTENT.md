# Full OLL — content and verification

Phase 4A provides **OLL 1–57**, one primary variant each. PLL retains its 21 existing cases. No F2L, CMLL, COLL, ZBLL, training or custom-case collection is added.

## Sources and license

Primary move records are adapted from the `OLL` block in [Tao Yu’s Alg-Trainer](https://github.com/tao-yu/Alg-Trainer/blob/cb95945c3e4839ee1e4b058d4a79bc022615b220/js/alg_list.js), pinned at commit `cb95945c3e4839ee1e4b058d4a79bc022615b220`. The repository grants the MIT License (Copyright 2017–2021 Tao Yu). CubeLab selects one sequence per number, includes source AUF, adds a closing y′ for OLL 52, and supplies its own representative setup. The complete required notice ships at `public/licenses/alg-trainer-MIT.txt`; public/THIRD_PARTY_NOTICES.txt records attribution. No application code or assets were imported from that repository.

Case numbers and geometric upper-color-sticker fixtures were independently reconstructed from [SpeedCubeDB’s numbered OLL recognition diagrams](https://speedcubedb.com/a/3x3/OLL). Fixtures store mathematical orientation coordinates and a 21-position binary top/side mask, not third-party diagrams, HTML or renderer code. The corresponding [J Perm numbered OLL references](https://jperm.net/algs/oll) were separately checked for class identity and subgroup naming. No J Perm or SpeedCubeDB algorithm database, website code, prose or visual assets are shipped; no license for wholesale reuse of those sites is claimed. Their reference sequences remained research scratch data, not bundled content. The selected primary sequences have the explicit MIT source above.

The [Speedsolving Wiki](https://www.speedsolving.com/wiki/index.php/OLL) supplies background on orientation, side-sticker recognition and conventional groups. [SpeedcubeQuest](https://speedcube.quest/trainers/algorithms/oll) and [speedcubing.org](https://speedcubing.org/pages/full-oll) informed compact group organization. Their assets and prose were not copied. cubing.js remains the existing unmodified MPL-2.0 dependency.

## Reference frame and representative states

Yellow U, white D, green F, red R; the front is at the bottom of top-view diagrams. Standard numeric identification is authoritative; only the documented Sune (27) and Antisune (26) nicknames are supplied. Leading AUF belongs to the displayed notation and exact setup. OLL 52 closes its wide-turn-induced frame rotation with y′. Colors never silently change between PLL and OLL.

Each starting setup applies the existing T-permutation sequence followed by the inverse OLL algorithm. The primary data explicitly records that resulting corner/edge permutation and orientation. Applying the OLL algorithm therefore leaves a legal T-permutation: F2L solved and all upper stickers oriented, with PLL visibly remaining. OLL success does **not** require the entire cube to be solved. The player reports “Last layer oriented · PLL remains.”

Grid diagrams use the same validated state arrays as the starting pattern. Yellow marks the actual U-color stickers, including side positions; neutral stickers suppress irrelevant permutation colors. PLL previews retain full face colors, with the corrected yellow-U/white-D reference palette. One detailed player is mounted; the 57 grid previews are lightweight SVGs.

## Coherent shape taxonomy

Group names are adapted from J Perm, merging big/small lightning into **Lightning bolts** and calling small L-shapes **L-shapes**. This gives 14 browse groups, not a claim of universal terminology. Dot means no upper edges oriented; Cross means all four oriented. Corners oriented contains the two edge-flip-only patterns. The seven Cross cases are 21–27. Counts and members are explicit below.

- **Awkward shapes** (4): 29, 30, 41, 42.
- **C-shapes** (2): 34, 46.
- **Corners oriented** (2): 28, 57.
- **Cross** (7): 21, 22, 23, 24, 25, 26, 27.
- **Dot** (8): 1, 2, 3, 4, 17, 18, 19, 20.
- **Fish shapes** (4): 9, 10, 35, 37.
- **I-shapes** (4): 51, 52, 55, 56.
- **Knight-move shapes** (4): 13, 14, 15, 16.
- **L-shapes** (6): 47, 48, 49, 50, 53, 54.
- **Lightning bolts** (6): 7, 8, 11, 12, 39, 40.
- **P-shapes** (4): 31, 32, 43, 44.
- **Square shapes** (2): 5, 6.
- **T-shapes** (2): 33, 45.
- **W-shapes** (2): 36, 38.

## All 57 supplied entries

Notation is functional move data adapted from the MIT source above. Number links provide the independent numbered reference; the app also links J Perm and the licensed source in case details.

| Case | Group | Primary algorithm |
| --- | --- | --- |
| [OLL 1](https://speedcubedb.com/a/3x3/OLL/OLL_1) | Dot | `R U2 R2' F R F' U2 R' F R F'` |
| [OLL 2](https://speedcubedb.com/a/3x3/OLL/OLL_2) | Dot | `F R U R' U' F' f R U R' U' f'` |
| [OLL 3](https://speedcubedb.com/a/3x3/OLL/OLL_3) | Dot | `U' f R U R' U' f' U' F R U R' U' F'` |
| [OLL 4](https://speedcubedb.com/a/3x3/OLL/OLL_4) | Dot | `U' f R U R' U' f' U F R U R' U' F'` |
| [OLL 5](https://speedcubedb.com/a/3x3/OLL/OLL_5) | Square shapes | `r' U2 R U R' U r` |
| [OLL 6](https://speedcubedb.com/a/3x3/OLL/OLL_6) | Square shapes | `r U2 R' U' R U' r'` |
| [OLL 7](https://speedcubedb.com/a/3x3/OLL/OLL_7) | Lightning bolts | `r U R' U R U2 r'` |
| [OLL 8](https://speedcubedb.com/a/3x3/OLL/OLL_8) | Lightning bolts | `U2 r' U' R U' R' U2 r` |
| [OLL 9](https://speedcubedb.com/a/3x3/OLL/OLL_9) | Fish shapes | `U R U R' U' R' F R2 U R' U' F'` |
| [OLL 10](https://speedcubedb.com/a/3x3/OLL/OLL_10) | Fish shapes | `R U R' U R' F R F' R U2 R'` |
| [OLL 11](https://speedcubedb.com/a/3x3/OLL/OLL_11) | Lightning bolts | `r' R2 U R' U R U2 R' U M'` |
| [OLL 12](https://speedcubedb.com/a/3x3/OLL/OLL_12) | Lightning bolts | `F R U R' U' F' U F R U R' U' F'` |
| [OLL 13](https://speedcubedb.com/a/3x3/OLL/OLL_13) | Knight-move shapes | `r U' r' U' r U r' F' U F` |
| [OLL 14](https://speedcubedb.com/a/3x3/OLL/OLL_14) | Knight-move shapes | `R' F R U R' F' R F U' F'` |
| [OLL 15](https://speedcubedb.com/a/3x3/OLL/OLL_15) | Knight-move shapes | `U2 l' U' l L' U' L U l' U l` |
| [OLL 16](https://speedcubedb.com/a/3x3/OLL/OLL_16) | Knight-move shapes | `r U r' R U R' U' r U' r'` |
| [OLL 17](https://speedcubedb.com/a/3x3/OLL/OLL_17) | Dot | `R U R' U R' F R F' U2 R' F R F'` |
| [OLL 18](https://speedcubedb.com/a/3x3/OLL/OLL_18) | Dot | `r U R' U R U2 r2 U' R U' R' U2 r` |
| [OLL 19](https://speedcubedb.com/a/3x3/OLL/OLL_19) | Dot | `M U R U R' U' M' R' F R F'` |
| [OLL 20](https://speedcubedb.com/a/3x3/OLL/OLL_20) | Dot | `M U R U R' U' M2 U R U' r'` |
| [OLL 21](https://speedcubedb.com/a/3x3/OLL/OLL_21) | Cross | `U R U2 R' U' R U R' U' R U' R'` |
| [OLL 22](https://speedcubedb.com/a/3x3/OLL/OLL_22) | Cross | `R U2 R2 U' R2 U' R2 U2 R` |
| [OLL 23](https://speedcubedb.com/a/3x3/OLL/OLL_23) | Cross | `R2 D R' U2 R D' R' U2 R'` |
| [OLL 24](https://speedcubedb.com/a/3x3/OLL/OLL_24) | Cross | `r U R' U' r' F R F'` |
| [OLL 25](https://speedcubedb.com/a/3x3/OLL/OLL_25) | Cross | `U F' r U R' U' r' F R` |
| [OLL 26](https://speedcubedb.com/a/3x3/OLL/OLL_26) · Antisune | Cross | `U R U2 R' U' R U' R'` |
| [OLL 27](https://speedcubedb.com/a/3x3/OLL/OLL_27) · Sune | Cross | `R U R' U R U2 R'` |
| [OLL 28](https://speedcubedb.com/a/3x3/OLL/OLL_28) | Corners oriented | `r U R' U' M U R U' R'` |
| [OLL 29](https://speedcubedb.com/a/3x3/OLL/OLL_29) | Awkward shapes | `M U R U R' U' R' F R F' M'` |
| [OLL 30](https://speedcubedb.com/a/3x3/OLL/OLL_30) | Awkward shapes | `U' r' D' r U' r' D r2 U' r' U r U r'` |
| [OLL 31](https://speedcubedb.com/a/3x3/OLL/OLL_31) | P-shapes | `R' U' F U R U' R' F' R` |
| [OLL 32](https://speedcubedb.com/a/3x3/OLL/OLL_32) | P-shapes | `S R U R' U' R' F R f'` |
| [OLL 33](https://speedcubedb.com/a/3x3/OLL/OLL_33) | T-shapes | `R U R' U' R' F R F'` |
| [OLL 34](https://speedcubedb.com/a/3x3/OLL/OLL_34) | C-shapes | `U2 R U R' U' B' R' F R F' B` |
| [OLL 35](https://speedcubedb.com/a/3x3/OLL/OLL_35) | Fish shapes | `R U2 R2' F R F' R U2 R'` |
| [OLL 36](https://speedcubedb.com/a/3x3/OLL/OLL_36) | W-shapes | `U2 L' U' L U' L' U L U L F' L' F` |
| [OLL 37](https://speedcubedb.com/a/3x3/OLL/OLL_37) | Fish shapes | `F R U' R' U' R U R' F'` |
| [OLL 38](https://speedcubedb.com/a/3x3/OLL/OLL_38) | W-shapes | `R U R' U R U' R' U' R' F R F'` |
| [OLL 39](https://speedcubedb.com/a/3x3/OLL/OLL_39) | Lightning bolts | `U L F' L' U' L U F U' L'` |
| [OLL 40](https://speedcubedb.com/a/3x3/OLL/OLL_40) | Lightning bolts | `U R' F R U R' U' F' U R` |
| [OLL 41](https://speedcubedb.com/a/3x3/OLL/OLL_41) | Awkward shapes | `U2 R U R' U R U2' R' F R U R' U' F'` |
| [OLL 42](https://speedcubedb.com/a/3x3/OLL/OLL_42) | Awkward shapes | `R' U' R U' R' U2 R F R U R' U' F'` |
| [OLL 43](https://speedcubedb.com/a/3x3/OLL/OLL_43) | P-shapes | `f' L' U' L U f` |
| [OLL 44](https://speedcubedb.com/a/3x3/OLL/OLL_44) | P-shapes | `f R U R' U' f'` |
| [OLL 45](https://speedcubedb.com/a/3x3/OLL/OLL_45) | T-shapes | `F R U R' U' F'` |
| [OLL 46](https://speedcubedb.com/a/3x3/OLL/OLL_46) | C-shapes | `R' U' R' F R F' U R` |
| [OLL 47](https://speedcubedb.com/a/3x3/OLL/OLL_47) | L-shapes | `F' L' U' L U L' U' L U F` |
| [OLL 48](https://speedcubedb.com/a/3x3/OLL/OLL_48) | L-shapes | `F R U R' U' R U R' U' F'` |
| [OLL 49](https://speedcubedb.com/a/3x3/OLL/OLL_49) | L-shapes | `U2 r U' r2 U r2 U r2 U' r` |
| [OLL 50](https://speedcubedb.com/a/3x3/OLL/OLL_50) | L-shapes | `r' U r2 U' r2' U' r2 U r'` |
| [OLL 51](https://speedcubedb.com/a/3x3/OLL/OLL_51) | I-shapes | `f R U R' U' R U R' U' f'` |
| [OLL 52](https://speedcubedb.com/a/3x3/OLL/OLL_52) | I-shapes | `R U R' U R d' R U' R' F' y'` |
| [OLL 53](https://speedcubedb.com/a/3x3/OLL/OLL_53) | L-shapes | `r' U' R U' R' U R U' R' U2 r` |
| [OLL 54](https://speedcubedb.com/a/3x3/OLL/OLL_54) | L-shapes | `r U R' U R U' R' U R U2 r'` |
| [OLL 55](https://speedcubedb.com/a/3x3/OLL/OLL_55) | I-shapes | `R U2 R2 U' R U' R' U2 F R F'` |
| [OLL 56](https://speedcubedb.com/a/3x3/OLL/OLL_56) | I-shapes | `r U r' U R U' R' U R U' R' r U' r'` |
| [OLL 57](https://speedcubedb.com/a/3x3/OLL/OLL_57) | Corners oriented | `R U R' U' M' U R U' r'` |

## Validation methodology

`oll-patterns.json` is independent of the primary algorithms. It contains the numbered orientation fixtures and binary recognition masks reconstructed from the independent diagrams. Corner positions are UFR, UBR, UBL, UFL; edge positions are UF, UR, UB, UL. The top mask is read back-to-front, left-to-right; side strips are F/R/B/L, each directly viewed. Source top-color yellow matches CubeLab’s yellow. Cubing corner-twist convention runs opposite to the U/F/R face-slot order, which is explicitly modeled and tested against every reference mask.

Validation checks notation, complete required metadata, stable number/ID/group relationships, permutations, matched parity, corner-twist sum mod 3, edge-flip sum mod 2, exact setup/state equality, solved F2L before/after, oriented upper face after, and aligned reference centers. Named orientation classes allow only four AUFs; they do not use PLL permutation equivalence, reflections or corner/edge permutation matching.

An algorithm-independent enumeration constructs 3³ × 2³ = **216 legal orientation states**. Quotienting by the four upper-layer rotations yields **58 classes**, including the solved-orientation skip. The 57 supplied cases cover every remaining class exactly once. No skip is counted as OLL 1–57.

For **every case**, tests apply its algorithm to all 288 legal last-layer permutations (4! × 4! / 2), preserving the same orientation pattern: **16,416 permutation checks**. Each result retains F2L, orients every upper corner and edge, preserves physical legality and parity. AUF correction is also tested at all four orientations. Wrong numbers/groups, illegal orientation sums, bad notation, missing variants, wrong setup and mismatched algorithms are rejected.

The independent geometry fixtures and enumeration reduce dependence on any selected sequence. Both execution paths still use cubing.js for transformations; there is no second solver engine or physical-cube execution test. Common named cases and varied dot, T, slice and wide-move cases are checked in the browser against their stored state, alongside playback, pause/reset/replay and no-autoplay behavior. See the Phase 4A verification report for executed browser results.

## Relationship to 2-look OLL

2-look OLL first orients edges, then corners. A common teaching selection uses three edge-orientation algorithms (dot, line and adjacent-edge/L situations) and seven corner-orientation algorithms; reduced teaching routes may repeat steps. OLL 21–27 describe the seven non-skip, fully edge-oriented corner patterns used in the second stage.

The **first stage is a partial-goal classification**: its algorithms may leave corners in different orientations. It is not three arbitrarily numbered full-OLL cases, and the entire method must not be modeled as merely ten full-OLL entries. A future dedicated family can give edge-orientation cases their own IDs, stage goal and fixtures while reusing the existing family/stage/variant architecture. No dedicated 2-look collection or training mode is implemented now. References: [J Perm beginner OLL](https://jperm.net/algs/2look/oll), [speedcubing.org introduction](https://speedcubing.org/pages/introduction-to-2-look-oll).

## Persistence and limitations

Existing PLL records, independent PLL fixtures and favorite IDs remain intact. Favorite format version 1 now recognizes both `pll-*` and `oll-*` IDs, with no reset or migration. No solve database schema or timer state-machine changes occur. Shape labels are a documented browse taxonomy. Primary algorithms are verified references, not universal speed/fingertrick recommendations. Physical phones, Safari and broad GPU hardware remain outside this automated test environment.

## CFOP reference-color correction

The Phase 4A correction maps U to yellow, D to white, F to green, B to blue, R to red and L to orange for both families. It changes colors only: none of the 21 PLL or 57 OLL algorithms, AUF conventions, piece coordinates or orientation fixtures are rotated or rewritten to compensate. Diagrams use the shared reference palette. The detailed viewer clones and swaps the SDK’s white/yellow sticker materials locally; it does not mutate shared SDK materials or the puzzle model. Render callbacks retain the palette through animation/reset; owned materials are disposed on unmount. This narrow adapter uses the SDK’s experimental 3D-object access API and is covered by browser color regressions. Yellow side stickers have outlines for recognition contrast in light mode.
