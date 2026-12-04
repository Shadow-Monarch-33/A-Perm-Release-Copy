import { expect, test } from "@playwright/test";

test.describe("A Perm V3 Phase 1 regressions", () => {
  test("SOLVE: clicking SOLVE nav from LEARN focuses timer so Space hold+release starts", async ({
    page,
  }) => {
    await page.setViewportSize({ width: 1280, height: 860 });
    await page.goto("/#/learn");
    await expect(page.getByTestId("v3-hero-method-cfop")).toBeVisible();

    await page.locator('.v3-dock-item[data-mode="solve"]').click();
    const scrambleEl = page.getByTestId("v3-scramble-text");
    await expect(scrambleEl).not.toContainText("Generating", { timeout: 20000 });

    const timer = page.locator("#timer");
    await expect(timer).toHaveAttribute("data-timer-ready", "true");
    await expect(timer).toBeFocused();
    const stage = page.locator(".v3-solve-stage");
    await page.keyboard.down("Space");
    await expect(stage).toHaveAttribute("data-timer-phase", "ready", { timeout: 3000 });
    await page.keyboard.up("Space");
    await expect(stage).toHaveAttribute("data-timer-phase", "running", { timeout: 2000 });

    await page.keyboard.press("Space");
    await expect(stage).toHaveAttribute("data-timer-phase", "stopped", { timeout: 2000 });
  });

  test("LEARN -> TRAIN: two-look EO and EP stages route to exact 2L · EO and 2L · EP", async ({
    page,
  }) => {
    await page.setViewportSize({ width: 1280, height: 860 });

    // 2-look OLL -> EO
    await page.goto("/#/learn/2look-oll");
    await page.getByRole("tab", { name: /Orient edges/i }).first().click();
    await page.locator('[data-testid^="v3-case-tile-"]').first().click();
    await page.getByRole("button", { name: "Quiz Recognition" }).click();
    await expect(page).toHaveURL(/\/train\/recognition\?.*stage=eo/);
    await expect(page.getByTestId("v3-train-room-recognition")).toBeVisible({ timeout: 15000 });
    await expect(page.locator(".v3-filter-pill.is-active")).toContainText("2L · EO");

    // 2-look PLL -> EP
    await page.goto("/#/learn/2look-pll");
    await page.getByRole("tab", { name: /Permute edges/i }).first().click();
    await page.locator('[data-testid^="v3-case-tile-"]').first().click();
    await page.getByRole("button", { name: "Quiz Recognition" }).click();
    await expect(page).toHaveURL(/\/train\/recognition\?.*stage=ep/);
    await expect(page.getByTestId("v3-train-room-recognition")).toBeVisible({ timeout: 15000 });
    await expect(page.locator(".v3-filter-pill.is-active")).toContainText("2L · EP");
  });

  test("TRAIN Recognition: blocks 1-4 shortcuts behind Settings and hides case name in diagram aria-label", async ({
    page,
  }) => {
    await page.setViewportSize({ width: 1280, height: 860 });
    await page.goto("/#/train/recognition");
    await expect(page.getByTestId("v3-train-room-recognition")).toBeVisible({ timeout: 15000 });

    const diagram = page.locator(".v3-train-cube-center [role='img']").first();
    const ariaLabel = await diagram.getAttribute("aria-label");
    expect(ariaLabel).toBeTruthy();
    expect(ariaLabel).toContain("yellow up, white down, green front at the bottom");
    expect(ariaLabel).not.toMatch(/OLL \d+|PLL/i);

    // Open Settings and press 1 — should NOT grade the question
    await page.getByTestId("v3-topbar-account-btn").click();
    await page.getByTestId("v3-account-menu-settings").click();
    await expect(page.getByRole("dialog")).toBeVisible();
    await page.keyboard.press("1");
    await expect(page.locator(".v3-choice-card.is-correct, .v3-choice-card.is-wrong")).toHaveCount(0);
  });
});
