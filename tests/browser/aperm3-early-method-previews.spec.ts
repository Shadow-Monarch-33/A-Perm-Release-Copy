import { expect, test } from "@playwright/test";

test("Core cubes are brighter without changing the OLL and PLL tile diagrams", async ({ page }) => {
  await page.emulateMedia({ colorScheme: "dark" });
  await page.goto("/#/learn");
  const core = page.getByRole("region", { name: "Methods" });
  await expect(core.getByTestId("v3-learn-preview-cube")).toHaveCount(4);
  const cube = core.getByTestId("v3-learn-preview-cube").first();
  await expect(cube.locator(".v3-sticker:not(.is-masked)").first()).toHaveCSS("filter", "saturate(1.13) brightness(1.15)");
  await expect(cube.locator(".v3-sticker.is-masked").first()).toHaveCSS("filter", "none");
  for (const set of ["oll", "pll"]) {
    await page.goto(`/#/learn/${set}`);
    await expect(page.locator(".v3-case-tile-diagram svg").first()).toBeVisible();
    await expect(page.locator(".v3-case-tile-diagram .v3-learn-cube-preview")).toHaveCount(0);
    await page.goto("/#/learn");
  }
});
