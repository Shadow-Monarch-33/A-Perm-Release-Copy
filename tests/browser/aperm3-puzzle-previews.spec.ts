import { expect, test, type Page } from "@playwright/test";
import type { TwistyPlayer } from "cubing/twisty";

test.use({ launchOptions: { args: ["--enable-unsafe-swiftshader"] } });

async function selectPuzzle(page: Page, name: string) {
  await page.getByRole("button", { name: /^Select puzzle/ }).click();
  await page.getByRole("option", { name, exact: true }).click();
  await expect(page.getByRole("button", { name: "New scramble" })).toBeEnabled({ timeout: 20000 });
}

const puzzleNames = [
  "2×2×2", "4×4×4", "5×5×5", "6×6×6", "7×7×7", "3×3 BLD", "4×4 BLD", "5×5 BLD",
  "Pyraminx", "Skewb", "Megaminx", "FTO",
];

for (const name of puzzleNames) {
  test(`${name} shows the exact generated state in the clean 3D preview`, async ({ page }) => {
    await page.setViewportSize({ width: 1280, height: 800 });
    await page.goto("/#/solve");
    await selectPuzzle(page, name);
    const preview = page.getByTestId("v3-puzzle-scramble-3d");
    await expect(preview).toHaveAttribute("data-ready", "true", { timeout: 12000 });
    const player = preview.locator("twisty-player");
    const scramble = (await page.getByTestId("v3-scramble-text").innerText()).trim();
    const readPlayer = (alg: string) => player.evaluate(async (node, notation) => {
      const cube = node as TwistyPlayer;
      const pattern = await cube.experimentalModel.currentPattern.get();
      return {
        actualPosition: pattern.isIdentical(pattern.kpuzzle.defaultPattern().applyAlg(notation)),
        startedSolved: pattern.isIdentical(pattern.kpuzzle.defaultPattern()),
        canvas: (await cube.experimentalCurrentCanvases()).some((canvas) => canvas.width > 0 && canvas.height > 0),
        strategy: await cube.experimentalModel.visualizationStrategy.get(),
        chrome: await Promise.all([
          cube.experimentalModel.twistySceneModel.background.get(),
          cube.experimentalModel.twistySceneModel.hintFacelet.get(),
          cube.experimentalModel.controlPanel.get(),
          cube.experimentalModel.viewerLink.get(),
        ]),
      };
    }, alg);
    await expect.poll(() => readPlayer(scramble)).toMatchObject({
      actualPosition: true, startedSolved: false, canvas: true, chrome: ["none", "none", "none", "none"],
    });
    expect((await readPlayer(scramble)).strategy).not.toBe("2D");
    if (name === "6×6×6") {
      await page.getByRole("button", { name: "New scramble" }).click();
      const label = page.getByTestId("v3-scramble-text");
      await expect(label).not.toHaveText(scramble);
      await expect(page.getByRole("button", { name: "New scramble" })).toBeEnabled();
      const refreshed = (await label.innerText()).trim();
      await expect.poll(() => readPlayer(refreshed)).toMatchObject({ actualPosition: true, canvas: true });
    }
    await page.getByRole("button", { name: "Switch to flat 2D net" }).click();
    await expect(preview).toHaveCount(0);
    await expect(page.locator(".v3-living-cube-2d svg")).toBeVisible();
  });
}

test("the long 6×6 scramble occupies the wide desktop strip", async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto("/#/solve");
  await selectPuzzle(page, "6×6×6");
  const notation = page.getByTestId("v3-scramble-text");
  const measurement = await notation.evaluate((node) => {
    const frame = node.closest(".v3-scramble-hero")!;
    const actions = frame.querySelector(".v3-scramble-actions")!.getBoundingClientRect();
    const text = node.getBoundingClientRect();
    return {
      share: text.width / frame.getBoundingClientRect().width,
      lines: Math.round(text.height / parseFloat(getComputedStyle(node).lineHeight)),
      actionsSeparated: text.right < actions.left,
    };
  });
  expect(measurement.share).toBeGreaterThan(.8);
  expect(measurement.lines).toBeLessThanOrEqual(4);
  expect(measurement.actionsSeparated).toBe(true);
});

test("Square-1 stays in 2D and the 6×6 falls back if WebGL is unavailable", async ({ page }) => {
  await page.addInitScript(() => Object.defineProperty(window, "WebGL2RenderingContext", { value: undefined }));
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/#/solve");
  await page.getByRole("button", { name: "Show cube preview" }).click();
  await selectPuzzle(page, "Square-1");
  await expect(page.getByRole("img", { name: "Square-1 scramble preview" })).toBeVisible();
  await expect(page.getByRole("button", { name: "Switch to interactive 3D puzzle" })).toHaveCount(0);
  await selectPuzzle(page, "6×6×6");
  await expect(page.getByText("3D unavailable. Showing 2D.")).toBeVisible();
  await expect(page.getByRole("img", { name: "6×6×6 scramble preview" })).toBeVisible();
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(390);
});

test("Scramble Options explains the starting hold, including draft FTO guidance", async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 800 });
  await page.goto("/#/solve");
  for (const [name, phrase] of [
    ["3×3×3", /white on top.*green in front/i],
    ["Megaminx", /white on top.*green in front/i],
    ["Pyraminx", /yellow on the bottom, green in front/i],
    ["Skewb", /white on top, green at the front-left/i],
    ["Square-1", /smaller middle-slice piece on the left/i],
    ["Clock", /either side.*12 o’clock up/i],
    ["FTO", /white on top, green in front/i],
  ] as const) {
    await selectPuzzle(page, name);
    await page.getByRole("button", { name: "Scramble options" }).click();
    const guide = page.getByTestId("scramble-starting-position");
    await expect(guide).toContainText(phrase);
    if (name === "FTO") await expect(guide.getByRole("link")).toHaveText("January WCA draft");
    await page.getByRole("button", { name: "Close modal" }).click();
  }
});


test("mobile opens 3×3 in 3D, and manual choices stay with their puzzle", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/#/solve");
  const card = page.getByTestId("v3-living-cube");
  await expect(card).toHaveCount(0);
  await page.getByRole("button", { name: "Show cube preview" }).click();
  for (const name of ["3×3×3", "3×3 OH"]) {
    await selectPuzzle(page, name);
    await expect(card.getByTestId("v3-tactile-cube")).toBeVisible();
  }
  await selectPuzzle(page, "3×3×3");
  await page.getByRole("button", { name: "Switch to flat 2D net" }).click();
  await expect(card.getByRole("img", { name: /Scramble cube net/ })).toBeVisible();
  await selectPuzzle(page, "2×2×2");
  await expect(card.getByTestId("v3-puzzle-scramble-3d")).toHaveAttribute("data-ready", "true");
  await selectPuzzle(page, "3×3×3");
  await expect(card.getByRole("img", { name: /Scramble cube net/ })).toBeVisible();
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(390);
});
