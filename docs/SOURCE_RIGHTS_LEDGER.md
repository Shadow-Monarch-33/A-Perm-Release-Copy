# Source & Rights Ledger (A Perm V3)

This ledger records provenance, licensing, and UI presentation decisions for shipped algorithm datasets and references. Discretionary editorial links and bylines are omitted from user-facing screens while preserving required legal notices and mathematical provenance.

| Asset / Dataset | Origin & License | UI Disposition | Notes |
| --- | --- | --- | --- |
| Built-in OLL (57 primaries) | Adapted from Tao Yu (`cb95945`) under MIT (`public/licenses/alg-trainer-MIT.txt`) | Editorial links removed from Learn/Train/Practice detail views; MIT notice retained in Legal (`/legal/licenses`) | Geometry cross-checked against explicit sticker fixtures (`tests/oll.test.ts`) |
| Built-in PLL (21 primaries) | Individually selected functional sequences; verified by permutation fixtures (`tests/pll.test.ts`, `tests/pll-reference-fixtures.json`) | Editorial links removed from Learn/Train/Practice detail views | No external site links or copied commentary rendered |
| 2-Look OLL / PLL (`src/algorithms/twoLook.ts`) | Reuses verified OLL/PLL records with partial-goal validation (`tests/two-look.test.ts`) | Stage reference links removed from UI | Preserves stage goals (`eo`, `co`, `cp`, `ep`) |
| Imported collections (`public/algorithms/*.json`) | Modified Logiqx datasets (`24e0b9c`) under GPL-3.0-only (`public/algorithms/LICENSE-Logiqx.txt`) | Editorial links removed from `CaseDetailView`, `CaseDetail`, `Question`, `Execution`, and `imports/runtime.ts` orientation prose | GPL-3.0 license and upstream repo notice preserved in `LegalPage.tsx` and `public/algorithms/LICENSE-Logiqx.txt` |
| Roux CMLL (42 cases) & ZZ / Beginner examples | Built-in cases in `src/algorithms/data/roux.ts` and `beginnerLbl.ts` | Generic Speedsolving Wiki links removed from `MethodOverview` and `CaseDetailView` | Stage-specific cube masks verified in `tests/v3-stage-masks.test.ts` |
| Method overviews (`src/algorithms/data/methods.ts`) | Original summaries | External `method.references` links removed from `MethodOverview.tsx` | Internal method/stage navigation preserved |
| Inspection rules (`src/components/Settings.tsx`) | Independently phrased threshold summary (`8s`/`12s`, `[15.00s, 17.00s) +2`, `>=17.00s DNF`) | External WCA regulations anchor removed from Settings | Non-affiliation disclaimer and Legal links preserved |
| `cubing.js` & cube geometry | MPL-2.0 (`src/core/cubeGeometry.LICENSE`, `public/THIRD_PARTY_NOTICES.txt`) | Notices retained in Legal | Unchanged |
