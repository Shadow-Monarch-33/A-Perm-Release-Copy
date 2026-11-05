import { KPattern, type KPuzzle } from "cubing/kpuzzle";
import { Alg } from "cubing/alg";
import type { AlgorithmCase } from "./types";
import ollPatterns from "./data/oll-patterns.json";
export function casePattern(kpuzzle: KPuzzle, entry: AlgorithmCase) {
  return new KPattern(kpuzzle, {
    CORNERS: {
      pieces: [...entry.corners, 4, 5, 6, 7],
      orientation: [
        ...(entry.familyId === "oll" ? entry.cornerOrientation : [0, 0, 0, 0]),
        0,
        0,
        0,
        0,
      ],
    },
    EDGES: {
      pieces: [...entry.edges, 4, 5, 6, 7, 8, 9, 10, 11],
      orientation: [
        ...(entry.familyId === "oll" ? entry.edgeOrientation : [0, 0, 0, 0]),
        0,
        0,
        0,
        0,
        0,
        0,
        0,
        0,
      ],
    },
    CENTERS: {
      pieces: [0, 1, 2, 3, 4, 5],
      orientation: Array(6).fill(0),
      orientationMod: Array(6).fill(1),
    },
  });
}
export function orientationClass(corners: number[], edges: number[]) {
  return Array.from({ length: 4 }, (_, i) =>
    [
      ...corners.slice(i),
      ...corners.slice(0, i),
      ...edges.slice(i),
      ...edges.slice(0, i),
    ].join(""),
  ).sort()[0];
}
export function f2lSolved(pattern: KPattern) {
  return ["CORNERS", "EDGES"].every((orbit) => {
    const d = pattern.patternData[orbit];
    return (
      d.pieces.slice(4).every((n, i) => n === i + 4) &&
      d.orientation.slice(4).every((n) => n === 0)
    );
  });
}
export function lastLayerOriented(pattern: KPattern) {
  return ["CORNERS", "EDGES"].every((orbit) =>
    pattern.patternData[orbit].orientation.slice(0, 4).every((n) => n === 0),
  );
}
export function permutationParity(pieces: number[]) {
  let parity = 0;
  for (let i = 0; i < pieces.length; i++)
    for (let j = i + 1; j < pieces.length; j++)
      if (pieces[i] > pieces[j]) parity ^= 1;
  return parity;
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
  if (permutationParity(entry.corners) !== permutationParity(entry.edges))
    throw new Error(`Illegal permutation parity: ${entry.id}`);
  if (entry.familyId === "oll") {
    for (const [values, mod] of [
      [entry.cornerOrientation, 3],
      [entry.edgeOrientation, 2],
    ] as const)
      if (
        values.length !== 4 ||
        values.some((n) => !Number.isInteger(n) || n < 0 || n >= mod) ||
        values.reduce((a, b) => a + b, 0) % mod !== 0
      )
        throw new Error(`Illegal orientation: ${entry.id}`);
    const expected = ollPatterns.cases.find((c) => c.number === entry.number);
    if (
      !expected ||
      entry.id !== `oll-${entry.number}` ||
      entry.name !== `OLL ${entry.number}` ||
      entry.subgroup !== expected.group ||
      orientationClass(entry.cornerOrientation, entry.edgeOrientation) !==
        orientationClass(expected.corners, expected.edges)
    )
      throw new Error(`Numbered OLL pattern mismatch: ${entry.id}`);
  }
  const start = casePattern(kpuzzle, entry);
  for (const variant of entry.variants) {
    const alg = new Alg(variant.notation);
    const setup = new Alg(variant.setup);
    if (!start.isIdentical(kpuzzle.defaultPattern().applyAlg(setup)))
      throw new Error(`Setup mismatch: ${entry.id}`);
    const result = start.applyAlg(alg);
    if (
      !f2lSolved(result) ||
      !lastLayerOriented(result) ||
      !result.patternData.CENTERS.pieces.every((n, i) => n === i)
    )
      throw new Error(`Stage goal not reached: ${entry.id}`);
    if (
      entry.familyId === "pll" &&
      !result.experimentalIsSolved({
        ignorePuzzleOrientation: false,
        ignoreCenterOrientation: true,
      })
    )
      throw new Error(`Does not solve ${entry.id}`);
  }
  return true;
}
type DiagramState = Pick<AlgorithmCase, "corners" | "edges"> & {
  cornerOrientation?: number[];
  edgeOrientation?: number[];
};
// Face slots use U/F/R order; cubing's corner twist runs in the opposite direction.
export function caseStickers(entry: DiagramState) {
  const corners = [
    ["U", "F", "R"],
    ["U", "R", "B"],
    ["U", "B", "L"],
    ["U", "L", "F"],
  ];
  const edges = [
    ["U", "F"],
    ["U", "R"],
    ["U", "B"],
    ["U", "L"],
  ];
  const c = (p: number, slot: number) =>
    corners[entry.corners[p]][(slot + (entry.cornerOrientation?.[p] ?? 0)) % 3];
  const e = (p: number, slot: number) =>
    edges[entry.edges[p]][(slot + (entry.edgeOrientation?.[p] ?? 0)) % 2];
  return {
    U: [
      c(2, 0),
      e(2, 0),
      c(1, 0),
      e(3, 0),
      "U",
      e(1, 0),
      c(3, 0),
      e(0, 0),
      c(0, 0),
    ],
    F: [c(3, 2), e(0, 1), c(0, 1)],
    R: [c(0, 2), e(1, 1), c(1, 1)],
    B: [c(1, 2), e(2, 1), c(2, 1)],
    L: [c(2, 2), e(3, 1), c(3, 1)],
  };
}
export function topSideStickers(entry: DiagramState) {
  const { F, R, B, L } = caseStickers(entry);
  return { F, R, B, L };
}
