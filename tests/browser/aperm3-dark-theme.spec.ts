import { expect, test } from "@playwright/test";

function luminance(rgb: string) {
  const channels = rgb.match(/[\d.]+/g)!.slice(0, 3).map((value) => {
    const s = Number(value) / 255;
    return s <= 0.04045 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * channels[0] + 0.7152 * channels[1] + 0.0722 * channels[2];
}

test("V3 dark theme separates graphite surfaces and readable controls from selected states", async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 800 });
  await page.emulateMedia({ colorScheme: "light", reducedMotion: "reduce" });
  await page.goto("/#/solve");
  const root = page.locator("html");
  const main = page.locator(".v3-main");
  const light = await main.evaluate((el) => getComputedStyle(el).backgroundColor);
  const theme = page.getByTestId("v3-theme-toggle");
  await theme.click();
  await expect(root).toHaveAttribute("data-theme", "dark");
  await expect(main).toHaveCSS("background-color", "rgb(17, 19, 21)");
  await expect(page.locator(".v3-scramble-hero")).toHaveCSS("background-color", "rgb(24, 26, 30)");
  await expect(page.locator(".v3-cube-companion")).toHaveCSS("background-color", "rgb(8, 9, 11)");
  await page.reload();
  await expect(root).toHaveAttribute("data-theme", "dark");

  const event = page.getByRole("button", { name: /select puzzle/i });
  await event.click();
  const picker = page.getByRole("dialog", { name: "Select puzzle" });
  await expect(picker).toHaveCSS("background-color", "rgb(32, 35, 41)");
  const selected = picker.getByRole("option", { name: "3×3×3", exact: true });
  await expect(selected).toHaveAttribute("aria-selected", "true");
  const hover = picker.getByRole("option", { name: "2×2×2", exact: true });
  await hover.hover();
  const bg = (el: Element) => getComputedStyle(el).backgroundColor;
  expect(await selected.evaluate(bg)).not.toBe(await hover.evaluate(bg));
  await expect(picker.getByRole("option", { name: /3×3 FMC/ })).toBeDisabled();
  await page.keyboard.press("Escape");
  await expect(event).toBeFocused();

  await page.getByTestId("v3-topbar-account-btn").click();
  await page.getByTestId("v3-account-menu-settings").click();
  const settings = page.locator(".settings-dialog[open]");
  await expect(settings).toHaveCSS("background-color", "rgb(32, 35, 41)");
  await page.keyboard.press("Escape");
  await expect(settings).toHaveCount(0);

  await page.goto("/#/learn");
  const description = page.getByTestId("v3-hero-method-cfop").locator(".v3-ledger-desc");
  const [text, surface] = await description.evaluate((el) => [
    getComputedStyle(el).color,
    getComputedStyle(el.closest("button")!).backgroundColor,
  ]);
  expect((luminance(text) + 0.05) / (luminance(surface) + 0.05)).toBeGreaterThanOrEqual(4.5);

  await page.goto("/#/solve");
  const timer = page.locator("#timer");
  await expect(timer).toHaveAttribute("data-timer-ready", "true", { timeout: 15000 });
  await timer.focus();
  await page.keyboard.down("Space");
  await expect(timer).toHaveClass(/ready/);
  await page.keyboard.up("Space");
  await expect(timer).toHaveClass(/running/);
  await page.keyboard.press("a");
  await expect(timer).toHaveClass(/stopped/);

  await page.goto("/#/profile");
  const legend = page.locator(".v3-practice-calendar-legend .v3-heatmap-cell");
  await expect(legend).toHaveCount(5);
  const colors = await legend.evaluateAll((cells) => cells.map((cell) => getComputedStyle(cell).backgroundColor));
  const levels = colors.map(luminance);
  expect(levels).toEqual([...levels].sort((a, b) => a - b));
  expect(new Set(levels).size).toBe(5);

  await page.goto("/#/solve");
  await theme.click();
  await expect(root).toHaveAttribute("data-theme", "light");
  await expect(main).toHaveCSS("background-color", light);
});
