import { expect, test } from "@playwright/test";

const boundaries = [
  ["cfop", "cross", "oll"],
  ["roux", "sb", "cmll"],
  ["zz", "f2l", "pll"],
  ["lbl", "middle", "yellow-cross"],
] as const;
const workshopBoundaries = [
  ["petrus", "f2l", "cp"],
  ["belt", "belt", "orient"],
  ["lau", "f2l-proper", "ll"],
] as const;

test("Learn adds mini cubes through construction but not the finishing stages", async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 800 });
  await page.emulateMedia({ colorScheme: "dark" });
  const activeBoundaries = process.env.RUN_WORKSHOP_PREVIEW_E2E === "1"
    ? [...boundaries, ...workshopBoundaries]
    : boundaries;
  for (const [method, build, finish] of activeBoundaries) {
    await page.goto(`/#/learn/method/${method}/${build}`);
    const view = page.getByTestId(`v3-method-overview-${method}`);
    const row = view.locator(".v3-stage-example-row.has-cube-preview").first();
    const thumbnail = row.getByTestId("v3-learn-preview-cube");
    await expect(thumbnail, method).toBeVisible();
    await expect(thumbnail.locator('.v3-sticker:not(.is-masked)').first()).toHaveCSS("filter", "saturate(1.13) brightness(1.15)");
    if (await row.getAttribute("aria-pressed") === "false") await row.click();
    await expect(view.getByRole("button", { name: "Play moves", exact: true })).toBeVisible();
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(320);
    await view.getByTestId(`v3-stage-step-${finish}`).click();
    await expect(view.getByTestId("v3-learn-preview-cube")).toHaveCount(0);
  }
});

test("Core cubes are brighter without changing the OLL and PLL tile diagrams", async ({ page }) => {
  await page.emulateMedia({ colorScheme: "dark" });
  await page.goto("/#/learn");
  const core = page.getByRole("region", { name: "Core solving methods" });
  await expect(core.getByTestId("v3-learn-preview-cube")).toHaveCount(4);
  const cube = core.getByTestId("v3-learn-preview-cube").first();
  await expect(cube.locator(".v3-sticker:not(.is-masked)").first()).toHaveCSS("filter", "saturate(1.13) brightness(1.15)");
  await expect(cube.locator(".v3-sticker.is-masked").first()).toHaveCSS("filter", "none");
  for (const set of ["oll", "pll"]) {
    await page.getByTestId(`v3-learn-collection-${set}`).click();
    await expect(page.locator(".v3-case-tile-diagram svg").first()).toBeVisible();
    await expect(page.locator(".v3-case-tile-diagram .v3-learn-cube-preview")).toHaveCount(0);
    await page.goto("/#/learn");
  }
});
