import { expect, test, type Page } from "@playwright/test";

async function ready(page: Page) {
  await page.goto("/");
  await expect(page.locator(".timer-page")).toBeVisible();
  await expect(page.locator(".puzzle-selector-trigger")).toBeVisible();
  await expect(page.getByRole("button", { name: "Copy scramble" })).toBeEnabled({
    timeout: 30000,
  });
  await expect(page.locator(".timer-area")).not.toHaveAttribute("aria-disabled", "true");
}

async function solveTimer(page: Page) {
  await expect(page.locator(".timer-area")).not.toHaveAttribute("aria-disabled", "true");
  await page.locator(".timer-area").focus();
  await page.keyboard.down("Space");
  await expect(page.locator(".timer-area")).toHaveClass(/ready/);
  await page.keyboard.up("Space");
  await expect(page.locator(".timer-area")).toHaveClass(/running/);
  await page.waitForTimeout(100);
  await page.keyboard.press("Space");
  await expect(page.locator(".post-solve-actions")).toBeVisible();
}

test.describe("Phase 6 — Complete Multi-Puzzle Timer", () => {
  test("1. Puzzle selector popover: groups, all 11 puzzles, and keyboard dismissal", async ({ page }) => {
    await page.setViewportSize({ width: 1440, height: 900 });
    await ready(page);

    const trigger = page.locator(".puzzle-selector-trigger");
    await expect(trigger).toBeVisible();
    await expect(trigger).toContainText("3×3×3");
    await expect(trigger.locator(".puzzle-trigger-badge")).toHaveText("3×3");

    // Click trigger to open selector
    await trigger.click();
    const popover = page.locator(".puzzle-popover");
    await expect(popover).toBeVisible();

    // Check all categories
    await expect(popover.getByText("Cubes", { exact: true })).toBeVisible();
    await expect(popover.getByText("Side Events")).toBeVisible();
    await expect(popover.getByText("Special")).toBeVisible();

    // Check all 11 options exist
    const expectedPuzzles = [
      "2×2×2",
      "3×3×3",
      "4×4×4",
      "5×5×5",
      "6×6×6",
      "7×7×7",
      "Pyraminx",
      "Skewb",
      "Megaminx",
      "Square-1",
      "Clock",
    ];

    for (const name of expectedPuzzles) {
      await expect(popover.locator(".puzzle-option-name", { hasText: name })).toBeVisible();
    }

    // 3x3x3 is selected by default
    const activeOption = popover.locator(".puzzle-option[aria-selected='true']");
    await expect(activeOption).toContainText("3×3×3");

    // Dismiss with Escape key
    await page.keyboard.press("Escape");
    await expect(popover).not.toBeVisible();
  });

  test("2. Seamless switching across events with custom notation and long scrambles", async ({ page }) => {
    await page.setViewportSize({ width: 1440, height: 900 });
    await ready(page);

    const trigger = page.locator(".puzzle-selector-trigger");

    // Switch to 2x2
    await trigger.click();
    await page.locator(".puzzle-option", { hasText: "2×2×2" }).click();
    await expect(trigger).toContainText("2×2×2");
    await expect(trigger.locator(".puzzle-trigger-badge")).toHaveText("2×2");
    await expect(page.locator(".scramble-text")).not.toContainText("Generating");

    // Switch to Pyraminx
    await trigger.click();
    await page.locator(".puzzle-option", { hasText: "Pyraminx" }).click();
    await expect(trigger).toContainText("Pyraminx");
    await expect(trigger.locator(".puzzle-trigger-badge")).toHaveText("▲");
    const pyraScramble = await page.locator(".scramble-text").innerText();
    expect(pyraScramble.length).toBeGreaterThan(0);

    // Switch to Megaminx and test long scramble wrapping
    await trigger.click();
    await page.locator(".puzzle-option", { hasText: "Megaminx" }).click();
    await expect(trigger).toContainText("Megaminx");
    await expect(trigger.locator(".puzzle-trigger-badge")).toHaveText("⬠");
    const megaScramble = page.locator(".scramble-text");
    await expect(megaScramble).toHaveClass(/long-scramble/);
    const megaText = await megaScramble.innerText();
    expect(megaText.length).toBeGreaterThan(80);
    // Ensure viewport doesn't overflow horizontally
    const noOverflow = await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth);
    expect(noOverflow).toBe(true);

    // Switch to Clock
    await trigger.click();
    await page.locator(".puzzle-option", { hasText: "Clock" }).click();
    await expect(trigger).toContainText("Clock");
    await expect(trigger.locator(".puzzle-trigger-badge")).toHaveText("⏱");
    const clockText = await page.locator(".scramble-text").innerText();
    expect(clockText.length).toBeGreaterThan(0);
  });

  test("3. Scramble preview rendered accurately for 3x3 net and side-event vector SVG", async ({ page }) => {
    await page.setViewportSize({ width: 1440, height: 900 });
    await ready(page);

    // 1. 3x3 Preview: custom net with 54 stickers and white top
    const disclosure = page.locator(".scramble-preview-disclosure");
    await disclosure.locator("summary").click();
    const netSvg = disclosure.locator("svg.scramble-preview");
    await expect(netSvg).toBeVisible({ timeout: 15000 });
    const stickers = netSvg.locator("rect[data-face]");
    await expect(stickers).toHaveCount(54);

    // 2. Switch to 2x2: vector SVG preview
    await page.locator(".puzzle-selector-trigger").click();
    await page.locator(".puzzle-option", { hasText: "2×2×2" }).click();
    await expect(disclosure.locator("summary")).toHaveText("2×2×2 preview");
    const svgContainer222 = disclosure.locator(".puzzle-preview-container svg");
    await expect(svgContainer222).toBeVisible({ timeout: 15000 });

    // 3. Switch to Pyraminx: vector SVG preview
    await page.locator(".puzzle-selector-trigger").click();
    await page.locator(".puzzle-option", { hasText: "Pyraminx" }).click();
    await expect(disclosure.locator("summary")).toHaveText("Pyraminx preview");
    const svgContainerPyra = disclosure.locator(".puzzle-preview-container svg");
    await expect(svgContainerPyra).toBeVisible({ timeout: 15000 });
  });

  test("4. Complete history & statistics isolation across puzzles", async ({ page }) => {
    await page.setViewportSize({ width: 1440, height: 900 });
    await ready(page);

    // Clear history on 3x3 if any
    const trigger = page.locator(".puzzle-selector-trigger");
    await trigger.click();
    await page.locator(".puzzle-option", { hasText: "3×3×3" }).click();

    const clearButton = page.getByRole("button", { name: "Clear history" });
    if (await clearButton.isEnabled()) {
      await clearButton.click();
      await page.getByRole("button", { name: "Clear", exact: true }).click();
    }

    // Solve 1 on 3x3
    await solveTimer(page);

    const solve333Count = await page.locator(".solve-list > li").count();
    expect(solve333Count).toBe(1);
    const pb333 = await page.locator(".timer-statistics dt:has-text('Personal best') + dd").innerText();
    expect(pb333).not.toBe("—");

    // Switch to 2x2
    await trigger.click();
    await page.locator(".puzzle-option", { hasText: "2×2×2" }).click();

    // 2x2 history should be completely isolated (0 solves, PB is —)
    await expect(page.locator(".solve-list > li")).toHaveCount(0);
    const pb222Initial = await page.locator(".timer-statistics dt:has-text('Personal best') + dd").innerText();
    expect(pb222Initial).toBe("—");

    // Solve 1 on 2x2
    await solveTimer(page);

    // 2x2 now has 1 solve and its own PB
    await expect(page.locator(".solve-list > li")).toHaveCount(1);
    const pb222 = await page.locator(".timer-statistics dt:has-text('Personal best') + dd").innerText();
    expect(pb222).not.toBe("—");

    // Switch back to 3x3
    await trigger.click();
    await page.locator(".puzzle-option", { hasText: "3×3×3" }).click();

    // 3x3 solve is still there and matches pb333!
    await expect(page.locator(".solve-list > li")).toHaveCount(1);
    const pb333Restored = await page.locator(".timer-statistics dt:has-text('Personal best') + dd").innerText();
    expect(pb333Restored).toBe(pb333);

    // Clear 3x3 history
    await page.getByRole("button", { name: "Clear history" }).click();
    const confirmDialog = page.getByRole("dialog", { name: /Clear 3×3×3.*history\?/ });
    await expect(confirmDialog).toBeVisible();
    await confirmDialog.locator(".danger-button").click();
    await expect(page.locator(".solve-list > li")).toHaveCount(0);

    // Switch to 2x2: verify 2x2 solve was NOT deleted!
    await trigger.click();
    await page.locator(".puzzle-option", { hasText: "2×2×2" }).click();
    await expect(page.locator(".solve-list > li")).toHaveCount(1);
  });

  test("5. Switching locked during active inspection and timing", async ({ page }) => {
    await page.setViewportSize({ width: 1440, height: 900 });
    await ready(page);

    const trigger = page.locator(".puzzle-selector-trigger");

    // Hold Space to arm
    await page.keyboard.down("Space");
    await expect(page.locator(".timer-area")).toHaveClass(/ready/);
    await expect(trigger).toBeDisabled();

    // Release to run
    await page.keyboard.up("Space");
    await expect(page.locator(".timer-area")).toHaveClass(/running/);
    await expect(trigger).toBeDisabled();

    // Stop timer
    await page.keyboard.press("Space");
    await expect(page.locator(".timer-area")).not.toHaveClass(/running/);
    await expect(trigger).toBeEnabled();
  });

  test("6. Visual screenshots across viewports (1440px desktop, 390px mobile, 320px ultra-narrow)", async ({ page }) => {
    // 1. Desktop 1440px with selector popover open
    await page.setViewportSize({ width: 1440, height: 900 });
    await ready(page);
    await page.locator(".puzzle-selector-trigger").click();
    await expect(page.locator(".puzzle-popover")).toBeVisible();
    await page.screenshot({ path: "outputs/phase6/desktop-333-selector-open.png" });
    await page.keyboard.press("Escape");

    // 2. Megaminx long scramble on Desktop
    await page.locator(".puzzle-selector-trigger").click();
    await page.locator(".puzzle-option", { hasText: "Megaminx" }).click();
    await expect(page.locator(".scramble-text")).toHaveClass(/long-scramble/);
    await page.screenshot({ path: "outputs/phase6/desktop-megaminx-long-scramble.png" });

    // 3. Pyraminx vector preview on Desktop
    await page.locator(".puzzle-selector-trigger").click();
    await page.locator(".puzzle-option", { hasText: "Pyraminx" }).click();
    const disclosure = page.locator(".scramble-preview-disclosure");
    await disclosure.locator("summary").click();
    await expect(disclosure.locator(".puzzle-preview-container svg")).toBeVisible({ timeout: 15000 });
    await page.screenshot({ path: "outputs/phase6/desktop-pyraminx-preview.png" });

    // 4. Mobile 390px: bottom sheet selector open
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto("/");
    await page.locator(".puzzle-selector-trigger").click();
    await expect(page.locator(".puzzle-popover")).toBeVisible();
    await page.screenshot({ path: "outputs/phase6/mobile-sheet-open.png" });
    await page.keyboard.press("Escape");

    // 5. Mobile 390px: Megaminx wrapped scramble
    await page.locator(".puzzle-selector-trigger").click();
    await page.locator(".puzzle-option", { hasText: "Megaminx" }).click();
    await expect(page.locator(".scramble-text")).toHaveClass(/long-scramble/);
    await page.screenshot({ path: "outputs/phase6/mobile-megaminx-390.png" });

    // 6. Mobile 320px: Ultra-narrow layout
    await page.setViewportSize({ width: 320, height: 600 });
    const noOverflow320 = await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth);
    expect(noOverflow320).toBe(true);
    await page.screenshot({ path: "outputs/phase6/mobile-timer-320.png" });
  });
});
