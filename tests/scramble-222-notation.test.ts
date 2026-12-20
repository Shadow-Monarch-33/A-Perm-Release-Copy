import { describe, expect, it } from "vitest";
import { puzzles } from "cubing/puzzles";
import { randomScrambleForEvent } from "cubing/scramble";
import { createDefinition, dailyDefinition } from "../src/challenges/generation";
import { generateScramble } from "../src/core/scramble";
import { normalize222Scramble } from "../src/core/scramble222";
import { generateServerScramble } from "../worker/src/scrambles";

const legal = /^(?:[RUF][2']?)(?: [RUF][2']?)*$/;

describe("2×2 generated scramble notation", () => {
  it("reorients opposite-face turns without changing the scramble up to rotation", async () => {
    const puzzle = await puzzles["2x2x2"].kpuzzle();
    const rotations = [puzzle.identityTransformation()];
    for (const rotation of rotations) {
      for (const axis of ["x", "y", "z"]) {
        const next = rotation.applyTransformation(puzzle.moveToTransformation(axis));
        if (!rotations.some(value => value.isIdentical(next))) rotations.push(next);
      }
    }
    expect(rotations).toHaveLength(24);
    const inputs = ["R U2 F'", "L", "D2", "B'", "F2 L' U' L F R' U' L' U' L' U'", "B D2 R F' U2 L B2 D'"];
    for (let i = 0; i < 32; i++) inputs.push(String(await randomScrambleForEvent("222")));
    for (const input of inputs) {
      const output = normalize222Scramble(input);
      expect(output, input).toMatch(legal);
      const normalized = puzzle.algToTransformation(output);
      const original = puzzle.algToTransformation(input);
      expect(rotations.some(rotation => normalized.applyTransformation(rotation).isIdentical(original)), input).toBe(true);
    }
  });

  it("uses R/U/F in Solve, fresh challenges, daily challenges and Battle", async () => {
    const fresh = await createDefinition("negative-split", "222");
    const daily = dailyDefinition("222", "2026-12-20");
    expect(dailyDefinition("222", "2026-12-20")).toEqual(daily);
    expect(daily.id).toBe("daily-v2-222-2026-12-20");
    for (const scramble of [await generateScramble("222"), ...fresh.scrambles, ...daily.scrambles, generateServerScramble("222")]) {
      expect(scramble).toMatch(legal);
    }
  });
});
