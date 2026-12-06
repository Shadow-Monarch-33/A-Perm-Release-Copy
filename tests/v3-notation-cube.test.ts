import { describe, expect, it } from "vitest";
import { stageTurnLayout } from "../src/v3/cube/stagePresets";
import { CUBE_MOVE_LETTERS, hasCube, NOTATION_GROUPS } from "../src/v3/learn/notation";

const ALL_MOVES = NOTATION_GROUPS.flatMap((g) => g.moves.map((m) => m.move));

describe("Learn cube notation 3D cube", () => {
  it("only turns on the cube for letters on the page", () => {
    for (const letter of CUBE_MOVE_LETTERS) expect(ALL_MOVES, letter).toContain(letter);
  });

  it("turns on a letter's prime and double together", () => {
    expect(hasCube("R")).toBe(hasCube("R'"));
    expect(hasCube("R")).toBe(hasCube("R2"));
  });

  it("can animate every move that opens the cube", () => {
    for (const move of ALL_MOVES.filter(hasCube)) {
      const layout = stageTurnLayout(move);
      expect(layout, move).not.toBeNull();
      expect(Math.abs(layout!.degrees), move).toBe(move.endsWith("2") ? 180 : 90);
    }
  });
});
