import { expect, test } from "@playwright/test";

test("pointer controls return Space to the Solve timer, but focused buttons keep keyboard activation", async ({ page, context }) => {
  await context.grantPermissions(["clipboard-read", "clipboard-write"]);
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto("/#/solve");
  const timer = page.locator("#timer");
  const copy = page.getByRole("button", { name: "Copy scramble" });
  await expect(timer).toHaveAttribute("data-timer-ready", "true");
  await copy.focus();
  await page.keyboard.press("Space");
  await expect(page.getByRole("button", { name: "Scramble copied" })).toBeFocused();
  await expect(timer).toHaveAttribute("data-phase", "idle");
  await page.getByRole("button", { name: /Copy scramble|Scramble copied/ }).click();
  await expect(timer).toBeFocused();

  const toggle = page.getByRole("button", { name: "Switch to flat 2D net" });
  await toggle.click();
  await expect(timer).toBeFocused();
  await page.getByRole("button", { name: /Select puzzle/ }).click();
  await page.getByRole("option", { name: "2×2×2", exact: true }).click();
  await expect(timer).toBeFocused();
  await expect(timer).toHaveAttribute("data-timer-ready", "true");

  await page.keyboard.down("Control");
  await page.keyboard.press("Space");
  await page.keyboard.up("Control");
  await expect(timer).toHaveAttribute("data-phase", "idle");

  await page.keyboard.down("Space");
  await expect(timer).toHaveAttribute("data-phase", "ready");
  await page.keyboard.press("Enter");
  await expect(timer).toHaveAttribute("data-phase", "ready");
  await page.keyboard.up("Space");
  await expect(timer).toHaveAttribute("data-phase", "running");
  await page.keyboard.press("Space");
  await expect(timer).toHaveAttribute("data-phase", "stopped");
  await expect(page.getByTestId("v3-open-history-btn")).toHaveAccessibleName("Solve History (1 solves)");

  await page.keyboard.down("Space");
  await expect(timer).toHaveAttribute("data-phase", "ready");
  await page.keyboard.up("Space");
  await expect(timer).toHaveAttribute("data-phase", "running");
  await page.keyboard.press("Escape");
  await expect(timer).toHaveAttribute("data-phase", "stopped");
  await expect(page.getByTestId("timer-digits")).toContainText("DNF");
  await expect(page.getByTestId("v3-open-history-btn")).toHaveAccessibleName("Solve History (2 solves)");
});

for (const [width, height] of [[1440, 900], [1024, 650], [820, 740], [390, 844], [320, 640]]) {
  test(`scramble and timer use the available screen at ${width}×${height}`, async ({ page }) => {
    await page.setViewportSize({ width, height });
    await page.goto("/#/solve");
    await expect(page.locator("#timer")).toHaveAttribute("data-timer-ready", "true");
    const context = (await page.getByTestId("v3-solve-context").boundingBox())!;
    const strip = (await page.getByRole("region", { name: "Current scramble" }).boundingBox())!;
    const notation = (await page.getByTestId("v3-scramble-text").boundingBox())!;
    const digits = (await page.getByTestId("timer-digits").boundingBox())!;
    const bottom = width < 768 ? (await page.locator(".v3-mobile-nav").boundingBox())!.y : height;

    expect(strip.y - context.y - context.height).toBeLessThanOrEqual(12);
    expect(strip.width).toBeCloseTo(context.width, 0);
    expect(notation.width / strip.width).toBeGreaterThan(.78);
    expect(digits.y + digits.height).toBeLessThan(bottom);
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(width);
    if (width >= 768) {
      const preview = (await page.getByRole("complementary", { name: "Scramble cube state" }).boundingBox())!;
      expect(digits.x + digits.width).toBeLessThan(preview.x);
      expect(preview.y + preview.height).toBeLessThan(bottom);
    }
  });
}

test("normal and long scrambles retain at least a 16px font on a narrow phone", async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 640 });
  await page.goto("/#/solve");
  const timer = page.locator("#timer");
  const scramble = page.getByTestId("v3-scramble-text");
  await expect(timer).toHaveAttribute("data-timer-ready", "true");
  const metrics = () => scramble.evaluate(e => ({
    size: parseFloat(getComputedStyle(e).fontSize),
    clipped: e.scrollWidth > e.clientWidth || e.scrollHeight > e.clientHeight,
  }));
  expect(await metrics()).toEqual({ size: 16, clipped: false });
  await page.getByRole("button", { name: /Select puzzle/ }).click();
  await page.getByRole("option", { name: "7×7×7", exact: true }).click();
  await expect(scramble).not.toHaveText("Generating scramble…");
  await expect(timer).toHaveAttribute("data-timer-ready", "true");
  expect(await metrics()).toEqual({ size: 16, clipped: false });
});
