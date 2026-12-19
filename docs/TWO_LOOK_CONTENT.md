# A Perm — two-look last-layer references

Phase 4B adds two CFOP learning variants, each with two real stages. All 16 roles retain their case IDs. OLL 2, 44 and 23 keep the original beginner sequences and setups when the full primary differs. Full OLL remains 57 and full PLL remains 21. The reference color frame remains yellow U, white D, green F, blue B, red R, orange L.

## Coverage and shared records

| Procedure / stage | Case / recognition | Shared reference |
| --- | --- | --- |
| 2-look OLL / orient edges | Dot: no U edges oriented | OLL 2 |
| 2-look OLL / orient edges | Line: opposite U edges oriented | OLL 45 |
| 2-look OLL / orient edges | L-shape: adjacent U edges oriented | OLL 44 |
| 2-look OLL / orient corners | H | OLL 21 |
| 2-look OLL / orient corners | Pi | OLL 22 |
| 2-look OLL / orient corners | U / Headlights | OLL 23 |
| 2-look OLL / orient corners | T | OLL 24 |
| 2-look OLL / orient corners | L / Bowtie | OLL 25 |
| 2-look OLL / orient corners | Antisune | OLL 26 |
| 2-look OLL / orient corners | Sune | OLL 27 |
| 2-look PLL / permute corners | Adjacent swap / headlights | T-perm |
| 2-look PLL / permute corners | Diagonal swap / no headlights | Y-perm |
| 2-look PLL / permute edges | Ua, Ub, H, Z | Existing Ua, Ub, H, Z PLL records |

Teaching the beginner OLL 2/44/45 sequences does not make edge orientation a subset of three full-OLL cases. The stage's domain ignores corner orientation. Those same sequences work across all legal corner orientations and LL permutations with the documented edge holding pattern. A dot is handled by one concatenated sequence containing both standard edge blocks; no requirement that its corners finish oriented is imposed.

## Preconditions and success

- **EO:** F2L solved. Success is all four U edges oriented, with legal corner orientation/permutation allowed to remain. Skip when the cross is already oriented.
- **CO:** F2L solved and all U edges oriented. Success is all corners oriented too; permutation may remain. Skip when the entire U face is oriented.
- **CP:** F2L solved and last layer oriented. Success is corners positioned relative to one another, allowing a common U-layer adjustment (AUF). Edges may change and remain unsolved. Skip when corners are already positioned relative to one another. Align corners to side centers with AUF before the next stage.
- **EP:** F2L solved, last layer oriented, corners positioned up to AUF. Align corners, identify the edge cycle relative to corners, apply any holding AUF, execute Ua/Ub/H/Z and restore alignment with final AUF. Success is a solved cube. A solved cube up to U adjustment is an algorithm skip, with AUF still required.

The app is a reference library, not a solve wizard. It explains skips and holding conventions, but does not scan a user's physical cube or automatically choose a case. The deterministic recognizer used in validation chooses cases from fixtures, never by trial-executing candidate algorithms until one solves.

## Orientation, geometry and representative setups

Corners use UFR, UBR, UBL, UFL; edges use UF, UR, UB, UL. Front is at the bottom of every top-view diagram. EO line is horizontal (UR/UL oriented). The selected wide-front L algorithm holds oriented edges at UF/UR. This holding convention differs from tutorials that use a back-left L and a different sequence; the diagram, notation and fixture agree here. Lowercase `f` turns two front layers.

T-perm's matching corner side stickers (headlights) are on the left. Y-perm has no headlights. CP/EP are checked modulo cyclic AUF; after CP, aligning corners to their centers separates holding adjustments from the remaining edge cycle. Corner-orientation names are teaching aliases; authoritative OLL numbers remain 21–27. Leading U turns in the existing primary algorithms remain included.

Lightweight diagrams project real piece states. EO mutes irrelevant corner stickers; CP mutes irrelevant side-edge stickers. These are recognition masks, not invented cube colors. The selected 3D player always shows the full actual state. EO example setups prepend the existing Sune sequence before the inverse EO sequence, so playback leaves corners unoriented. Adjacent corners use the canonical T setup and finish solved. Prepending H to inverse T would show F instead. Diagonal corners retain H before inverse Y so playback leaves an edge permutation. CO and EP reuse the established setups. No full dataset record or notation is modified.

## Independent verification

`src/algorithms/data/two-look-fixtures.ts` independently defines edge patterns and CP/EP permutations. EO geometry was cross-checked against the three J Perm edge diagrams and the standard edge-count/adjacency definitions. CO reuses the independent numbered `oll-patterns.json` fixtures. CP and EP reuse the independently checked Phase 3 permutations and second-reference suite. Every role checks exact setup equality, prerequisite, independent case classification and its actual partial/final goal.

The legal F2L-solved domain has 27 corner orientations × 8 edge orientations = **216 orientation vectors**, and 24 corner permutations × 12 parity-compatible edge permutations = **288 permutation pairs**.

- Two-look OLL tests enumerate **all 62,208 combinations (216 × 288)**. They identify EO from independently defined patterns plus holding AUF, execute it, identify CO from independent OLL 21–27 fixtures, execute it, and assert oriented LL plus solved F2L. All non-skips and skips occur.
- Two-look PLL tests enumerate **all 288 oriented permutation pairs**, each under four additional starting AUFs: **1,152 executions**, with 288 distinct states rather than 1,152 distinct states. They recognize CP from independent permutation geometry, execute T/Y, assert partial success, align corners, recognize EP, execute U/H/Z and apply final AUF. Every result is solved. CP/EP skips occur.
- Negative tests reject failed prerequisites, illegal twist/flip sums, parity mismatch, broken F2L, absent records, incorrect states and incorrect algorithms. Actual side geometry checks headlights and dot/line/L recognition.
- Original 57 OLL and 21 PLL tests remain, including 16,416 full-OLL permutation checks and independent number/class fixtures. No old test is replaced or weakened.

All transformations still use cubing.js. Enumeration is exhaustive for the specified, fixed-center, F2L-solved cubie domain; it is not independent solver-engine verification, physical execution, training accuracy or arbitrary scrambled-cube coverage. Floating center orientation is ignored as on an ordinary non-picture 3×3.

## Sources and licensing

- [J Perm 2-look OLL](https://jperm.net/algs/2look/oll): stages, edge sequences and holding geometry; seven corner teaching names.
- [J Perm 2-look PLL](https://jperm.net/algs/2look/pll) and [last-layer guide](https://jperm.net/3x3/cfop/ll): two corner/four edge structure. Teaching variants differ; A Perm consistently selects T/Y, which the [Speedsolving 2-look PLL reference](https://www.speedsolving.com/wiki/index.php/2-Look_PLL) lists among valid alternatives.
- [Speedsolving 2-look OLL](https://www.speedsolving.com/wiki/index.php/2-Look_OLL): independent stage definitions, corner cases and partial edge goal.
- [Existing OLL provenance](OLL_CONTENT.md) and [PLL/method provenance](ALGORITHM_CONTENT.md): every underlying case retains its original source. OLL records remain adapted from Tao Yu's pinned MIT-licensed Alg-Trainer revision; its required notice is unchanged. PLL references retain independent named-case checks. Existing cubing.js MPL notice remains.

Only functional sequences already bundled are reused. No third-party diagrams, images, renderer code, website prose or bulk proprietary data are imported. No new dependencies or runtime external service is introduced. Browser favorites use the original case IDs, so a star set in a two-look route is the same star in the full collection. No migration or reset is needed.
