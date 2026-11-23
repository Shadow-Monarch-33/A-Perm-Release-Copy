import { expect, test } from "@playwright/test";

test.describe("A Perm 3.0 Playground Prototype", () => {
  test("SOLVE: Living Cube, immersive full-viewport solve, PB badge, History drawer & keyboard isolation", async ({
    page,
  }) => {
    const errors: string[] = [];
    page.on("pageerror", (e) => errors.push(String(e)));

    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto("/#/solve");

    const scrambleEl = page.getByTestId("v3-scramble-text");
    await expect(scrambleEl).not.toContainText("Generating", { timeout: 20000 });
    await expect(page.getByTestId("v3-living-cube")).toBeVisible();

    const timer = page.locator("#timer");
    await expect(timer).toHaveAttribute("data-timer-ready", "true", { timeout: 15000 });

    // Start solve via Space: nav recedes and full-viewport immersive timer activates
    await timer.focus();
    await page.keyboard.down("Space");
    await expect(timer).toHaveClass(/ready/);
    await page.keyboard.up("Space");
    await expect(timer).toHaveClass(/running/);
    await expect(timer).toHaveClass(/immersive-timer/);
    await expect(page.locator(".v3-shell")).toHaveAttribute("data-receded", "true");

    await page.waitForTimeout(90);
    await page.keyboard.press("Space");
    await expect(timer).toHaveClass(/stopped/);
    await expect(page.locator(".v3-shell")).toHaveAttribute("data-receded", "false");

    // First solve earns PERSONAL BEST badge and increments history count
    await expect(page.getByTestId("v3-solve-outcome")).toContainText("PERSONAL BEST");
    await expect(page.getByTestId("v3-open-history-btn")).toContainText("1");

    // Open History drawer: dialog blocks Space from firing Solo Timer
    await page.getByTestId("v3-open-history-btn").click();
    const drawer = page.getByRole("dialog", { name: "Main Session" });
    await expect(drawer).toBeVisible();
    await expect(timer).toHaveAttribute("aria-disabled", "true");
    await page.keyboard.press("Space");
    await expect(timer).not.toHaveClass(/running/);

    await page.keyboard.press("Escape");
    await expect(drawer).not.toBeVisible();

    // Check 320px narrow viewport overflow invariant
    await page.setViewportSize({ width: 320, height: 568 });
    const noOverflow320 = await page.evaluate(
      () => document.documentElement.scrollWidth <= document.documentElement.clientWidth,
    );
    expect(noOverflow320).toBe(true);
    expect(errors).toEqual([]);
  });

  test("LEARN: CFOP stage progression -> OLL -> Sune (OLL 27) single canonical alg + F2L zero fake flash", async ({
    page,
  }) => {
    await page.setViewportSize({ width: 1280, height: 860 });
    await page.goto("/#/learn");

    await expect(page.getByTestId("v3-hero-method-cfop")).toBeVisible();
    await expect(page.getByTestId("v3-hero-method-roux")).toBeVisible();
    await expect(page.getByTestId("v3-hero-method-zz")).toBeVisible();
    await expect(page.getByTestId("v3-hero-method-lbl")).toBeVisible();

    await page.getByTestId("v3-hero-method-cfop").click();
    await expect(page.getByTestId("v3-method-overview-cfop")).toBeVisible();

    await page.getByTestId("v3-stage-step-oll").click();
    await page.getByTestId("v3-open-stage-collection-oll").click();

    await expect(page.getByTestId("v3-collection-oll")).toBeVisible();
    await page.getByTestId("v3-collection-search").fill("sune");
    await page.getByTestId("v3-case-tile-oll-27").click();

    await expect(page.getByTestId("v3-case-detail-oll-27")).toBeVisible();
    await expect(page.getByTestId("v3-case-primary-alg")).toContainText("R U R' U R U2 R'");
    await expect(page.getByRole("button", { name: "Play 3D Animation" })).toBeVisible();
    await expect(page.getByTestId("v3-case-train-btn")).toBeVisible();

    // Train CTA navigates directly to Execution for OLL 27
    await page.getByTestId("v3-case-train-btn").click();
    await expect(page.getByTestId("v3-train-room-execution")).toBeVisible({ timeout: 15000 });
    await expect(page.getByTestId("v3-exec-alg")).toContainText("R U R' U R U2 R'", {
      timeout: 15000,
    });

    // F2L loading never flashes fake fallback U R U' R' before real imported cases appear
    await page.goto("/#/learn/f2l");
    const sawFakeFallback = await page.evaluate(() =>
      document.body.innerText.includes("U R U' R'"),
    );
    expect(sawFakeFallback).toBe(false);
    await expect(page.getByTestId("v3-collection-f2l")).toBeVisible();
  });

  test("TRAIN: lands in Full OLL Recognition, answers card, switches to Recall (Space safe)", async ({
    page,
  }) => {
    await page.setViewportSize({ width: 1280, height: 860 });
    await page.goto("/#/train");

    await expect(page.getByTestId("v3-train-room-recognition")).toBeVisible({ timeout: 15000 });
    const firstChoice = page.locator(".v3-choice-card").first();
    await expect(firstChoice).toBeVisible();
    await firstChoice.click();
    await expect(page.getByTestId("v3-train-feedback")).toBeVisible();

    // Switch to Recall and verify Space inside input never starts a timer
    await page.getByTestId("v3-train-tab-recall").click();
    await expect(page.getByTestId("v3-train-room-recall")).toBeVisible();
    const recallInput = page.getByTestId("v3-recall-input");
    await recallInput.fill("R U R' U R U2 R'");
    await page.keyboard.press("Space");
    await expect(recallInput).toHaveValue("R U R' U R U2 R' ");

    await page.getByTestId("v3-recall-reveal-btn").click();
    await expect(page.getByTestId("v3-recall-answer")).toBeVisible();
  });

  test("RACE & ME: Hub, Ghost Race, Analytics disclosure, Theme toggle & /#/v2/timer comparison isolation", async ({
    page,
  }) => {
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto("/#/race");

    await expect(page.getByTestId("v3-race-hub")).toBeVisible();
    await expect(page.getByTestId("v3-race-enter-battle")).toBeVisible();
    await expect(page.getByTestId("v3-race-card-ghost")).toBeVisible();
    await expect(page.getByTestId("v3-race-card-challenges")).toBeVisible();
    await expect(page.getByTestId("v3-race-card-community")).toBeVisible();

    await page.getByTestId("v3-race-card-ghost").click();
    await expect(page.getByTestId("v3-race-back-hub")).toBeVisible();

    // Navigate to ME and toggle theme
    await page.goto("/#/me");
    await expect(page.getByTestId("v3-screen-me")).toBeVisible();
    await page.getByTestId("v3-theme-toggle").click();
    await expect(page.locator("html")).toHaveAttribute("data-theme", "dark");

    // Progressive Analytics disclosure mounts full Analytics cleanly
    await page.getByTestId("v3-me-analytics-toggle").click();
    await expect(page.getByTestId("v3-me-analytics-panel")).toBeVisible({ timeout: 15000 });

    // Compare with A Perm 2 route mounts legacy v2 shell exclusively without v3-shell
    await page.getByTestId("v3-compare-v2-btn").click();
    await expect(page).toHaveURL(/#\/v2\/timer/);
    await expect(page.locator(".v3-shell")).toHaveCount(0);
    await expect(page.locator(".app-shell")).toBeVisible({ timeout: 15000 });
  });

  test("Reduced motion preference disables CSS transitions cleanly", async ({
    page,
  }) => {
    await page.emulateMedia({ reducedMotion: "reduce" });
    await page.goto("/#/solve");
    const transitionDur = await page
      .locator(".v3-topbar")
      .evaluate((el) => getComputedStyle(el).transitionDuration);
    expect(Number.parseFloat(transitionDur)).toBeLessThanOrEqual(0.001);
  });
});
