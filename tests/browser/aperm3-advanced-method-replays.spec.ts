import { expect, test } from "@playwright/test";

test.skip(process.env.RUN_WORKSHOP_PREVIEW_E2E !== "1", "Run against an opt-in workshop development preview.");

for (const [method, stage, moves] of [["mehta", "3qb", 3], ["zb", "zbls", 4], ["waterman", "layer", 4], ["cfce", "cross", 5], ["yruru", "cp-line", 3], ["heise", "match-eo", 1], ["columns", "centers-edges", 4], ["corners", "equator-permutation", 4]] as const) {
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

for (const [method, stages] of [
  ["columns", ["columns", "corners", "centers-edges", "ep"]],
  ["corners", ["first-corners", "remaining-corners", "edges", "cap-orientation", "equator-permutation", "equator-orientation"]],
  ["heise", ["squares", "match-eo", "edges-corners", "3corners"]],
  ["cfce", ["cross", "f2l", "cll", "ell"]],
  ["yruru", ["cp-line", "peo", "eobf", "f2l", "ll"]],
] as const) {
  test(`${method} has a playable 3D cube and a static 2D diagram at every checkpoint`, async ({ page }) => {
    await page.goto(`/#/learn/method/${method}`);
    const methodPage = page.getByTestId(`v3-method-overview-${method}`);
    const player = methodPage.getByTestId("v3-stage-player");
    for (const stage of stages) {
      const step = methodPage.getByTestId(`v3-stage-step-${stage}`);
      await step.click();
      await expect(step).toHaveAttribute("aria-pressed", "true");
      await expect(player.getByRole("button", { name: "Play moves" })).toBeEnabled();
      await player.getByTestId("v3-stage-view-2d").click();
      await expect(player.getByTestId("v3-masked-net-2d")).toBeVisible();
      await expect(player.getByRole("button", { name: "Play moves" })).toHaveCount(0);
      await player.getByTestId("v3-stage-view-3d").click();
      await expect(player.getByRole("button", { name: "Play moves" })).toBeEnabled();
    }
  });
}
