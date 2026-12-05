import { describe, expect, it } from "vitest";
import { PUZZLES } from "../src/core/events";
import { methodsForPuzzle } from "../src/v3/me/profileMethodPresets";

describe("Profile method presets", () => {
  it.each(PUZZLES)("offers unique, nonempty suggestions for $name", ({ id }) => {
    const methods = methodsForPuzzle(id);
    expect(methods.length).toBeGreaterThan(0);
    expect(new Set(methods).size).toBe(methods.length);
    expect(methods.every((method) => method.length <= 32)).toBe(true);
  });

  it("uses 3×3 methods only for regular 3×3 and one-handed", () => {
    for (const { id } of PUZZLES) {
      expect(methodsForPuzzle(id).includes("CFOP")).toBe(id === "333" || id === "333oh");
    }
  });
});
