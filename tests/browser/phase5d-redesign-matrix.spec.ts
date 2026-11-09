import { test, expect, type Page } from "@playwright/test";
import { allMethods } from "./library-helpers";

async function ready(page: Page) {
  await page.goto("/");
  await expect(
    page.getByRole("button", { name: "Copy scramble", exact: true }),
  ).toBeEnabled({ timeout: 30000 });
}

test.describe("A Perm - Phase 5D Visual Matrix & UI/UX Reinvention", () => {
  test("Algorithms workspace: methods landing, stages, collection grid, case detail & 3D viewer", async ({ page }) => {
    await page.setViewportSize({ width: 1440, height: 900 });
    await ready(page);

    // 1. Methods landing (Light theme 1440)
    await page.getByRole("button", { name: "Algorithms", exact: true }).first().click();
    await allMethods(page);
    await expect(page.locator(".method-row")).toHaveCount(15);
    await page.screenshot({ path: "outputs/phase5d/algorithms-methods-1440-light.png" });

    // Methods landing (Dark theme 1440)
    await page.emulateMedia({ colorScheme: "dark" });
    await page.screenshot({ path: "outputs/phase5d/algorithms-methods-1440-dark.png" });

    // Methods landing (Mobile 390x844)
    await page.setViewportSize({ width: 390, height: 844 });
    await page.screenshot({ path: "outputs/phase5d/algorithms-methods-390-dark.png" });
    await page.emulateMedia({ colorScheme: "light" });
    await page.screenshot({ path: "outputs/phase5d/algorithms-methods-390-light.png" });

    // 2. CFOP method detail (Desktop 1440)
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.locator(".method-row").filter({ has: page.getByText("CFOP", { exact: true }) }).click();
    await expect(page.locator(".stage-list > li")).toHaveCount(4);
    await page.screenshot({ path: "outputs/phase5d/algorithms-cfop-detail-1440.png" });

    // 3. Collection grid: PLL (21 cases)
    await page.getByRole("button", { name: /^Full PLL/ }).click();
    await expect(page.locator(".case-tile")).toHaveCount(21);
    await page.screenshot({ path: "outputs/phase5d/algorithms-pll-grid-1440.png" });

    // Mobile PLL grid (390x844)
    await page.setViewportSize({ width: 390, height: 844 });
    await page.screenshot({ path: "outputs/phase5d/algorithms-pll-grid-390.png" });

    // Desktop OLL grid (57 cases)
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.getByRole("button", { name: "CFOP", exact: true }).click();
    await page.getByRole("button", { name: /^Full OLL/ }).click();
    await expect(page.locator(".case-tile")).toHaveCount(57);
    await page.screenshot({ path: "outputs/phase5d/algorithms-oll-grid-1440.png" });

    // Desktop F2L grid (41 cases)
    await page.getByRole("button", { name: "CFOP", exact: true }).click();
    await page.getByRole("button", { name: /F2L · front-right slot/ }).click();
    await expect(page.locator(".case-tile")).toHaveCount(41);
    await page.screenshot({ path: "outputs/phase5d/algorithms-f2l-grid-1440.png" });

    // 4. Case detail: PLL T-perm (Desktop 1440)
    await page.getByRole("button", { name: "Back to method", exact: true }).click();
    await page.getByRole("button", { name: /^Full PLL/ }).click();
    await page.getByRole("button", { name: "Open T PLL", exact: true }).click();
    await expect(page.locator(".case-detail-heading h2")).toContainText("T");
    await expect(page.getByTestId("algorithm-notation")).toBeVisible();
    await expect(page.getByRole("button", { name: "Practice Execution", exact: true })).toBeVisible();
    await page.screenshot({ path: "outputs/phase5d/algorithms-case-detail-1440.png" });

    // Case detail: Mobile (390x844)
    await page.setViewportSize({ width: 390, height: 844 });
    await page.screenshot({ path: "outputs/phase5d/algorithms-case-detail-390.png" });
  });

  test("Practice workspace: Setup, Recognition, Recall, Execution & Summary", async ({ page }) => {
    await page.setViewportSize({ width: 1440, height: 900 });
    await ready(page);

    // 1. Practice Setup screen
    await page.getByRole("button", { name: "Practice", exact: true }).first().click();
    await expect(page.getByRole("button", { name: "Start practice", exact: true })).toBeEnabled();
    await page.screenshot({ path: "outputs/phase5d/practice-setup-1440-light.png" });

    // Dark theme setup
    await page.emulateMedia({ colorScheme: "dark" });
    await page.screenshot({ path: "outputs/phase5d/practice-setup-1440-dark.png" });

    // Mobile setup (390x844)
    await page.setViewportSize({ width: 390, height: 844 });
    await page.screenshot({ path: "outputs/phase5d/practice-setup-390.png" });

    // 2. Recognition mode question (Desktop 1440)
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.emulateMedia({ colorScheme: "light" });
    await page.getByRole("button", { name: "Start practice", exact: true }).click();
    await expect(page.locator(".practice-answers button").first()).toBeEnabled();
    await page.screenshot({ path: "outputs/phase5d/practice-recognition-question-1440.png" });

    // Mobile recognition question
    await page.setViewportSize({ width: 390, height: 844 });
    await page.screenshot({ path: "outputs/phase5d/practice-recognition-question-390.png" });

    // Click first answer to trigger feedback
    await page.locator(".practice-answers button").first().click();
    await expect(page.locator(".practice-feedback")).toBeVisible();
    await page.screenshot({ path: "outputs/phase5d/practice-recognition-feedback-390.png" });

    // End session for summary screen
    await page.getByRole("button", { name: "End session", exact: true }).click();
    await expect(page.locator(".practice-summary")).toBeVisible();
    await page.screenshot({ path: "outputs/phase5d/practice-summary-390.png" });

    // 3. Recall mode
    await page.getByRole("button", { name: "New session", exact: true }).click();
    await page.getByLabel("Practice mode", { exact: true }).selectOption("recall");
    await page.getByRole("button", { name: "Start practice", exact: true }).click();
    await expect(page.getByRole("button", { name: "Reveal algorithm", exact: true })).toBeEnabled();
    await page.screenshot({ path: "outputs/phase5d/practice-recall-question-390.png" });

    await page.getByRole("button", { name: "Reveal algorithm", exact: true }).click();
    await expect(page.getByRole("button", { name: "Got it", exact: true })).toBeEnabled();
    await page.screenshot({ path: "outputs/phase5d/practice-recall-revealed-390.png" });

    await page.getByRole("button", { name: "End session", exact: true }).click();
  });

  test("Execution workspace: execution timer, physical setup, history & penalty colors", async ({ page }) => {
    await page.setViewportSize({ width: 1440, height: 900 });
    await ready(page);

    await page.getByRole("button", { name: "Practice", exact: true }).first().click();
    await page.getByLabel("Practice mode", { exact: true }).filter({ visible: true }).selectOption("execution");
    await expect(page.locator("#execution-timer")).toHaveAttribute("aria-disabled", "false");

    await page.screenshot({ path: "outputs/phase5d/execution-workspace-1440-light.png" });

    // Perform first execution solve
    await page.keyboard.down("Space");
    await expect(page.locator("#execution-timer")).toHaveClass(/ready/);
    await page.keyboard.up("Space");
    await expect(page.locator("#execution-timer")).toHaveClass(/running/);
    await page.waitForTimeout(100);
    await page.keyboard.press("Space");
    await expect(page.locator("#execution-timer")).toHaveClass(/stopped/);
    await expect(page.locator(".execution-history li")).toHaveCount(1);

    // Apply +2 penalty and verify yellow/amber styling
    await page.locator('[aria-label="Execution result penalty"]').getByRole("button", { name: "+2", exact: true }).click();
    await expect(page.locator(".execution-history strong").first()).toHaveClass(/penalty-plus2/);
    await page.screenshot({ path: "outputs/phase5d/execution-plus2-yellow.png" });

    // Open history item details and select DNF penalty
    await page.locator(".execution-history details").first().locator("summary").click();
    await page.locator(".execution-history select").first().selectOption("dnf");
    await expect(page.locator(".execution-history strong").first()).toHaveClass(/penalty-dnf/);
    await page.screenshot({ path: "outputs/phase5d/execution-dnf-red.png" });

    // Dark theme execution
    await page.emulateMedia({ colorScheme: "dark" });
    await page.screenshot({ path: "outputs/phase5d/execution-workspace-1440-dark.png" });
  });

  test("Settings modal: desktop floating card, mobile full viewport, scrolling & WCA regulations link", async ({ page }) => {
    // 1. Desktop floating card (1440x900)
    await page.setViewportSize({ width: 1440, height: 900 });
    await ready(page);
    await page.getByRole("button", { name: "Settings", exact: true }).click();
    await expect(page.locator("dialog.settings-dialog")).toBeVisible();
    await page.screenshot({ path: "outputs/phase5d/settings-desktop-1440.png" });

    // Dismiss by clicking close
    await page.getByRole("button", { name: "Close settings", exact: true }).click();
    await expect(page.locator("dialog.settings-dialog")).not.toBeVisible();

    // 2. Mobile full-viewport modal (390x844)
    await page.setViewportSize({ width: 390, height: 844 });
    await page.getByRole("button", { name: "Settings", exact: true }).click();
    await expect(page.locator("dialog.settings-dialog")).toBeVisible();
    await page.screenshot({ path: "outputs/phase5d/settings-mobile-top-390.png" });

    // Scroll to bottom and check WCA regulations link
    await page.locator(".settings-body").evaluate((el) => { el.scrollTop = el.scrollHeight; });
    const wcaLink = page.getByRole("link", { name: /WCA Regulations/i });
    await expect(wcaLink).toBeVisible();
    await page.screenshot({ path: "outputs/phase5d/settings-mobile-bottom-390.png" });
    await page.getByRole("button", { name: "Close settings", exact: true }).click();
    await expect(page.locator("dialog.settings-dialog")).not.toBeVisible();

    // 3. Short landscape mobile (667x375)
    await page.setViewportSize({ width: 667, height: 375 });
    await page.getByRole("button", { name: "Settings", exact: true }).click();
    await expect(page.locator("dialog.settings-dialog")).toBeVisible();
    await page.screenshot({ path: "outputs/phase5d/settings-landscape-667x375.png" });
    await page.locator(".settings-body").evaluate((el) => { el.scrollTop = el.scrollHeight; });
    await expect(wcaLink).toBeVisible();
    await page.getByRole("button", { name: "Close settings", exact: true }).click();

    // 4. Narrow mobile (320x640)
    await page.setViewportSize({ width: 320, height: 640 });
    await page.getByRole("button", { name: "Settings", exact: true }).click();
    await expect(page.locator("dialog.settings-dialog")).toBeVisible();
    await page.screenshot({ path: "outputs/phase5d/settings-narrow-320x640.png" });
    await page.getByRole("button", { name: "Close settings", exact: true }).click();
  });

  test("Semantic Penalty Colors verification: DNF is RED, +2 is YELLOW/AMBER across desktop & mobile", async ({ page }) => {
    await page.setViewportSize({ width: 1440, height: 900 });
    await ready(page);

    // Run a solve to trigger post-solve actions
    await page.keyboard.down("Space");
    await expect(page.locator(".timer-area")).toHaveClass(/ready/);
    await page.keyboard.up("Space");
    await expect(page.locator(".timer-area")).toHaveClass(/running/);
    await page.waitForTimeout(100);
    await page.keyboard.press("Space");
    await expect(page.locator(".post-solve-actions")).toBeVisible();

    // Check post-solve buttons
    const plus2Btn = page.locator(".post-solve-actions .result-\\+2");
    const dnfBtn = page.locator(".post-solve-actions .result-dnf");
    await expect(plus2Btn).toBeVisible();
    await expect(dnfBtn).toBeVisible();

    // Color verification in Light Theme
    const plus2ColorLight = await plus2Btn.evaluate((el) => window.getComputedStyle(el).color);
    const dnfColorLight = await dnfBtn.evaluate((el) => window.getComputedStyle(el).color);

    // Light mode: +2 is #b45309 -> rgb(180, 83, 9) (amber/yellow)
    expect(plus2ColorLight).toBe("rgb(180, 83, 9)");
    // Light mode: DNF is #dc2626 -> rgb(220, 38, 38) (red)
    expect(dnfColorLight).toBe("rgb(220, 38, 38)");

    // Switch to dark theme via Settings dialog
    await page.getByRole("button", { name: "Settings", exact: true }).click();
    await page.locator("select#appearance").selectOption("dark");
    await page.getByRole("button", { name: "Close settings", exact: true }).click();

    // Color verification in Dark Theme on post-solve buttons
    const plus2ColorDark = await plus2Btn.evaluate((el) => window.getComputedStyle(el).color);
    const dnfColorDark = await dnfBtn.evaluate((el) => window.getComputedStyle(el).color);

    // Dark mode: +2 is amber/yellow (sRGB rgb(251, 191, 36), rgb(217, 140, 23), or wide-gamut rgb(238, 171, 31))
    expect(["rgb(251, 191, 36)", "rgb(217, 140, 23)", "rgb(238, 171, 31)"]).toContain(plus2ColorDark);
    // Dark mode: DNF is red (#f87171 / wide-gamut rgb(243, 99, 99))
    expect(["rgb(248, 113, 113)", "rgb(243, 99, 99)"]).toContain(dnfColorDark);

    await page.screenshot({ path: "outputs/phase5d/penalties-timer-post-solve-dark.png" });

    // Switch back to light theme via Settings
    await page.getByRole("button", { name: "Settings", exact: true }).click();
    await page.locator("select#appearance").selectOption("light");
    await page.getByRole("button", { name: "Close settings", exact: true }).click();

    // Apply +2 penalty
    await plus2Btn.click();
    await expect(page.locator(".solve-list strong").first()).toHaveClass(/penalty-plus2/);
    const solvePlus2Color = await page.locator(".solve-list strong").first().evaluate((el) => window.getComputedStyle(el).color);
    expect(solvePlus2Color).toBe("rgb(180, 83, 9)");

    await page.screenshot({ path: "outputs/phase5d/penalties-history-plus2-light.png" });

    // Open solve details and switch penalty to DNF
    await page.locator(".solve-list details").first().locator("summary").click();
    await page.locator(".solve-list details select").first().selectOption("dnf");
    await expect(page.locator(".solve-list strong").first()).toHaveClass(/penalty-dnf/);
    const solveDnfColor = await page.locator(".solve-list strong").first().evaluate((el) => window.getComputedStyle(el).color);
    expect(solveDnfColor).toBe("rgb(220, 38, 38)");

    await page.screenshot({ path: "outputs/phase5d/penalties-history-dnf-light.png" });
  });
});
