import { readFileSync } from "node:fs";
import { expect, test } from "@playwright/test";
import { puzzles } from "cubing/puzzles";
import { compactCubeNotation } from "../../src/algorithms/compactNotation";
import { algorithmCases } from "../../src/algorithms/data/cases";
import { CMLL_42_CASES } from "../../src/algorithms/data/roux";
import { projectCube } from "../../src/core/cubePreview";
import { buildStagePresetStickers, type StagePresetId } from "../../src/v3/cube/stagePresets";

type Fixture = { id: string; setup: string; notation: string };
function importedCases(family: "f2l" | "coll" | "cmll"): Fixture[] {
  const { cases } = JSON.parse(readFileSync(new URL(`../../public/algorithms/${family}-v1.json`, import.meta.url), "utf8")) as {
    cases: { id: string; variants: { setup: string; notation: string }[] }[];
  };
  return cases.map(c => ({ ...c.variants[0], id: c.id }));
}

const groups: { family: string; preset: StagePresetId; expectedCount: number; cases: Fixture[] }[] = [
  {
    family: "oll", preset: "cfop-oll", expectedCount: 57,
    cases: algorithmCases.filter(c => c.familyId === "oll").map(c => ({ ...c.variants[0], id: c.id })),
  },
  {
    family: "pll", preset: "cfop-pll", expectedCount: 21,
    cases: algorithmCases.filter(c => c.familyId === "pll").map(c => ({ ...c.variants[0], id: c.id })),
  },
  { family: "f2l", preset: "solved", expectedCount: 41, cases: importedCases("f2l") },
  {
    family: "cmll", preset: "roux-cmll", expectedCount: 42,
    cases: CMLL_42_CASES.map(c => ({ id: c.id, setup: c.setup, notation: c.alg })),
  },
  { family: "coll", preset: "coll", expectedCount: 42, cases: importedCases("coll") },
  { family: "cmll", preset: "roux-cmll", expectedCount: 23, cases: importedCases("cmll") },
];

for (const { family, preset, cases, expectedCount } of groups) {
  test(`Execution 3D shows the legal setup for every ${family} case (${expectedCount})`, async ({ page }) => {
    test.setTimeout(80_000);
    expect(cases).toHaveLength(expectedCount);
    const solved = (await puzzles["3x3x3"].kpuzzle()).defaultPattern();
    for (const { id, setup, notation } of cases) {
      const params = new URLSearchParams({ family, case: id });
      await page.goto(`/#/train/execution?${params}`);
      const figure = page.getByTestId("v3-exec-case-figure");
      await expect(figure).toHaveAttribute("data-view", "3d");
      await expect(page.getByTestId("v3-exec-alg")).toHaveText(compactCubeNotation(notation));
      await expect(page.locator(".v3-exec-setup")).toHaveText(compactCubeNotation(setup));
      const fullPattern = solved.applyAlg(setup);
      const full = new Map(projectCube(fullPattern).map(cell => [`${cell.face}:${cell.row}:${cell.col}`, cell.color]));
      const expected = buildStagePresetStickers(preset, { setupAlg: setup }).map(cell =>
        cell.color === "N" ? "N" : full.get(`${cell.face}:${cell.row}:${cell.col}`),
      ).join("");
      expect(expected).toHaveLength(54);
      const read = () => figure.getByTestId("v3-tactile-cube").locator(".v3-sticker").evaluateAll(
        stickers => stickers.map(sticker => sticker.getAttribute("data-color")).join(""),
      );
      await expect.poll(read, { message: `Exact setup stickers for ${id}` }).toBe(expected);
    }
  });
}

test("an imported CMLL link opens the same exercise, and a missing link never loads the first case", async ({ page }) => {
  const item = importedCases("cmll")[0];
  await page.goto(`/#/learn/cmll/${item.id}`);
  await expect(page.getByTestId("v3-case-primary-alg")).toHaveText(compactCubeNotation(item.notation));
  await page.getByTestId("v3-case-train-btn").click();
  await expect(page.getByTestId("v3-exec-alg")).toHaveText(compactCubeNotation(item.notation));
  await expect(page.locator(".v3-exec-setup")).toHaveText(compactCubeNotation(item.setup));
  await page.goto("/#/train/execution?family=cmll&case=unknown-case");
  await expect(page.getByRole("alert")).toContainText("This case isn’t available.");
  await expect(page.getByTestId("v3-exec-case-figure")).toHaveCount(0);
});
