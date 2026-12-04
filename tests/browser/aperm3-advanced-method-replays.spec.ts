import { expect, test } from "@playwright/test";

for (const [method, stage, moves] of [["mehta", "3qb", 3], ["zb", "zbls", 4], ["waterman", "layer", 4]] as const) {
  test(`${method} plays its checked lesson on the rounded cube and links its sources`, async ({ page }) => {
    await page.setViewportSize({ width: 320, height: 800 });
    await page.goto(`/#/learn/method/${method}/${stage}`);
    const methodPage = page.getByTestId(`v3-method-overview-${method}`);
    const player = methodPage.getByTestId("v3-stage-player");
    const cube = player.getByTestId("v3-tactile-cube");
    await expect(methodPage.getByTestId(`v3-stage-step-${stage}`)).toHaveAttribute("aria-pressed", "true");
    const before = await cube.locator("[data-color]").evaluateAll((nodes) => nodes.map((el) => el.getAttribute("data-color")).join(""));
    await player.getByRole("button", { name: "Play moves" }).click();
    await expect(player.getByRole("status")).toContainText("Playback complete", { timeout: 12000 });
    await expect(player.getByTestId("v3-stage-move-progress")).toHaveAttribute("data-completed", String(moves));
    const after = await cube.locator("[data-color]").evaluateAll((nodes) => nodes.map((el) => el.getAttribute("data-color")).join(""));
    expect(after).not.toBe(before);
    await expect(methodPage.locator(".v3-stage-refs a").first()).toHaveAttribute("href", /^https:\/\//);
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(320);
  });
}
