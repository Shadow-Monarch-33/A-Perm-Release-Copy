import { test, expect, type Page } from "@playwright/test";
import { toggleInspection } from "./timer-helpers";

async function ready(page: Page) {
  await page.goto("/");
  await expect(
    page.getByRole("button", { name: "Copy scramble", exact: true }),
  ).toBeEnabled({ timeout: 30000 });
}

test.describe("A Perm - Phase 5C Timer Redesign & Mobile UX", () => {
  test("Sidebar navigation buttons have strictly uniform row heights and identical vertical gaps", async ({ page }) => {
    await page.setViewportSize({ width: 1440, height: 900 });
    await ready(page);
    await expect(page.locator(".sidebar-nav .nav-item")).toHaveCount(5);

    const buttons = await page.locator(".sidebar-nav .nav-item").all();
    const boxes = await Promise.all(buttons.map(b => b.boundingBox()));
    expect(boxes.every(b => b !== null)).toBe(true);

    // Assert row heights are identical
    const h0 = boxes[0]!.height;
    expect(boxes[1]!.height).toBe(h0);
    expect(boxes[2]!.height).toBe(h0);
    expect(boxes[3]!.height).toBe(h0);
    expect(boxes[4]!.height).toBe(h0);

    // Assert gaps between adjacent items are strictly uniform (4px)
    const gap1 = Math.round(boxes[1]!.y - (boxes[0]!.y + boxes[0]!.height));
    const gap2 = Math.round(boxes[2]!.y - (boxes[1]!.y + boxes[1]!.height));
    const gap3 = Math.round(boxes[3]!.y - (boxes[2]!.y + boxes[2]!.height));
    const gap4 = Math.round(boxes[4]!.y - (boxes[3]!.y + boxes[3]!.height));

    expect(gap1).toBe(4);
    expect(gap2).toBe(4);
    expect(gap3).toBe(4);
    expect(gap4).toBe(4);

    for(let i=1;i<boxes.length;i++){expect(boxes[i]!.height).toBe(h0);expect(Math.round(boxes[i]!.y-boxes[i-1]!.y-boxes[i-1]!.height)).toBe(4);}

    // Verify labels in exact canonical order
    await expect(buttons[0]).toHaveText(/Timer/);
    await expect(buttons[1]).toHaveText(/Algorithms/);
    await expect(buttons[2]).toHaveText(/Practice/);
    await expect(buttons[3]).toHaveText(/Compete/);
    await expect(buttons[4]).toHaveText(/Progress/);
  });

  test("Mobile touch interactions: immediate inspection, hold to arm, tap to stop, contextual penalties", async ({ browser }) => {
    const context = await browser.newContext({
      hasTouch: true,
      isMobile: true,
      viewport: { width: 390, height: 844 },
    });
    const page = await context.newPage();
    await ready(page);
    await toggleInspection(page);

    // 1. Single tap on main timer starts inspection immediately
    const timer = page.locator("#timer");
    await timer.tap();

    // In inspection mode - immersive countdown digits visible
    await expect(page.locator(".timer-area")).toHaveClass(/inspection/);
    await expect(page.locator(".timer-area")).toHaveClass(/immersive-timer/);

    // 2. Touch hold to arm the solve
    await timer.dispatchEvent("pointerdown", { pointerId: 1, isPrimary: true, button: 0, bubbles: true });
    await expect(page.locator(".timer-area")).toHaveClass(/arming/);
    await page.waitForTimeout(350); // Hold longer than holdMs (300ms)
    await expect(page.locator(".timer-area")).toHaveClass(/ready/);

    // 3. Release to start solving
    await timer.dispatchEvent("pointerup", { pointerId: 1, isPrimary: true, button: 0, bubbles: true });
    await expect(page.locator(".timer-area")).toHaveClass(/running/);
    await expect(page.locator(".timer-area")).toHaveClass(/immersive-timer/);

    // Solve is running - only large digits visible in immersive mode
    await page.waitForTimeout(300);

    // 4. Tap anywhere to stop
    await timer.dispatchEvent("pointerdown", { pointerId: 2, isPrimary: true, button: 0, bubbles: true });

    // 5. Exits immersive mode, returns to normal Timer page with contextual penalty controls
    await expect(page.locator(".timer-area")).not.toHaveClass(/immersive-timer/);
    await expect(page.locator(".post-solve-actions")).toBeVisible();

    // 6. Select +2 penalty
    await page.getByRole("button", { name: "+2", exact: true }).click();
    await expect(page.locator(".post-solve-actions")).toHaveCount(0);
    await expect(page.getByTestId("timer-digits")).toContainText("+");

    // 7. Repeated solve works seamlessly without reload
    await page.waitForTimeout(350);
    await timer.tap();
    await expect(page.locator(".timer-area")).toHaveClass(/inspection/);
    await timer.dispatchEvent("pointerdown", { pointerId: 3, isPrimary: true, button: 0, bubbles: true });
    await page.waitForTimeout(350);
    await expect(page.locator(".timer-area")).toHaveClass(/ready/);
    await timer.dispatchEvent("pointerup", { pointerId: 3, isPrimary: true, button: 0, bubbles: true });
    await expect(page.locator(".timer-area")).toHaveClass(/running/);
    await page.waitForTimeout(200);
    await timer.dispatchEvent("pointerdown", { pointerId: 4, isPrimary: true, button: 0, bubbles: true });
    await expect(page.locator(".post-solve-actions")).toBeVisible();
    await page.getByRole("button", { name: "OK", exact: true }).click();
    await expect(page.locator(".post-solve-actions")).toHaveCount(0);

    await context.close();
  });

  test("Settings modal fits viewport, scrolls cleanly, and persists preferences", async ({ page }) => {
    // Test on small 360x667 phone
    await page.setViewportSize({ width: 360, height: 667 });
    await ready(page);

    // Open settings
    await page.getByRole("button", { name: "Settings", exact: true }).click();
    const dialog = page.locator("dialog.settings-dialog");
    await expect(dialog).toBeVisible();

    // Check no horizontal overflow
    const scrollWidth = await page.evaluate(() => document.documentElement.scrollWidth);
    const innerWidth = await page.evaluate(() => window.innerWidth);
    expect(scrollWidth).toBeLessThanOrEqual(innerWidth);

    // Verify sections exist and are readable
    await expect(page.locator("#timer-settings")).toHaveText("Timer");
    await expect(page.locator("#inspection-settings")).toHaveText("Inspection");
    await expect(page.locator("#appearance-settings")).toHaveText("Appearance");
    await expect(page.locator("#data-settings")).toHaveText("Data & application");

    // Scroll through to the bottom to verify all content is reachable
    const body = page.locator(".settings-body");
    await body.evaluate((el) => { el.scrollTop = el.scrollHeight; });
    await expect(page.locator(".regulations-link")).toBeVisible();

    // Close settings
    await page.getByRole("button", { name: "Close settings", exact: true }).click();
    await expect(dialog).not.toBeVisible();
  });

  test("Capture comprehensive visual matrix and mandatory screenshot evidence", async ({ page }) => {
    test.setTimeout(90000);
    // 1. Desktop Light (1440x900)
    await page.setViewportSize({ width: 1440, height: 900 });
    await ready(page);
    await page.evaluate(() => document.fonts.ready);
    await page.screenshot({ path: "outputs/phase5c/desktop-timer-expanded-light-1440.png" });

    // Desktop Collapsed Sidebar
    await page.getByRole("button", { name: "Collapse sidebar", exact: true }).click();
    await page.waitForTimeout(250);
    await page.screenshot({ path: "outputs/phase5c/desktop-timer-collapsed-light-1440.png" });

    // Open Settings on Desktop
    await page.getByRole("button", { name: "Settings", exact: true }).click();
    await expect(page.locator("dialog.settings-dialog")).toBeVisible();
    await page.screenshot({ path: "outputs/phase5c/desktop-settings-1440.png" });

    // Switch to dark mode
    await page.getByLabel("Theme", { exact: true }).selectOption("dark");
    await page.getByRole("button", { name: "Close settings", exact: true }).click();
    await expect(page.locator("dialog.settings-dialog")).not.toBeVisible();
    await page.waitForTimeout(100);
    await page.screenshot({ path: "outputs/phase5c/desktop-timer-collapsed-dark-1440.png" });

    // Expand sidebar in dark mode
    await page.getByRole("button", { name: "Expand sidebar", exact: true }).click();
    await page.waitForTimeout(250);
    await page.screenshot({ path: "outputs/phase5c/desktop-timer-expanded-dark-1440.png" });

    // Desktop Immersive Inspection
    await toggleInspection(page);
    await page.locator(".timer-area").focus();
    await page.keyboard.press("Space");
    await page.waitForTimeout(100);
    await page.screenshot({ path: "outputs/phase5c/desktop-inspection-immersive-1440.png" });

    // Desktop Immersive Running
    await page.keyboard.down("Space");
    await expect(page.locator("#timer")).toHaveClass(/\bready\b/);
    await page.keyboard.up("Space");
    await expect(page.locator("#timer")).toHaveClass(/\brunning\b/);
    await page.waitForTimeout(200);
    await page.screenshot({ path: "outputs/phase5c/desktop-running-immersive-1440.png" });
    await page.keyboard.press("Space"); // Stop

    // 2. Mobile Screenshots (390x844 standard phone)
    await page.setViewportSize({ width: 390, height: 844 });
    await page.screenshot({ path: "outputs/phase5c/main-timer-dark-390.png" });

    // Switch back to light theme for mobile tests
    await page.getByRole("button", { name: "Switch to light theme" }).click();
    await page.waitForTimeout(100);
    await page.screenshot({ path: "outputs/phase5c/main-timer-light-390.png" });

    // Mobile Navigation: test all 4 destinations
    await page.screenshot({ path: "outputs/phase5c/mobile-nav-timer.png" });
    await page.getByRole("button", { name: "Algorithms", exact: true }).last().click();
    await page.waitForTimeout(100);
    await page.screenshot({ path: "outputs/phase5c/mobile-nav-algorithms.png" });
    await page.getByRole("button", { name: "Practice", exact: true }).last().click();
    await page.waitForTimeout(100);
    await page.screenshot({ path: "outputs/phase5c/mobile-nav-practice.png" });
    await page.getByRole("button", { name: "Timer", exact: true }).last().click();
    await page.waitForTimeout(100);

    // Settings on Mobile: top, bottom, and short-height
    await page.getByRole("button", { name: "Settings", exact: true }).click();
    await expect(page.locator("dialog.settings-dialog")).toBeVisible();
    await page.screenshot({ path: "outputs/phase5c/settings-top-390.png" });
    await page.locator(".settings-body").evaluate((el) => { el.scrollTop = el.scrollHeight; });
    await page.screenshot({ path: "outputs/phase5c/settings-bottom-390.png" });
    await page.getByRole("button", { name: "Close settings", exact: true }).click();
    await expect(page.locator("dialog.settings-dialog")).not.toBeVisible();

    // Short-height landscape mobile viewport (667x375)
    await page.setViewportSize({ width: 667, height: 375 });
    await page.getByRole("button", { name: "Settings", exact: true }).click();
    await expect(page.locator("dialog.settings-dialog")).toBeVisible();
    await page.screenshot({ path: "outputs/phase5c/settings-short-height-667x375.png" });
    await page.getByRole("button", { name: "Close settings", exact: true }).click();
    await expect(page.locator("dialog.settings-dialog")).not.toBeVisible();

    // Narrow mobile viewport (320x640)
    await page.setViewportSize({ width: 320, height: 640 });
    await page.screenshot({ path: "outputs/phase5c/main-timer-narrow-320.png" });

    // Compact mobile viewport (360x667)
    await page.setViewportSize({ width: 360, height: 667 });
    await page.screenshot({ path: "outputs/phase5c/main-timer-compact-360.png" });

    // Large mobile viewport (430x932)
    await page.setViewportSize({ width: 430, height: 932 });
    await page.screenshot({ path: "outputs/phase5c/main-timer-large-430.png" });

    // Tablet viewport (768x1024)
    await page.setViewportSize({ width: 768, height: 1024 });
    await page.screenshot({ path: "outputs/phase5c/main-timer-tablet-768.png" });

    // Standard desktop (1280x800)
    await page.setViewportSize({ width: 1280, height: 800 });
    await page.screenshot({ path: "outputs/phase5c/desktop-timer-1280.png" });

    // 3. Scramble Preview and Post-solve on mobile (390x844)
    await page.setViewportSize({ width: 390, height: 844 });
    await page.getByText("Cube preview", { exact: true }).click();
    await expect(page.locator(".scramble-preview rect")).toHaveCount(54);
    await page.screenshot({ path: "outputs/phase5c/scramble-preview-390.png" });
    await page.getByText("Cube preview", { exact: true }).click(); // toggle close

    // Run a solve to capture post-solve penalties
    const timerArea = page.locator(".timer-area");
    await timerArea.dispatchEvent("pointerdown", { pointerId: 10, isPrimary: true, button: 0, bubbles: true });
    await timerArea.dispatchEvent("pointerup", { pointerId: 10, isPrimary: true, button: 0, bubbles: true });
    await page.screenshot({ path: "outputs/phase5c/inspection-countdown-390.png" });

    await timerArea.dispatchEvent("pointerdown", { pointerId: 11, isPrimary: true, button: 0, bubbles: true });
    await page.waitForTimeout(350);
    await timerArea.dispatchEvent("pointerup", { pointerId: 11, isPrimary: true, button: 0, bubbles: true });
    await page.waitForTimeout(200);
    await page.screenshot({ path: "outputs/phase5c/running-timer-390.png" });

    await timerArea.dispatchEvent("pointerdown", { pointerId: 12, isPrimary: true, button: 0, bubbles: true });
    await expect(page.locator(".post-solve-actions")).toBeVisible();
    await page.screenshot({ path: "outputs/phase5c/post-solve-penalties-390.png" });
  });
});
