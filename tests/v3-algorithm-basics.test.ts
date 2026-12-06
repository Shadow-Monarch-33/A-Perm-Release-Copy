import { describe, expect, it } from "vitest";
import { Alg } from "cubing/alg";
import { cube3x3x3 } from "cubing/puzzles";
import { stageTurnLayout } from "../src/v3/cube/stagePresets";
import { ALGORITHM_BASICS_PATH, BASIC_ALGS, algMoves } from "../src/v3/learn/algorithmBasics";

async function solvedAfter(alg: string) {
  const kpuzzle = await cube3x3x3.kpuzzle();
  return kpuzzle.defaultPattern().applyAlg(alg);
}

/** How many times you repeat the alg before the cube is solved again. */
async function order(alg: string): Promise<number> {
  const kpuzzle = await cube3x3x3.kpuzzle();
  const solved = kpuzzle.defaultPattern();
  let pattern = solved;
  for (let n = 1; n <= 1260; n++) {
    pattern = pattern.applyAlg(alg);
    if (pattern.experimentalIsSolved({ ignorePuzzleOrientation: false, ignoreCenterOrientation: true })) return n;
  }
  return -1;
}

/** Known "order" of each alg, checked against the real cube model. */
const ORDERS: Record<string, number> = {
  "sexy": 6,
  "inverse-sexy": 6,
  "left-sexy": 6,
  "sledgehammer": 6,
  "hedgeslammer": 6,
  "insert": 4,
  "insert-prime": 4,
  "wide-sexy": 12,
  "f-sexy": 6,
  "sune": 6,
  "anti-sune": 6,
};

/** Pairs where the first alg undoes the second. */
const INVERSES: readonly [string, string][] = [
  ["inverse-sexy", "sexy"],
  ["hedgeslammer", "sledgehammer"],
  ["anti-sune", "sune"],
];

describe("Learn algorithm basics", () => {
  it("lives under the Learn tab", () => {
    expect(ALGORITHM_BASICS_PATH).toBe("/learn/algorithm-basics");
  });

  it("splits algs into moves", () => {
    expect(algMoves("  R U  R' U' ")).toEqual(["R", "U", "R'", "U'"]);
  });

  it("has unique ids, names and text", () => {
    expect(new Set(BASIC_ALGS.map((a) => a.id)).size).toBe(BASIC_ALGS.length);
    for (const a of BASIC_ALGS) {
      expect(a.name.trim(), a.id).not.toBe("");
      expect(a.about.trim(), a.id).not.toBe("");
    }
  });

  it("only uses moves the 3D cube can play, written in standard notation", () => {
    for (const a of BASIC_ALGS) {
      expect(new Alg(a.alg).toString(), a.id).toBe(a.alg);
      for (const move of algMoves(a.alg)) expect(stageTurnLayout(move), `${a.id} ${move}`).not.toBeNull();
    }
  });

  it("leaves the cube scrambled (no alg is a no-op)", async () => {
    for (const a of BASIC_ALGS) {
      const after = await solvedAfter(a.alg);
      expect(after.experimentalIsSolved({ ignorePuzzleOrientation: false, ignoreCenterOrientation: true }), a.id).toBe(false);
    }
  });

  it("repeats back to solved after the known number of times", async () => {
    for (const a of BASIC_ALGS) {
      expect(ORDERS[a.id], `add the order for ${a.id}`).toBeDefined();
      expect(await order(a.alg), a.id).toBe(ORDERS[a.id]);
    }
  });

  it("undoes its partner when it says it is the backwards version", async () => {
    const byId = new Map(BASIC_ALGS.map((a) => [a.id, a.alg]));
    for (const [backwards, forwards] of INVERSES) {
      const a = byId.get(backwards);
      const b = byId.get(forwards);
      if (!a || !b) continue;
      const after = (await solvedAfter(b)).applyAlg(a);
      expect(after.experimentalIsSolved({ ignorePuzzleOrientation: false, ignoreCenterOrientation: true }), backwards).toBe(true);
    }
  });
});
