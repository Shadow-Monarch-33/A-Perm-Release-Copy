import { KPattern, type KPuzzle } from "cubing/kpuzzle";
import { Alg } from "cubing/alg";
import type { AlgorithmCase } from "./types";
export function casePattern(kpuzzle: KPuzzle, entry: AlgorithmCase) {
  return new KPattern(kpuzzle, {
    CORNERS: {
      pieces: [...entry.corners, 4, 5, 6, 7],
      orientation: Array(8).fill(0),
    },
    EDGES: {
      pieces: [...entry.edges, 4, 5, 6, 7, 8, 9, 10, 11],
      orientation: Array(12).fill(0),
    },
    CENTERS: {
      pieces: [0, 1, 2, 3, 4, 5],
      orientation: Array(6).fill(0),
      orientationMod: Array(6).fill(1),
    },
  });
}
export function validateCase(kpuzzle: KPuzzle, entry: AlgorithmCase) {
  if (!entry.variants.length) throw new Error(`Missing algorithm: ${entry.id}`);
  for (const orbit of [entry.corners, entry.edges])
    if (
      orbit.length !== 4 ||
      new Set(orbit).size !== 4 ||
      orbit.some((n) => !Number.isInteger(n) || n < 0 || n > 3)
    )
      throw new Error(`Invalid permutation: ${entry.id}`);
  const start = casePattern(kpuzzle, entry);
  for (const variant of entry.variants) {
    const alg = new Alg(variant.notation);
    const setup = new Alg(variant.setup);
    if (!start.isIdentical(kpuzzle.defaultPattern().applyAlg(setup)))
      throw new Error(`Setup mismatch: ${entry.id}`);
    if (
      !start.applyAlg(alg).experimentalIsSolved({
        ignorePuzzleOrientation: false,
        ignoreCenterOrientation: true,
      })
    )
      throw new Error(`Does not solve ${entry.id}`);
  }
  return true;
}
// Cubing's upper positions: UFR, UBR, UBL, UFL; edges UF, UR, UB, UL.
export function topSideStickers(
  entry: Pick<AlgorithmCase, "corners" | "edges">,
) {
  const corners = [
    ["F", "R"],
    ["R", "B"],
    ["B", "L"],
    ["L", "F"],
  ];
  const edges = ["F", "R", "B", "L"];
  return {
    F: [
      corners[entry.corners[3]][1],
      edges[entry.edges[0]],
      corners[entry.corners[0]][0],
    ],
    R: [
      corners[entry.corners[0]][1],
      edges[entry.edges[1]],
      corners[entry.corners[1]][0],
    ],
    B: [
      corners[entry.corners[1]][1],
      edges[entry.edges[2]],
      corners[entry.corners[2]][0],
    ],
    L: [
      corners[entry.corners[2]][1],
      edges[entry.edges[3]],
      corners[entry.corners[3]][0],
    ],
  };
}
