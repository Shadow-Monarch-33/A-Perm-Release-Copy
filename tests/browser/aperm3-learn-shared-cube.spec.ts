import { expect, test } from "@playwright/test";

const collections = ["oll", "pll", "2look-oll", "2look-pll", "f2l", "cmll", "coll"];

for (const collection of collections) {
  test(`${collection} keeps one shared cube and its 2D case diagram`, async ({ page }) => {
    await page.setViewportSize({ width: collection === "f2l" ? 320 : 1280, height: 800 });
    await page.goto(`/#/learn/${collection}`);
    const tile = page.locator('button[data-testid^="v3-case-tile-"]').first();
    await expect(tile).toBeVisible();
    await tile.click();

    const panel = page.getByTestId("v3-stage-player");
    const cube = panel.getByTestId("v3-tactile-cube");
    await expect(cube).toBeVisible();
    await expect(cube.locator(".v3-sticker").first()).toHaveCSS("border-radius", "6px");
    await expect(panel.locator("twisty-player")).toHaveCount(0);
    const original = await cube.elementHandle();
    const play = panel.getByRole("button", { name: "Play moves", exact: true });
    await expect(play).toBeEnabled();
    await play.click();
    await expect(panel.getByRole("button", { name: "Pause", exact: true })).toBeVisible();
    expect(await original!.evaluate((el) => el.isConnected)).toBe(true);

    await panel.getByRole("button", { name: "Reset moves" }).click();
    await panel.getByRole("button", { name: "2D View", exact: true }).click();
    await expect(panel.locator(".v3-case-start-diagram svg").first()).toBeVisible();
    await expect(cube).toBeHidden();
    await expect(panel.getByTestId("v3-stage-play-3d")).toHaveCount(0);
    await panel.getByRole("button", { name: "3D Cube", exact: true }).click();
    await expect(cube).toBeVisible();
    expect(await original!.evaluate((el) => el.isConnected)).toBe(true);
    if (collection !== "2look-oll" && collection !== "2look-pll") {
      await expect(page.getByTestId("v3-case-train-btn")).toBeVisible();
    }
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(collection === "f2l" ? 320 : 1280);
  });
}
