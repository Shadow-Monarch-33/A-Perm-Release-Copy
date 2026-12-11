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
  const accountMenu = page.getByTestId("v3-topbar-account-btn");
  await expect(page.locator(".v3-top-actions > [data-testid='v3-theme-toggle']")).toHaveCount(0);
  await accountMenu.focus();
  await accountMenu.press("ArrowDown");
  const theme = page.getByTestId("v3-theme-toggle");
  await expect(page.getByRole("menuitem", { name: "Profile" })).toBeFocused();
  await page.keyboard.press("End");
  await expect(theme).toBeFocused();
  await theme.press("Enter");
  await expect(theme).toBeFocused();
  await expect(theme).toHaveText("Switch to light theme");
  await expect(page.getByTestId("v3-account-menu")).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(accountMenu).toBeFocused();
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
  await expect(picker.getByRole("option", { name: /3×3 FMC/ })).toBeEnabled();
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
  await accountMenu.click();
  await theme.click();
  await expect(root).toHaveAttribute("data-theme", "light");
  await expect(main).toHaveCSS("background-color", light);
});

function ratio(foreground: string, background: string) {
  const a = luminance(foreground), b = luminance(background);
  return (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05);
}

for (const [width, height] of [[1280, 800], [390, 844]]) {
  test(`dark Train artwork and answers remain readable without changing light colors at ${width}px`, async ({ page }) => {
    await page.setViewportSize({ width, height });
    await page.emulateMedia({ colorScheme: "light", reducedMotion: "reduce" });
    await page.goto("/#/train");
    const art = page.locator(".train-launch-art");
    await expect(art).toHaveCount(3);
    const colors = () => art.evaluateAll((tiles) => tiles.map((tile) => {
      const style = getComputedStyle(tile);
      return [style.color, style.backgroundColor];
    }));
    const light = await colors();
    expect(light.map(([, bg]) => bg)).toEqual(["rgb(36, 72, 204)", "rgb(255, 148, 127)", "rgb(163, 239, 192)"]);
    await page.getByTestId("v3-topbar-account-btn").click();
    await page.getByTestId("v3-theme-toggle").click();
    await page.keyboard.press("Escape");
    await expect(page.locator("html")).toHaveAttribute("data-theme", "dark");
    await expect.poll(colors).not.toEqual(light);
    const dark = await colors();
    for (const [ink, bg] of dark) {
      expect(luminance(bg)).toBeLessThan(0.15);
      expect(ratio(ink, bg)).toBeGreaterThanOrEqual(4.5);
    }
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(width);
    await page.goto("/#/train/recognition");
    const answer = page.locator(".v3-choice-card").first();
    await expect(answer).toBeVisible();
    const read = (tile: Element) => [getComputedStyle(tile).color, getComputedStyle(tile).backgroundColor];
    const [ink, bg] = await answer.evaluate(read);
    expect(luminance(bg)).toBeLessThan(0.15);
    expect(ratio(ink, bg)).toBeGreaterThanOrEqual(4.5);
    await page.keyboard.press("1");
    const selected = page.locator(".v3-choice-card:is(.is-correct, .is-wrong)").first();
    await expect(selected).toBeVisible();
    const [verdictInk, verdictBackground] = await selected.evaluate(read);
    expect(ratio(verdictInk, verdictBackground)).toBeGreaterThanOrEqual(4.5);
    await page.getByTestId("v3-topbar-account-btn").click();
    await page.getByTestId("v3-theme-toggle").click();
    await page.keyboard.press("Escape");
    await expect(page.locator("html")).toHaveAttribute("data-theme", "light");
    await page.goto("/#/train");
    await expect.poll(colors).toEqual(light);
  });
}
