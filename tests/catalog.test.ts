import { expect, it } from "vitest";
import { methods } from "../src/algorithms/data/methods";
import { families } from "../src/algorithms/data/families";
import { algorithmCases } from "../src/algorithms/data/cases";
import { pllCases } from "../src/algorithms/data/pll";
it("has stable unique method/stage/family relationships and honest coverage", () => {
  expect(pllCases).toHaveLength(21);
  expect(algorithmCases).toHaveLength(78);
  expect(methods).toHaveLength(15);
  expect(new Set(methods.map((m) => m.id)).size).toBe(15);
  const ids = methods.flatMap((m) => m.stages.map((s) => s.id));
  expect(new Set(ids).size).toBe(ids.length);
  for (const m of methods) {
    expect(m.references.length).toBeGreaterThan(0);
    expect(m.stages.length).toBeGreaterThan(0);
    for (const r of m.references)
      expect(new URL(r.url).protocol).toBe("https:");
    for (const id of m.variantFamilyIds ?? [])
      expect(families.some((f) => f.id === id)).toBe(true);
    for (const s of m.stages)
      for (const id of s.familyIds)
        expect(families.some((f) => f.id === id)).toBe(true);
  }
  for (const f of families) {
    for (const id of f.caseIds)
      expect(
        algorithmCases.some((c) => c.id === id && c.familyId === f.id),
      ).toBe(true);
    if (f.availability === "documented") expect(f.caseIds).toEqual([]);
    else expect(f.caseIds).toHaveLength(f.id === "pll" ? 21 : 57);
  }
  expect(
    methods.find((m) => m.id === "cfop")?.stages.map((s) => s.name),
  ).toEqual(["Cross", "F2L", "OLL", "PLL"]);
  expect(
    methods.find((m) => m.id === "cfce")?.stages.map((s) => s.name),
  ).toEqual(["Cross", "F2L", "CLL", "ELL"]);
});
