import { expect, test } from "@playwright/test";

test.describe("Algorithms canonical hierarchy, variants, filters, and demos", () => {
  test("Method -> Stage -> Collection -> Case URL hierarchy, ?variant= persistence, and return path", async ({
    page,
  }) => {
    await page.setViewportSize({ width: 1280, height: 860 });
    await page.goto("/#/v2/timer");
    await expect(page.locator("#timer")).toHaveAttribute("aria-disabled", "false", {
      timeout: 30000,
    });

    await page
      .locator(".sidebar-nav")
      .getByRole("button", { name: "Algorithms", exact: true })
      .click();
    await expect(page).toHaveURL(/#\/v2\/algorithms$/);

    // Open CFOP -> defaults to F2L workspace, then switch to Stage 4: PLL
    await page.getByRole("button", { name: /CFOP/i }).first().click();
    await expect(page).toHaveURL(/#\/v2\/algorithms\/cfop$/);

    await page.locator('.stage-nav-pill:has-text("4. PLL")').click();
    await expect(page).toHaveURL(/#\/v2\/algorithms\/cfop\/pll\/full$/);

    // Filter PLL and verify persistence across case detail navigation & Practice tab round-trip
    const pllSearch = page.getByLabel("Search cases");
    await expect(pllSearch).toBeVisible();
    await page.getByRole("button", { name: "Adjacent corner swap" }).click();
    await pllSearch.fill("T");
    const filteredCount = await page.locator(".case-tile").count();
    expect(filteredCount).toBeGreaterThan(0);
    expect(filteredCount).toBeLessThan(21);
    const tTile = page.getByRole("button", { name: "Open T PLL", exact: true });
    await expect(tTile).toBeVisible();

    // Open T PLL -> Back -> filters stay applied
    await tTile.click();
    await expect(page).toHaveURL(/#\/v2\/algorithms\/cfop\/pll\/full\/pll-t$/);
    await expect(
      page.getByRole("button", { name: "All methods", exact: true }),
    ).toBeVisible();
    await page.getByRole("button", { name: "PLL cases" }).click();
    await expect(page).toHaveURL(/#\/v2\/algorithms\/cfop\/pll\/full$/);
    await expect(page.getByLabel("Search cases")).toHaveValue("T");
    await expect(page.locator(".case-tile")).toHaveCount(filteredCount);

    // Switch to Practice and return to Algorithms -> filter & position remain preserved
    await page
      .locator(".sidebar-nav")
      .getByRole("button", { name: "Practice", exact: true })
      .click();
    await expect(page).toHaveURL(/#\/v2\/practice/);
    await page
      .locator(".sidebar-nav")
      .getByRole("button", { name: "Algorithms", exact: true })
      .click();
    await expect(page).toHaveURL(/#\/v2\/algorithms\/cfop\/pll\/full$/);
    await expect(page.getByLabel("Search cases")).toHaveValue("T");

    // Reset filter, open T PLL, verify single canonical Recommended algorithm UI, reload & Practice Execution round-trip
    await page.getByRole("button", { name: "All 21", exact: true }).click();
    await page.getByLabel("Search cases").fill("");
    await page.getByRole("button", { name: "Open T PLL", exact: true }).click();
    await expect(page).toHaveURL(/#\/v2\/algorithms\/cfop\/pll\/full\/pll-t$/);

    await expect(page.getByRole("heading", { name: "Recommended algorithm", exact: true })).toBeVisible();
    await expect(page.getByLabel("Algorithm alternative")).toHaveCount(0);
    const primaryNotation = ((await page.getByTestId("algorithm-notation").textContent()) ?? "").trim();
    expect(primaryNotation.length).toBeGreaterThan(0);

    // Reload preserves selected case with its single primary algorithm
    await page.reload();
    await expect(page).toHaveURL(/#\/v2\/algorithms\/cfop\/pll\/full\/pll-t$/);
    await expect(page.getByLabel("Algorithm alternative")).toHaveCount(0);
    await expect(page.getByTestId("algorithm-notation")).toHaveText(primaryNotation);

    // Launch Practice Execution from this exact case & return via browser Back
    await page.getByRole("button", { name: "Practice Execution" }).click();
    await expect(page).toHaveURL(/#\/v2\/practice\/execution/);
    await expect(page.getByLabel("Execution variant")).toHaveCount(0);
    await page.getByRole("button", { name: "Reveal algorithm", exact: true }).click();
    await expect(page.locator(".execution-reference .algorithm-notation")).toHaveText(primaryNotation);
    await page.goBack();
    await expect(page).toHaveURL(/#\/v2\/algorithms\/cfop\/pll\/full\/pll-t$/);
    await expect(page.getByTestId("algorithm-notation")).toHaveText(primaryNotation);
  });

  test("a fresh COLL deep link shows the canonical case algorithms", async ({ page }) => {
    await page.setViewportSize({ width: 1280, height: 860 });
    await page.goto("/#/v2/algorithms/library/coll");
    await expect(page).toHaveURL(/#\/v2\/algorithms\/library\/coll(?:\/full)?$/);
    await expect(page.locator(".case-tile")).toHaveCount(42, { timeout: 20000 });
    await expect(page.locator(".case-tile").filter({ hasText: /\d+\s+algorithms/i })).toHaveCount(0);
    await page.locator(".case-tile").first().click();
    await expect(page.getByRole("heading", { name: "Recommended algorithm", exact: true })).toBeVisible();
    await expect(page.getByLabel("Algorithm alternative")).toHaveCount(0);
  });

  test("OLL grid restores its scroll position when returning from a case", async ({
    page,
  }) => {
    await page.setViewportSize({ width: 1280, height: 860 });
    await page.goto("/#/v2/algorithms/cfop/oll/full");
    await expect(page.getByLabel("Search cases")).toBeVisible({ timeout: 20000 });

    await page.evaluate(() => window.scrollTo(0, 500));
    const scrolledBefore = await page.evaluate(() => window.scrollY);
    expect(scrolledBefore).toBeGreaterThan(200);

    await page.locator(".case-tile").last().click();
    await expect(page).toHaveURL(/#\/v2\/algorithms\/cfop\/oll\/full\/oll-/);

    await page.getByRole("button", { name: "OLL cases" }).click();
    await expect(page).toHaveURL(/#\/v2\/algorithms\/cfop\/oll\/full$/);
    await expect
      .poll(async () => page.evaluate(() => window.scrollY), { timeout: 5000 })
      .toBeGreaterThan(200);
  });

  test("Roux CMLL deep links, case return, and the First Block 3D demo", async ({ page }) => {
    await page.setViewportSize({ width: 1280, height: 860 });
    await page.goto("/#/v2/algorithms/roux/cmll/full");
    await expect(page.getByRole("heading", { name: /CMLL/i })).toBeVisible({ timeout: 20000 });
    await page.locator(".cmll-card").first().click();
    await expect(page).toHaveURL(/#\/v2\/algorithms\/roux\/cmll\/full\//);

    await page.getByRole("button", { name: /Back to CMLL cases/i }).click();
    await expect(page).toHaveURL(/#\/v2\/algorithms\/roux\/cmll\/full$/);

    await page.locator('.stage-nav-pill:has-text("1. First Block (FB)")').click();
    await expect(page).toHaveURL(/#\/v2\/algorithms\/roux\/fb$/);

    const demoTrigger = page.getByRole("button", { name: /Watch 3D Demo/i }).first();
    await demoTrigger.click();
    const demoDialog = page.getByRole("dialog");
    await expect(demoDialog).toBeVisible();
    await page.keyboard.press("Escape");
    await expect(demoDialog).toBeHidden();
    await expect(demoTrigger).toBeFocused();
  });

  test("CFOP F2L shows loading placeholder across rapid navigation without flashing U R U' R', and matches Execution", async ({
    page,
  }) => {
    test.setTimeout(45000);
    let releaseF2l!: () => void;
    const f2lGate = new Promise<void>((resolve) => {
      releaseF2l = resolve;
    });
    await page.route("**/algorithms/f2l-v1.json", async (route) => {
      await f2lGate;
      await route.continue();
    });

    await page.setViewportSize({ width: 1280, height: 860 });
    await page.goto("/#/v2/algorithms/cfop/f2l/full");
    await expect(page.locator(".f2l-card")).toHaveCount(41, { timeout: 20000 });

    await page.getByRole("button", { name: "Open F2L 2", exact: true }).click();
    await expect(page.getByRole("heading", { name: /F2L 2/i })).toBeVisible();
    await expect(page.getByTestId("f2l-algorithm-loading")).toBeVisible();
    await expect(page.getByTestId("algorithm-notation")).toHaveCount(0);
    await expect(page.locator(".in-stage-case-detail")).not.toContainText("U R U' R'");
    await expect(page.locator("twisty-player")).toHaveCount(0);
    await expect(page.getByRole("button", { name: "Copy algorithm", exact: true })).toHaveCount(0);
    await expect(
      page.getByRole("button", { name: "Practice Execution", exact: true }),
    ).toHaveCount(0);

    // Rapidly step F2L 2 -> 3 -> 4 -> 5 while f2l-v1.json is still pending
    for (let i = 0; i < 3; i++) {
      await page.getByRole("button", { name: "Next case", exact: true }).click();
    }
    await expect(page.getByRole("heading", { name: /F2L 5/i })).toBeVisible();
    await expect(page.getByTestId("f2l-algorithm-loading")).toBeVisible();
    await expect(page.getByTestId("algorithm-notation")).toHaveCount(0);
    await expect(page.locator(".in-stage-case-detail")).not.toContainText("U R U' R'");

    // Release fetch and confirm canonical F2L 5 algorithm renders + syncs with playback & Execution
    releaseF2l();
    await expect(page.getByTestId("f2l-algorithm-loading")).toHaveCount(0);
    await expect(page.getByTestId("algorithm-notation")).toHaveText("U' R U R' U2 R U' R'");
    await expect(page.locator(".in-stage-case-detail")).not.toContainText("U R U' R'");
    await expect(page.locator("twisty-player")).toHaveCount(1);
    await expect(page.locator(".viewer-status")).toContainText("Starting case", {
      timeout: 15000,
    });

    await page.getByRole("button", { name: "Practice Execution", exact: true }).click();
    await expect(page).toHaveURL(/#\/v2\/practice\/execution/);
    await page.getByRole("button", { name: "Reveal algorithm", exact: true }).click();
    await expect(page.locator(".execution-reference .algorithm-notation")).toHaveText(
      "U' R U R' U2 R U' R'",
    );
  });

  test("CFOP F2L shows error and retry state instead of fallback algorithm when fetch fails", async ({
    page,
  }) => {
    let attempts = 0;
    await page.route("**/algorithms/f2l-v1.json", async (route) => {
      attempts += 1;
      if (attempts === 1) {
        await route.fulfill({ status: 500, body: "Failed" });
        return;
      }
      await route.continue();
    });

    await page.setViewportSize({ width: 1280, height: 860 });
    await page.goto("/#/v2/algorithms/cfop/f2l/full/import-logiqx-f2l-5");

    const errorBanner = page.getByTestId("f2l-algorithm-error");
    await expect(errorBanner).toBeVisible({ timeout: 20000 });
    await expect(errorBanner).toHaveAttribute("role", "alert");
    await expect(page.getByTestId("algorithm-notation")).toHaveCount(0);
    await expect(page.locator("twisty-player")).toHaveCount(0);
    await expect(page.locator(".in-stage-case-detail")).not.toContainText("U R U' R'");

    await page.getByRole("button", { name: "Retry loading algorithm", exact: true }).click();
    await expect(errorBanner).toHaveCount(0);
    await expect(page.getByTestId("algorithm-notation")).toHaveText("U' R U R' U2 R U' R'");
    await expect(page.locator("twisty-player")).toHaveCount(1);
  });
});
