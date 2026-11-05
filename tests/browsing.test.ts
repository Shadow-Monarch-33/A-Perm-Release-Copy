import { expect, it } from "vitest";
import { algorithmCases } from "../src/algorithms/data/cases";
import { matchesCase, sortCases } from "../src/algorithms/browsing";
import { normalizeFavorites } from "../src/algorithms/favorites";
it.each([
  ["OLL 27", [27]],
  ["27", [27]],
  ["1", [1]],
  ["OLL26", [26]],
  ["Sune", [27]],
  ["Antisune", [26]],
])(
  "resolves %s without cross-family or partial-number matches",
  (query, numbers) => {
    expect(
      algorithmCases
        .filter((c) => matchesCase(c, query as string))
        .map((c) => (c.familyId === "oll" ? c.number : 0)),
    ).toEqual(numbers);
  },
);
it("filters groups/families, sorts numerically or by group, and retains legacy PLL favorites", () => {
  const oll = algorithmCases.filter((c) => c.familyId === "oll");
  expect(algorithmCases.filter((c) => matchesCase(c, "PLL"))).toHaveLength(21);
  expect(algorithmCases.filter((c) => matchesCase(c, "OLL"))).toHaveLength(57);
  expect(oll.filter((c) => matchesCase(c, "Knight-move"))).toHaveLength(4);
  expect(
    sortCases(oll, "number")
      .slice(0, 3)
      .map((c) => c.name),
  ).toEqual(["OLL 1", "OLL 2", "OLL 3"]);
  expect(sortCases(oll, "group")[0].subgroup).toBe("Awkward shapes");
  expect(
    normalizeFavorites(
      { version: 1, caseIds: ["pll-t", "oll-27", "missing"] },
      new Set(algorithmCases.map((c) => c.id)),
    ),
  ).toEqual(["pll-t", "oll-27"]);
});
