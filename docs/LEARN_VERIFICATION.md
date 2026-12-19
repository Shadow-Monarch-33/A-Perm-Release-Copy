# Learn algorithm verification

Learn opens in development and production at `/#/learn` without a query flag. Cube Notation and Layer by Layer are separate from Beginner and Advanced CFOP. Advanced CFOP links to 119 cases across F2L, OLL and PLL. Production loads the guide on demand and keeps legacy workshops and algorithm routes closed.

The broader data audit covers seven case sets with 219 case slots. The 16 two-look slots use some of the same underlying formulas as full OLL and PLL, but their starts and objectives are checked separately. The shipped import packs also hold 661 variants, including alternatives not shown as the canonical move sequence in Learn.

| Case set | Cases checked | What the algorithm must achieve |
| --- | ---: | --- |
| OLL | 57 | Orient the last layer without breaking the first two layers. |
| PLL | 21 | Permute the last layer and finish aligned in the displayed holding frame. |
| 2-look OLL | 10 | Orient edges or corners for the current look; leave the later look unsolved where appropriate. |
| 2-look PLL | 6 | Permute corners for the first look or solve the cube in the edge look. |
| F2L | 41 | Insert the target pair without breaking the cross or other slots. |
| CMLL | 42 | Solve the last-layer corners without breaking the two Roux blocks. |
| COLL | 42 | Solve the last-layer corners, keeping edges oriented and the first two layers solved. |

## What was compared

- The [cubing.js KPuzzle model](https://js.cubing.net/cubing/kpuzzle/) applies each exact setup and formula. Stage prerequisites, independently recorded case identities and relevant final states are checked, not just whether a sequence undoes its own inverse.
- A Perm's 3D renderer uses a separate geometric sticker projector. The catalog regression compares its 54 stickers against KPuzzle's after the setup and every move, including the shipped alternatives.
- The browser regression opens the real Learn details and verifies that each case displays the tested starting state and move sequence. Its opt-in full pass runs every case to the end in the visible 3D player. Time is accelerated only inside the browser tests; live animations still take one second per move.
- Numbered OLL/PLL names, holding orientation and imported data are cross-checked against the references recorded with the data. The repository keeps the [Alg-Trainer OLL source](https://github.com/tao-yu/Alg-Trainer) and [Logiqx import source](https://github.com/Logiqx/cubing-algs) with their notices and provenance. A successful move sequence is not a recommendation about speed or finger tricks.

## Method lessons

The audit checks all 59 displayed formulas in CFOP (5), Roux (11), ZZ (21) and Beginner (22), and all 75 formulas preserved in the 11 Coming soon methods. It also checks 25 additional checkpoints across four continuous worked solves. Each move matches both sticker models; each lesson or checkpoint is checked for the appropriate stage goal. Parked lessons remain unavailable in the standard UI.

## Corrections found

The F2L formula and its 3D setup were valid, but the separate illustration table was not. Thirty of the 41 cases had at least one wrong target sticker (60 target stickers in total). The regenerated diagrams now match the setup on all 1,107 visible sticker positions. The seven case sets did not need move-string changes. In the ZZ lessons, three F2L setup/algorithm pairs were replaced: the separated pair, the connected pair, and the edge-in-slot case. The originals could solve their own setups, but those setups did not show the situations described.

Corrected the CFOP cross sample’s mislabeled edge positions, the [ZZ edge-orientation](https://www.youtube.com/watch?v=7SzFNhs_ZRE) rules and counting examples, and Beginner cues for Chameleon, headlight placement, and the Ua/Ub directions. Beginner now shows each formula’s actual setup before playing it, including the last-layer examples that previously started from a generic cube. The Beginner last layer was cross-checked with [J Perm’s two-look OLL](https://jperm.net/algs/2lookoll) and [two-look PLL](https://jperm.net/algs/2lookpll).

The Learn and Train displays remove adjacent turns of the same layer that cancel or combine (for example, U' U disappears and U U becomes U2). The suite checks that every compact sequence is the same full cube transformation as its original. Source data remains unchanged by display formatting.

## Re-run

```sh
npm test
RUN_FULL_CUBE_BROWSER_AUDIT=1 PLAYWRIGHT_BASE_URL=http://127.0.0.1:6152 \
  npm run test:browser -- tests/browser/aperm3-catalog-replay-audit.spec.ts --fully-parallel
```
