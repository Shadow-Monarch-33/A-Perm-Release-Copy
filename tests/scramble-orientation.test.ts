import { describe, expect, it } from "vitest";
import { puzzles } from "cubing/puzzles";
import { getPuzzle, PUZZLES } from "../src/core/events";
import { getScrambleOrientation } from "../src/core/scrambleOrientation";

describe("Solve scramble starting positions", () => {
  it("covers every event without treating a bottom or diagonal as a front face", () => {
    for (const event of PUZZLES) expect(getScrambleOrientation(event.id).text).toBeTruthy();
    expect(getScrambleOrientation("pyram")).toMatchObject({ text: expect.stringMatching(/Yellow on the bottom/), rule: "4d2" });
    expect(getScrambleOrientation("skewb")).toMatchObject({ text: expect.stringMatching(/front-left/), rule: "4d5" });
    expect(getScrambleOrientation("sq1")).toMatchObject({ text: expect.stringMatching(/darker/), rule: "4d3" });
    expect(getScrambleOrientation("clock")).toMatchObject({ text: expect.stringMatching(/12 o’clock up/), rule: "4d4" });
  });

  it("checks the actual cubing.js puzzle geometry before applying any scramble", async () => {
    for (const event of ["222", "333", "444", "555", "666", "777", "minx", "skewb", "pyram", "fto"] as const) {
      const puzzle = puzzles[getPuzzle(event).cubingPuzzleId];
      if (!puzzle.pg) throw new Error(`Expected geometry for ${event}`);
      const geometry = (await puzzle.pg()).get3d();
      const color = (face: string) => geometry.stickers.find((sticker) => sticker.face === geometry.faces.findIndex((f) => f.name === face))?.color;
      expect(color("F"), event).toBe(event === "minx" ? "#008800" : "#44ee00");
      if (event === "pyram") expect(color("D"), event).toBe("#f4f400");
      else expect(color("U"), event).toBe("#ffffff");
    }
  });
});
