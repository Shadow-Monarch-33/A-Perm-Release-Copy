import { describe, expect, it } from "vitest";
import { puzzles } from "cubing/puzzles";
import { randomScrambleForEvent } from "cubing/scramble";
import { readSquare1 } from "../src/core/square1State";
import { validateEventScramble } from "../src/core/scrambleValidation";

const homes = [0,0,1,2,2,3,4,4,5,6,6,7,8,9,9,10,11,11,12,13,13,14,15,15];

describe("Square-1 physical cut model", () => {
  it("handles the first legal slash and a whole corner straddling slot zero", () => {
    expect(readSquare1("/")).toEqual({
      top: [0,0,1,2,2,3,8,9,9,10,11,11],
      bottom: [4,4,5,6,6,7,12,13,13,14,15,15], flipped: true,
    });
    expect(readSquare1("/ /")).toEqual(readSquare1(""));
    expect(readSquare1("(-1,0)").top).toEqual([0,1,2,2,3,4,4,5,6,6,7,0]);
    expect(validateEventScramble("sq1", "(-1,0) /")).toMatchObject({ ok: false, message: /cut through a corner/ });
    // A second impossible slash would appear to undo the first in a non-physical engine.
    expect(() => readSquare1("(-1,0) / /")).toThrow(/cut through a corner/);
    expect(() => readSquare1("(0,0) bad")).toThrow(/notation/);
  });
  it("matches independent KPuzzle states after every prefix of 32 fresh scrambles", async () => {
    const kp = await puzzles.square1.kpuzzle();
    for (let i = 0; i < 32; i++) {
      const alg = (await randomScrambleForEvent("sq1")).toString();
      let prefix = "";
      let pattern = kp.defaultPattern();
      for (const move of alg.match(/\/|\([^)]*\)/g)!) {
        prefix += move + " ";
        pattern = pattern.applyAlg(move);
        const state = readSquare1(prefix);
        expect([...state.top, ...state.bottom], prefix).toEqual(pattern.patternData.WEDGES.pieces.map(id => homes[id]));
        expect(state.flipped, prefix).toBe(pattern.patternData.EQUATOR.orientation[1] === 3);
      }
    }
  }, 30_000);
});
