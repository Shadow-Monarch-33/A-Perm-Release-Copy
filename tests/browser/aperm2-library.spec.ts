import { expect, test } from "@playwright/test";

test.describe("Algorithms canonical hierarchy, variants, filters, and demos", () => {
  test("Method -> Stage -> Collection -> Case URL hierarchy, ?variant= persistence, and return path", async ({
    page,
  }) => {
    await page.setViewportSize({ width: 1280, height: 860 });
    await page.goto("/");
    await expect(page.locator("#timer")).toHaveAttribute("aria-disabled", "false", {
      timeout: 30000,
    });

    await page
      .locator(".sidebar-nav")
      .getByRole("button", { name: "Algorithms", exact: true })
      .click();
    await expect(page).toHaveURL(/#\/algorithms$/);

    // Open CFOP -> defaults to F2L workspace, then switch to Stage 4: PLL
    await page.getByRole("button", { name: /CFOP/i }).first().click();
    await expect(page).toHaveURL(/#\/algorithms\/cfop$/);

    await page.locator('.stage-nav-pill:has-text("4. PLL")').click();
    await expect(page).toHaveURL(/#\/algorithms\/cfop\/pll\/full$/);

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
    await expect(page).toHaveURL(/#\/algorithms\/cfop\/pll\/full\/pll-t$/);
    await expect(
      page.getByRole("button", { name: "All methods", exact: true }),
    ).toBeVisible();
    await page.getByRole("button", { name: "PLL cases" }).click();
    await expect(page).toHaveURL(/#\/algorithms\/cfop\/pll\/full$/);
    await expect(page.getByLabel("Search cases")).toHaveValue("T");
    await expect(page.locator(".case-tile")).toHaveCount(filteredCount);

    // Switch to Practice and return to Algorithms -> filter & position remain preserved
    await page
      .locator(".sidebar-nav")
      .getByRole("button", { name: "Practice", exact: true })
      .click();
    await expect(page).toHaveURL(/#\/practice/);
    await page
      .locator(".sidebar-nav")
      .getByRole("button", { name: "Algorithms", exact: true })
      .click();
    await expect(page).toHaveURL(/#\/algorithms\/cfop\/pll\/full$/);
    await expect(page.getByLabel("Search cases")).toHaveValue("T");

    // Reset filter, open T PLL, pick an alternative variant, verify URL + reload + Practice Execution round-trip
    await page.getByRole("button", { name: "All 21", exact: true }).click();
    await page.getByLabel("Search cases").fill("");
    await page.getByRole("button", { name: "Open T PLL", exact: true }).click();
    await expect(page).toHaveURL(/#\/algorithms\/cfop\/pll\/full\/pll-t$/);

    const variantSelect = page.getByLabel("Algorithm alternative");
    await expect(variantSelect).toBeVisible();
    const optionValues = await variantSelect
      .locator("option")
      .evaluateAll((opts) => opts.map((o) => (o as HTMLOptionElement).value));
    expect(optionValues.length).toBeGreaterThan(1);
    const chosenVariant = optionValues[1];
    await variantSelect.selectOption(chosenVariant);
    await expect(page).toHaveURL(
      new RegExp(
        `#\\/algorithms\\/cfop\\/pll\\/full\\/pll-t\\?variant=${encodeURIComponent(chosenVariant).replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}`,
      ),
    );

    // Reload preserves selected case AND selected alternative variant
    await page.reload();
    await expect(page).toHaveURL(/#\/algorithms\/cfop\/pll\/full\/pll-t\?variant=/);
    await expect(page.getByLabel("Algorithm alternative")).toHaveValue(chosenVariant);

    // Launch Practice Execution from this exact case & return via browser Back
    await page.getByRole("button", { name: "Practice Execution" }).click();
    await expect(page).toHaveURL(/#\/practice\/execution/);
    await page.goBack();
    await expect(page).toHaveURL(/#\/algorithms\/cfop\/pll\/full\/pll-t\?variant=/);
    await expect(page.getByLabel("Algorithm alternative")).toHaveValue(chosenVariant);
  });

  test("grid scroll return position, Roux CMLL route hierarchy, and 3D demo dialog lifecycle", async ({
    page,
  }) => {
    await page.setViewportSize({ width: 1280, height: 860 });
    await page.goto("/#/algorithms/cfop/oll/full");
    await expect(page.getByLabel("Search cases")).toBeVisible({ timeout: 20000 });

    await page.evaluate(() => window.scrollTo(0, 500));
    const scrolledBefore = await page.evaluate(() => window.scrollY);
    expect(scrolledBefore).toBeGreaterThan(200);

    await page.locator(".case-tile").last().click();
    await expect(page).toHaveURL(/#\/algorithms\/cfop\/oll\/full\/oll-/);

    await page.getByRole("button", { name: "OLL cases" }).click();
    await expect(page).toHaveURL(/#\/algorithms\/cfop\/oll\/full$/);
    await expect
      .poll(async () => page.evaluate(() => window.scrollY), { timeout: 5000 })
      .toBeGreaterThan(200);

    // Deep link Roux CMLL and First Block 3D Demo dialog
    await page.goto("/#/algorithms/roux/cmll/full");
    await expect(page.getByRole("heading", { name: /CMLL/i })).toBeVisible({ timeout: 20000 });
    await page.locator(".cmll-card").first().click();
    await expect(page).toHaveURL(/#\/algorithms\/roux\/cmll\/full\//);

    await page.getByRole("button", { name: /Back to CMLL cases/i }).click();
    await expect(page).toHaveURL(/#\/algorithms\/roux\/cmll\/full$/);

    await page.locator('.stage-nav-pill:has-text("1. First Block (FB)")').click();
    await expect(page).toHaveURL(/#\/algorithms\/roux\/fb$/);

    const demoTrigger = page.getByRole("button", { name: /Watch 3D Demo/i }).first();
    await demoTrigger.click();
    const demoDialog = page.getByRole("dialog");
    await expect(demoDialog).toBeVisible();
    await page.keyboard.press("Escape");
    await expect(demoDialog).toBeHidden();
    await expect(demoTrigger).toBeFocused();
  });
});
