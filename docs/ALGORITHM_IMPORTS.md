# Batch algorithm imports

Run `npm run import:fetch` once to fetch the exact reviewed source revisions, then `npm run import:algs`. No downloaded JavaScript/TypeScript executes. A TypeScript syntax-tree reader accepts literals only; unsupported expressions are unavailable to adapters. The importer uses the existing installed esbuild for its Node CLI, without adding packages. `data/imports/source-lock.json` pins input file hashes. Re-running on these inputs produces byte-identical output; timestamps are omitted.

Sources and license decisions: [source review](../data/imports/SOURCE_REVIEW.md), [pinned revisions](../data/imports/sources.json). GPL-3.0 imported data is kept separately in `public/algorithms/`, with its full notice; existing reference records and the app's licensing are not overwritten. Source download scripts write only reviewed paths below work/bulk. The importer writes fixed output paths and never touches browser solve/favorite/practice storage.

## Actual coverage

| Family | Accepted source cases | Accepted variants | Unresolved cases | Rejected variants |
|---|---:|---:|---:|---:|
| F2L · FR slot |36|201|6|2|
| CMLL |23|47|20|13|
| COLL |40|95|3|6|
| OLL alternatives |56|182|1|6|
| PLL alternatives |21|72|1|0|

**612 imported variants**, 101 new source cases and alternatives for 77 existing cases. Source skip rows and unsupported configurations are not presented as usable cases. Full existing OLL 57 and PLL 21 remain unchanged. Exact duplicates are excluded; transformation-equivalent but distinct execution sequences are retained and reported separately. IDs use source case identity plus a stable notation hash, not array position.

[Manifest](../data/imports/manifest.json) contains accepted, unresolved, rejected, duplicate and equivalent counts/reasons. Unresolved case counts and rejected variant counts are different units. Unsupported/non-cleared families are listed in the source review rather than assigned fabricated counts. `mechanically-validated`, `independently-cross-checked`, `unresolved` and `rejected` are distinct statuses; only cross-checked records from this batch enter the public artifact. No mechanical-only record is promoted automatically.

## Correctness domain

`src/imports/validation.ts` uses cubing.js transformations. It explicitly normalizes net center frames (24 rigid orientations) and searches four holding AUFs and final AUFs. Original source notation is preserved separately; displayed notation includes verified alignment/frame restoration. No mirrored or allegedly faster variants are invented.

- F2L: fixed FR target pair; D cross and other three slots intact before/after. The FR corner/edge location and orientation match the same numbered case in Moishy's source. Other slot angles are rejected if they do not meet this fixed-frame contract.
- CMLL: both Roux blocks fixed; DF/DB and other M-slice edges are allowed to move. All four upper corners solved at completion, allowing explicitly included AUF. The corner signature appears in a separate Tao CMLL collection.
- COLL: F2L and edge orientation preserved; all upper corners solved, edges may remain permuted. Separate Tao COLL signatures identify the cases; already-oriented corner cases additionally reuse the existing independently checked T/Y/A PLL fixtures.
- OLL/PLL alternatives: fixed existing independently checked case state and ID; the selected alternative must meet the original family goal from that exact state. The existing primary algorithm/setup and fixtures remain untouched.

Saved fixture signatures are in `data/imports/fixtures.json`; source file hashes are in the manifest. Tests rerun all 612 results and add two irrelevant LL edge permutations to each of the 358 new-family variants. This is not exhaustive all-state validation or a second simulator. Unsupported families cannot enter through a generic "solves inverse" fallback.

## Interface and data safety

Algorithms → CFOP → F2L; Roux → CMLL; ZZ → last-layer corners → COLL. Each shows the actual partial coverage, with lightweight exact cube-net previews. Case details reuse the existing single lazy viewer, Copy and previous/next controls. One native Alternatives selector changes notation/setup/player together; no stacked algorithm lists or preferred-algorithm system is added. Original OLL/PLL details load alternatives by family only after opening a case. Two-look partial-stage details retain their established algorithms and setups.

Original Practice remains on the same 78 reference cases and primary variants. New case favorites have a separate namespace, preserving old full-library favorites without filtering away unknown imported IDs. Static JSON loads only when its family is requested; the Timer does not fetch it. Failed new collection loads show Retry; failed optional alternatives leave the original verified algorithm available.
