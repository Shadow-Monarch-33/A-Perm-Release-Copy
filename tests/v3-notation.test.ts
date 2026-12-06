import { describe, expect, it } from "vitest";
import { Alg } from "cubing/alg";
import { NOTATION_GROUPS, NOTATION_PATH } from "../src/v3/learn/notation";

function group(id: string) {
  const found = NOTATION_GROUPS.find((g) => g.id === id);
  if (!found) throw new Error(`missing notation group ${id}`);
  return found;
}

describe("Learn cube notation", () => {
  it("lives under the Learn tab", () => {
    expect(NOTATION_PATH).toBe("/learn/notation");
  });

  it("has unique group ids and unique moves within each group", () => {
    const ids = NOTATION_GROUPS.map((g) => g.id);
    expect(new Set(ids).size).toBe(ids.length);
    for (const g of NOTATION_GROUPS) {
      const moves = g.moves.map((item) => item.move);
      expect(new Set(moves).size, g.id).toBe(moves.length);
      expect(g.intro.trim(), g.id).not.toBe("");
    }
  });

  it("only lists moves that are real cube notation", () => {
    for (const g of NOTATION_GROUPS) {
      for (const { move } of g.moves) {
        expect(Alg.fromString(move).toString(), move).toBe(move);
      }
    }
  });

  it("covers every face turn with prime and double", () => {
    const moves = group("faces").moves.map((m) => m.move);
    for (const face of ["R", "L", "U", "D", "F", "B"]) {
      expect(moves).toEqual(expect.arrayContaining([face, `${face}'`, `${face}2`]));
    }
    expect(moves).toHaveLength(18);
  });

  it("covers M, E and S slices with prime and double", () => {
    expect(group("slices").moves.map((m) => m.move)).toEqual([
      "M", "M'", "M2", "E", "E'", "E2", "S", "S'", "S2",
    ]);
  });

  it("covers every wide move with prime and double", () => {
    const moves = group("wide").moves.map((m) => m.move);
    for (const face of ["r", "l", "u", "d", "f", "b"]) {
      expect(moves).toEqual(expect.arrayContaining([face, `${face}'`, `${face}2`]));
    }
    expect(moves).toHaveLength(18);
  });

  it("covers x, y and z rotations with prime and double", () => {
    expect(group("rotations").moves.map((m) => m.move)).toEqual([
      "x", "x'", "x2", "y", "y'", "y2", "z", "z'", "z2",
    ]);
  });
});
