import { expect, test } from "@playwright/test";

for (const viewport of [{ width: 1440, height: 900 }, { width: 320, height: 720 }]) {
  test.describe(`Execution cases at ${viewport.width}px`, () => {
    test.use({ viewport });
    test("F2L is enlarged and COLL shows identical stickers in both formats", async ({ page }) => {
      await page.goto("/#/train/execution?family=f2l");
      const pane = page.getByTestId("v3-exec-case-figure");
      const switcher = page.getByRole("group", { name: "Execution preview format" });
      const to3D = switcher.getByRole("button", { name: "3D" });
      const to2D = switcher.getByRole("button", { name: "2D" });
      await expect(to3D).toHaveAttribute("aria-pressed", "true");
      await to2D.click();
      const f2l = pane.locator("svg.f2l-case-diagram");
      await expect(f2l).toHaveAttribute("viewBox", "41 52 118 128");
      await expect.poll(async () => (await f2l.boundingBox())!.width).toBeGreaterThan(viewport.width > 1000 ? 240 : 54);
      await to3D.click();
      await expect(to3D).toHaveAttribute("aria-pressed", "true");
      await expect(pane.getByTestId("v3-tactile-cube").locator(".v3-sticker")).toHaveCount(54);
      const timer = page.locator(".v3-exec-timer-wrap .timer-area");
      await to2D.focus();
      await page.keyboard.press("Space");
      await expect(to2D).toHaveAttribute("aria-pressed", "true");
      await expect(timer).toHaveAttribute("data-phase", "idle");

      await page.goto("/#/train/execution?family=coll");
      await page.reload();
      await expect(to3D).toHaveAttribute("aria-pressed", "true");
      await to2D.click();
      const net = pane.getByTestId("v3-masked-net-2d");
      await expect(net).toHaveAttribute("data-preset", "coll");
      await expect.poll(async () => (await net.boundingBox())!.width).toBeGreaterThan(viewport.width > 1000 ? 200 : 55);
      const stickers = await net.locator("[data-color]").evaluateAll((nodes) =>
        ["U", "R", "F", "D", "L", "B"].map(face => nodes.filter(n => n.getAttribute("data-face") === face).map(n => n.getAttribute("data-color"))),
      );
      await to3D.click();
      const cube = pane.getByTestId("v3-tactile-cube");
      await expect(cube.locator(".v3-sticker")).toHaveCount(54);
      const colors = await Promise.all(["U", "R", "F", "D", "L", "B"].map(face =>
        cube.locator(`.v3-face-${face} .v3-sticker`).evaluateAll(nodes => nodes.map(n => n.getAttribute("data-color"))),
      ));
      expect(colors).toEqual(stickers);

      const box = (await pane.boundingBox())!;
      const art = (await cube.boundingBox())!;
      expect(art.width).toBeLessThanOrEqual(box.width);
      expect(art.height).toBeLessThanOrEqual(box.height);
      expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(viewport.width);
      const phoneNav = page.locator(".v3-mobile-nav");
      const bottom = (await phoneNav.isVisible()) ? (await phoneNav.boundingBox())!.y : viewport.height;
      const stats = (await page.locator(".v3-exec-stats-block").boundingBox())!;
      expect(stats.y + stats.height).toBeLessThanOrEqual(bottom + 1);
    });
  });
}

test("Execution defaults to 3D and shows larger CMLL, OLL, and PLL diagrams in 2D", async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  for (const family of ["cmll", "oll", "pll"]) {
    await page.goto(`/#/train/execution?family=${family}`);
    await page.reload();
    const figure = page.getByTestId("v3-exec-case-figure");
    await expect(figure).toHaveAttribute("data-view", "3d");
    const preview = page.getByRole("group", { name: "Execution preview format" });
    await preview.getByRole("button", { name: "2D" }).click();
    const diagram = figure.locator("svg");
    await expect.poll(async () => (await diagram.boundingBox())!.width).toBeGreaterThan(235);
  }
});
