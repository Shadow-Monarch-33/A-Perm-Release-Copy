import { expect, it } from "vitest";
import { normalizeFavorites } from "../src/algorithms/favorites";
it("validates favorites independently of bundled content", () => {
  const valid = new Set(["pll-aa", "pll-t"]);
  expect(
    normalizeFavorites(
      { version: 1, caseIds: ["pll-aa", "pll-aa", "missing", 42, "pll-t"] },
      valid,
    ),
  ).toEqual(["pll-aa", "pll-t"]);
  expect(
    normalizeFavorites({ version: 2, caseIds: ["pll-aa"] }, valid),
  ).toEqual([]);
  expect(normalizeFavorites(null, valid)).toEqual([]);
});
