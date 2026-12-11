import { expect, test } from "@playwright/test";
import { methods } from "../../src/algorithms/data/methods";

const releasedMethods = new Set(["cfop", "roux", "zz", "lbl"]);

for (const width of [1280, 320]) {
  for (const { id, name } of methods) {
    test(`${name} keeps every stage aligned when switching views at ${width}px`, async ({ page }) => {
      test.skip(
        process.env.RUN_WORKSHOP_PREVIEW_E2E !== "1" && !releasedMethods.has(id),
        "Run workshop alignment against the opt-in workshop preview.",
      );
      test.setTimeout(60000);
      await page.setViewportSize({ width, height: 760 });
      await page.goto(`/#/learn/method/${id}`);
      const lesson = page.getByTestId(`v3-method-overview-${id}`);
      const player = lesson.getByTestId("v3-stage-player");
      const steps = lesson.locator(".v3-stage-step");
      const measure = () => lesson.evaluate((el) => [
        el.querySelector(".v3-method-cube-panel"),
        el.querySelector(".v3-stage-view-toggle"),
        el.querySelector(".v3-stage-cube-viewport"),
        el.querySelector(".v3-method-stage-body"),
      ].map((node) => {
        const { x, y, width, height } = node!.getBoundingClientRect();
        return [x, y + el.closest(".v3-main")!.scrollTop, width, height];
      }));
      const twoD = player.getByTestId("v3-stage-view-2d");
      const threeD = player.getByTestId("v3-stage-view-3d");
      await expect(steps.first()).toBeVisible();
      for (let i = 0; i < await steps.count(); i++) {
        await steps.nth(i).dispatchEvent("click");
        await expect(steps.nth(i)).toHaveAttribute("aria-pressed", "true");
        await expect(player.getByTestId("v3-tactile-cube")).toBeVisible();
        const before = await measure();
        await twoD.dispatchEvent("click");
        await expect(player.getByTestId("v3-masked-net-2d")).toBeVisible();
        await expect(player.getByTestId("v3-stage-play-3d")).toHaveCount(0);
        expect(await measure(), `stage ${i + 1}: 3D to 2D`).toEqual(before);
        await threeD.dispatchEvent("click");
        await expect(player.getByTestId("v3-tactile-cube")).toBeVisible();
        expect(await measure(), `stage ${i + 1}: 2D to 3D`).toEqual(before);
      }
      expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(width);
    });
  }
}
