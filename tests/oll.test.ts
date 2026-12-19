import { beforeAll, expect, it } from "vitest";
import { puzzles } from "cubing/puzzles";
import type { KPuzzle } from "cubing/kpuzzle";
import { Alg } from "cubing/alg";
import { ollCases } from "../src/algorithms/data/oll";
import patterns from "../src/algorithms/data/oll-patterns.json";
import {
  casePattern,
  caseStickers,
  orientationClass,
  permutationParity,
  f2lSolved,
  lastLayerOriented,
  validateCase,
} from "../src/algorithms/cube";
let kp: KPuzzle;
beforeAll(async () => {
  kp = await puzzles["3x3x3"].kpuzzle();
});
const rotations = (a: number[]) =>
  Array.from({ length: 4 }, (_, i) => [...a.slice(i), ...a.slice(0, i)]);
function permutations(a: number[]): number[][] {
  return a.length
    ? a.flatMap((v, i) =>
        permutations(a.filter((_, j) => i !== j)).map((rest) => [v, ...rest]),
      )
    : [[]];
}
const perms = permutations([0, 1, 2, 3]);
it("exhaustively covers the 216 legal orientation states, 58 AUF classes, and exactly 57 non-skips", () => {
  const classes = new Set<string>();
  let states = 0;
  for (let a = 0; a < 3; a++)
    for (let b = 0; b < 3; b++)
      for (let c = 0; c < 3; c++)
        for (let e = 0; e < 2; e++)
          for (let f = 0; f < 2; f++)
            for (let g = 0; g < 2; g++) {
              states++;
              classes.add(
                orientationClass(
                  [a, b, c, (9 - a - b - c) % 3],
                  [e, f, g, (e + f + g) % 2],
                ),
              );
            }
  expect(states).toBe(216);
  expect(classes.size).toBe(58);
  classes.delete("00000000");
  expect(ollCases.map((c) => c.number)).toEqual(
    Array.from({ length: 57 }, (_, i) => i + 1),
  );
  expect(new Set(ollCases.map((c) => c.id)).size).toBe(57);
  const actual = new Set(
    ollCases.map((c) =>
      orientationClass(c.cornerOrientation, c.edgeOrientation),
    ),
  );
  expect(actual.size).toBe(57);
  expect(actual).toEqual(classes);
  expect(patterns.cases).toHaveLength(57);
});
it.each(ollCases.map((c) => [c.number, c] as const))(
  "OLL %s matches its independent numbered pattern and orients every legal LL permutation",
  (_, entry) => {
    expect(validateCase(kp, entry)).toBe(true);
    expect(entry.references).toHaveLength(2);
    expect(entry.variants[0].reference.url).toBe("https://jperm.net/algs/oll");
    const start = casePattern(kp, entry);
    expect(f2lSolved(start)).toBe(true);
    expect(lastLayerOriented(start)).toBe(false);
    const result = start.applyAlg(new Alg(entry.variants[0].notation));
    expect(result.isIdentical(kp.defaultPattern().applyAlg("R U R' U' R' F R2 U' R' U' R U R' F'"))).toBe(true);
    expect(f2lSolved(result)).toBe(true);
    expect(lastLayerOriented(result)).toBe(true);
    expect(
      result.experimentalIsSolved({
        ignorePuzzleOrientation: false,
        ignoreCenterOrientation: true,
      }),
    ).toBe(false);
    const fixture = patterns.cases[entry.number - 1];
    const stickers = caseStickers({
      corners: [0, 1, 2, 3],
      edges: [0, 1, 2, 3],
      cornerOrientation: fixture.corners,
      edgeOrientation: fixture.edges,
    });
    expect(
      Object.values(stickers)
        .flat()
        .map((c) => (c === "U" ? "1" : "0"))
        .join(""),
    ).toBe(fixture.mask);
    expect(
      Object.values(caseStickers(entry))
        .flat()
        .map((c) => (c === "U" ? "1" : "0"))
        .join(""),
    ).toBe(fixture.mask);
    const transformation = kp.algToTransformation(entry.variants[0].notation);
    let count = 0;
    for (const corners of perms)
      for (const edges of perms) {
        if (permutationParity(corners) !== permutationParity(edges)) continue;
        count++;
        const p = casePattern(kp, {
          ...entry,
          corners,
          edges,
        }).applyTransformation(transformation);
        expect(f2lSolved(p) && lastLayerOriented(p)).toBe(true);
        const d = p.patternData;
        expect(d.CORNERS.orientation.reduce((a, b) => a + b, 0) % 3).toBe(0);
        expect(d.EDGES.orientation.reduce((a, b) => a + b, 0) % 2).toBe(0);
        expect(permutationParity(d.CORNERS.pieces)).toBe(
          permutationParity(d.EDGES.pieces),
        );
      }
    expect(count).toBe(288);
    for (let shift = 0; shift < 4; shift++) {
      const rotated = start.applyAlg(`U${shift || 4}`);
      const oriented = rotated.applyAlg(
        `U${4 - shift} ` + entry.variants[0].notation,
      );
      expect(f2lSolved(oriented) && lastLayerOriented(oriented)).toBe(true);
      expect(
        orientationClass(
          rotations(entry.cornerOrientation)[shift],
          rotations(entry.edgeOrientation)[shift],
        ),
      ).toBe(orientationClass(entry.cornerOrientation, entry.edgeOrientation));
    }
  },
);
it("rejects mismatched numbers, groups, illegal states, wrong algorithms, missing variants and bad notation", () => {
  const c = ollCases[26];
  expect(c.nickname).toBe("Sune");
  expect(ollCases[25].nickname).toBe("Antisune");
  for (const bad of [
    { ...c, number: 26 },
    { ...c, cornerOrientation: [1, 0, 0, 0] },
    { ...c, edgeOrientation: [1, 0, 0, 0] },
    { ...c, edges: [1, 0, 2, 3] },
    { ...c, variants: [] },
    { ...c, variants: [{ ...c.variants[0], setup: "R" }] },
    { ...c, variants: [{ ...c.variants[0], notation: "NOT A MOVE" }] },
    {
      ...c,
      variants: [
        { ...c.variants[0], notation: ollCases[25].variants[0].notation },
      ],
    },
    { ...c, subgroup: "Dot" as const },
  ])
    expect(() => validateCase(kp, bad)).toThrow();
});
