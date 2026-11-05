import { beforeAll, expect, it } from "vitest";
import { puzzles } from "cubing/puzzles";
import { Alg } from "cubing/alg";
import type { KPattern, KPuzzle } from "cubing/kpuzzle";
import { pllCases } from "../src/algorithms/data/pll";
import {
  casePattern,
  validateCase,
  topSideStickers,
} from "../src/algorithms/cube";
import reference from "./pll-reference-fixtures.json";
let kp: KPuzzle;
let rotations: string[];
beforeAll(async () => {
  kp = await puzzles["3x3x3"].kpuzzle();
  rotations = [""];
  const seen = new Set([
    JSON.stringify(kp.defaultPattern().patternData.CENTERS.pieces),
  ]);
  for (let i = 0; i < rotations.length; i++)
    for (const move of ["x", "y", "z"]) {
      const alg = rotations[i] + " " + move;
      const key = JSON.stringify(
        kp.defaultPattern().applyAlg(alg).patternData.CENTERS.pieces,
      );
      if (!seen.has(key)) {
        seen.add(key);
        rotations.push(alg);
      }
    }
});
function normalize(p: KPattern) {
  return rotations
    .map((r) => p.applyAlg(r))
    .find((q) => q.patternData.CENTERS.pieces.every((n, i) => n === i))!;
}
function canonical(p: KPattern) {
  const base = normalize(p).experimentalToTransformation()!;
  const values: string[] = [];
  for (let y = 0; y < 4; y++)
    for (let pre = 0; pre < 4; pre++)
      for (let post = 0; post < 4; post++) {
        const t = kp
          .algToTransformation(`y${y || 4} U${pre || 4}`)
          .applyTransformation(base)
          .applyTransformation(
            kp.algToTransformation(`U${post || 4} y${4 - y}`),
          );
        const d = kp.defaultPattern().applyTransformation(t).patternData;
        values.push(JSON.stringify([d.CORNERS.pieces, d.EDGES.pieces]));
      }
  return values.sort()[0];
}
it("contains exactly the 21 named, distinct PLL equivalence classes", () => {
  expect(pllCases).toHaveLength(21);
  expect(new Set(pllCases.map((c) => c.id)).size).toBe(21);
  expect(new Set(pllCases.map((c) => canonical(casePattern(kp, c)))).size).toBe(
    21,
  );
});
it.each(pllCases.map((c) => [c.name, c] as const))(
  "%s matches its permutation fixture, preserves F2L/orientation, and solves",
  (_, entry) => {
    expect(validateCase(kp, entry)).toBe(true);
    expect(entry.references.length).toBeGreaterThanOrEqual(2);
    expect(entry.variants).not.toHaveLength(0);
    const movedCorners = entry.corners.flatMap((piece, position) =>
      piece === position ? [] : [position],
    );
    const edgesFixed = entry.edges.every(
      (piece, position) => piece === position,
    );
    const subgroup = edgesFixed
      ? "Corners only"
      : movedCorners.length === 0
        ? "Edges only"
        : Math.abs(movedCorners[0] - movedCorners[1]) === 2
          ? "Diagonal corner swap"
          : "Adjacent corner swap";
    expect(entry.subgroup).toBe(subgroup);
    const p = casePattern(kp, entry).patternData;
    expect(
      p.CORNERS.orientation.every((n) => n === 0) &&
        p.EDGES.orientation.every((n) => n === 0),
    ).toBe(true);
    expect(p.EDGES.pieces.slice(4)).toEqual([4, 5, 6, 7, 8, 9, 10, 11]);
    expect(p.CORNERS.pieces.slice(4)).toEqual([4, 5, 6, 7]);
    const ref = reference.find((r) => r.name === entry.name)!;
    expect(canonical(casePattern(kp, entry))).toBe(
      canonical(
        kp.defaultPattern().applyTransformation(
          normalize(kp.defaultPattern().applyAlg(new Alg(ref.algorithm)))
            .experimentalToTransformation()!
            .invert(),
        ),
      ),
    );
  },
);
it("rejects mislabeling, incorrect setups and bad notation", () => {
  const entry = pllCases[0];
  expect(() => validateCase(kp, { ...entry, variants: [] })).toThrow();
  expect(() => validateCase(kp, { ...entry, edges: [1, 0, 2, 3] })).toThrow();
  expect(() => validateCase(kp, { ...entry, corners: [0, 0, 2, 3] })).toThrow();
  expect(() =>
    validateCase(kp, {
      ...entry,
      variants: [{ ...entry.variants[0], notation: "NOT A MOVE" }],
    }),
  ).toThrow();
});
it("uses consistent top-view side sticker geometry", () => {
  expect(
    topSideStickers({ corners: [0, 1, 2, 3], edges: [0, 1, 2, 3] }),
  ).toEqual({
    F: ["F", "F", "F"],
    R: ["R", "R", "R"],
    B: ["B", "B", "B"],
    L: ["L", "L", "L"],
  });
  const t = pllCases.find((c) => c.name === "T")!;
  expect(topSideStickers(t).F).toEqual(["F", "F", "R"]);
});
