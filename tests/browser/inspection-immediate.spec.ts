import { test, expect, type Page } from "@playwright/test";
import { toggleInspection } from "./timer-helpers";

async function ready(page: Page) {
  await page.goto("/#/v2/timer");
  await expect(
    page.getByRole("button", { name: "Copy scramble", exact: true }),
  ).toBeEnabled({ timeout: 30000 });
}

test.describe("Immediate Inspection & Stop Interactions", () => {
  test("Desktop: single Space press immediately enters inspection without hold, hold arms solve, Space stops", async ({
    page,
  }) => {
    await ready(page);
    await toggleInspection(page);

    // Initial state: hint instructs pressing space to inspect
    await expect(page.locator(".timer-hint")).toContainText("Press space to inspect");

    // Single Space press immediately begins inspection
    await page.locator(".timer-area").focus();
    await page.keyboard.press("Space");

    // Inspection is active immediately with immersive overlay
    await expect(page.locator(".timer-area")).toHaveClass(/immersive-timer/);
    await expect(page.locator(".timer-area")).toHaveClass(/inspection/);
    // Only centered digits visible in immersive mode
    await expect(page.locator(".timer-digits")).toBeVisible();

    // Releasing initial space did not start solve; countdown continues
    await expect(page.locator(".timer-area")).not.toHaveClass(/running/);

    // Now hold Space to arm solve
    await page.keyboard.down("Space");
    await expect(page.locator(".timer-area")).toHaveClass(/arming/);
    await page.waitForTimeout(350);
    await expect(page.locator(".timer-area")).toHaveClass(/ready/);

    // Release to start solve
    await page.keyboard.up("Space");
    await expect(page.locator(".timer-area")).toHaveClass(/running/);
    await expect(page.locator(".timer-area")).toHaveClass(/immersive-timer/);

    // Run solve for a short duration
    await page.waitForTimeout(200);

    // Press Space to stop
    await page.keyboard.press("Space");

    // Stopped: immersive overlay dismissed, regular Timer restored with contextual controls
    await expect(page.locator(".timer-area")).not.toHaveClass(/immersive-timer/);
    await expect(page.locator(".timer-area")).toHaveClass(/stopped/);
    await expect(page.locator(".post-solve-actions")).toBeVisible();
    await expect(page.getByRole("button", { name: "OK", exact: true })).toBeVisible();
    await expect(page.getByRole("button", { name: "+2", exact: true })).toBeVisible();
    await expect(page.getByRole("button", { name: "DNF", exact: true })).toBeVisible();
  });

  test("Mobile: single tap immediately enters inspection, touch-hold arms, tap stops", async ({
    browser,
  }) => {
    const context = await browser.newContext({
      hasTouch: true,
      isMobile: true,
      viewport: { width: 390, height: 844 },
    });
    const page = await context.newPage();
    await ready(page);
    await toggleInspection(page);

    // Mobile single tap on main timer starts inspection immediately
    const timer = page.locator("#timer");
    await timer.tap();

    // Enters immersive inspection immediately
    await expect(page.locator(".timer-area")).toHaveClass(/immersive-timer/);
    await expect(page.locator(".timer-area")).toHaveClass(/inspection/);

    // Touch and hold anywhere on the immersive screen to arm solve
    await timer.dispatchEvent("pointerdown", { pointerId: 1, isPrimary: true, button: 0, bubbles: true });
    await expect(page.locator(".timer-area")).toHaveClass(/arming/);
    await page.waitForTimeout(350);
    await expect(page.locator(".timer-area")).toHaveClass(/ready/);

    // Release to start solve
    await timer.dispatchEvent("pointerup", { pointerId: 1, isPrimary: true, button: 0, bubbles: true });
    await expect(page.locator(".timer-area")).toHaveClass(/running/);
    await expect(page.locator(".timer-area")).toHaveClass(/immersive-timer/);

    // Critical: release must NOT stop the solve
    await page.waitForTimeout(250);
    await expect(page.locator(".timer-area")).toHaveClass(/running/);

    // New tap anywhere on screen stops solve
    await timer.dispatchEvent("pointerdown", { pointerId: 2, isPrimary: true, button: 0, bubbles: true });

    // Returned to regular page with post-solve actions
    await expect(page.locator(".timer-area")).not.toHaveClass(/immersive-timer/);
    await expect(page.locator(".timer-area")).toHaveClass(/stopped/);
    await expect(page.locator(".post-solve-actions")).toBeVisible();
    await context.close();
  });
});
