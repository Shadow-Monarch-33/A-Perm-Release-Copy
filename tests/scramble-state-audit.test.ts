import { describe, expect, it } from "vitest";
import { puzzles } from "cubing/puzzles";
import { randomScrambleForEvent } from "cubing/scramble";
import { setSearchDebug } from "cubing/search";
import { PUZZLES } from "../src/core/events";
import { generateScramble } from "../src/core/scramble";
import { validateScrambleForEvent } from "../src/core/officialScrambleImport";

setSearchDebug({ logPerf: false, scramblePrefetchLevel: "none" });

describe("live scramble → exact puzzle KPuzzle", () => {
  it.each(PUZZLES.map(event => [event.id, event.cubingPuzzleId] as const))("%s validates every sampled notation and reaches a non-solved puzzle state", async (event,puzzleId) => {
    const kp = await puzzles[puzzleId].kpuzzle();
    const solved = kp.defaultPattern();
    // Test the exact app entry point, not a replacement RNG or a mocked worker.
    for (let sample = 0; sample < 5; sample++) {
      const notation = await generateScramble(event);
      expect(validateScrambleForEvent(notation,event),notation).toBe(true);
      const transformation = kp.algToTransformation(notation);
      expect(solved.applyTransformation(transformation).isIdentical(solved),notation).toBe(false);
      expect(solved.applyTransformation(transformation).applyTransformation(transformation.invert()).isIdentical(solved)).toBe(true);
    }
  }, 45_000);

  it("checks upstream Fewest Moves bookends; the event isn't yet enabled in the app", async () => {
    const alg = (await randomScrambleForEvent("333fm")).toString();
    const kp = await puzzles["3x3x3"].kpuzzle();
    expect(alg).toMatch(/^R' U' F .+ R' U' F$/);
    expect(kp.defaultPattern().applyAlg(alg).isIdentical(kp.defaultPattern())).toBe(false);
  }, 45_000);
});
