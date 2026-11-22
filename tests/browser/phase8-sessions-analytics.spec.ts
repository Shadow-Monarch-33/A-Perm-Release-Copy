import { expect, test, type Page } from "@playwright/test";

async function waitTimerReady(page: Page) {
  await expect(page.locator(".scramble-text")).not.toHaveText(
    "Preparing scramble…",
    { timeout: 15000 },
  );
}

async function runQuickSolve(page: Page, holdMs = 350, solveMs = 240) {
  await page.evaluate(() => {
    if (document.activeElement instanceof HTMLElement) {
      document.activeElement.blur();
    }
  });
  await page.keyboard.down("Space");
  await page.waitForTimeout(holdMs);
  await page.keyboard.up("Space");
  await expect(page.locator(".timer-area.running .timer-digits")).toBeVisible();
  await page.waitForTimeout(solveMs);
  await page.keyboard.press("Space");
}

async function seedMultiSessionSolves(page: Page) {
  await page.evaluate(async () => {
    const now = Date.now();
    const solves = [
      // 12 solves in custom-morning
      ...Array.from({ length: 12 }, (_, i) => ({
        id: `m-${i}`,
        duration: 11200 + ((i * 370) % 2400),
        scramble: "R U R' U' F2 L2",
        completedAt: now - (12 - i) * 3600_000,
        resultVersion: 2,
        inspectionPenalty: "none",
        manualPenalty: i === 3 ? "+2" : i === 8 ? "dnf" : "none",
        eventId: "333",
        sessionId: "custom-morning",
      })),
      // 6 solves in default-333 (Main Session)
      ...Array.from({ length: 6 }, (_, i) => ({
        id: `d-${i}`,
        duration: 13400 + i * 300,
        scramble: "U2 R2 F' B D",
        completedAt: now - (6 - i) * 7200_000,
        resultVersion: 2,
        inspectionPenalty: "none",
        manualPenalty: "none",
        eventId: "333",
        sessionId: "default-333",
      })),
    ];

    localStorage.setItem(
      "cubelab-sessions",
      JSON.stringify({
        version: 1,
        sessions: [
          {
            id: "default-333",
            eventId: "333",
            name: "Main Session",
            createdAt: now - 100000,
            updatedAt: now - 100000,
            archived: false,
            isDefault: true,
          },
          {
            id: "custom-morning",
            eventId: "333",
            name: "Morning Practice",
            createdAt: now - 90000,
            updatedAt: now - 90000,
            archived: false,
          },
        ],
        selectedByEvent: { "333": "custom-morning" },
      }),
    );

    await new Promise<void>((resolve, reject) => {
      const req = indexedDB.open("cubelab", 1);
      req.onupgradeneeded = () => {
        if (!req.result.objectStoreNames.contains("solves")) {
          req.result.createObjectStore("solves", { keyPath: "id" });
        }
      };
      req.onsuccess = () => {
        const db = req.result;
        const tx = db.transaction("solves", "readwrite");
        const store = tx.objectStore("solves");
        for (const s of solves) store.put(s);
        tx.oncomplete = () => {
          db.close();
          resolve();
        };
        tx.onerror = () => reject(tx.error);
      };
      req.onerror = () => reject(req.error);
    });
  });
}

test.describe("Phase 8: Named Sessions & Advanced Performance Analytics", () => {
  test("1. Session creation, solve attribution, isolation, rename, archive/restore, and persistence", async ({
    page,
  }) => {
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto("/");
    await waitTimerReady(page);

    // Open session selector and create "Morning Practice"
    await page.locator(".session-selector-trigger").click();
    await page.getByLabel("New session name").fill("Morning Practice");
    await page.getByRole("button", { name: "Create" }).click();
    await expect(page.locator(".session-selector-trigger")).toContainText(
      "Morning Practice",
    );
    await page.screenshot({
      path: "outputs/phase8/timer-session-selector-1440.png",
    });

    // Close popover with Escape
    await page.keyboard.press("Escape");

    // Complete a solve inside Morning Practice
    await runQuickSolve(page);
    await expect(page.locator(".solve-list > li")).toHaveCount(1);

    // Switch to Main Session -> history is isolated
    await page.locator(".session-selector-trigger").click();
    await page
      .locator(".session-popover .session-select-btn")
      .filter({ hasText: "Main Session" })
      .click();
    await expect(page.locator(".session-selector-trigger")).toContainText(
      "Main Session",
    );
    await expect(page.locator(".solve-list > li")).toHaveCount(0);

    // Switch back to Morning Practice and reload -> solve persists
    await page.locator(".session-selector-trigger").click();
    await page
      .locator(".session-select-btn")
      .filter({ hasText: "Morning Practice" })
      .click();
    await expect(page.locator(".solve-list > li")).toHaveCount(1);

    await page.reload();
    await waitTimerReady(page);
    await expect(page.locator(".session-selector-trigger")).toContainText(
      "Morning Practice",
    );
    await expect(page.locator(".solve-list > li")).toHaveCount(1);

    // Rename, archive, and restore
    await page.locator(".session-selector-trigger").click();
    await page.getByLabel("Rename Morning Practice").click();
    await page.getByLabel("Rename session").fill("Evening Practice");
    await page.getByRole("button", { name: "Save" }).click();
    await expect(page.locator(".session-selector-trigger")).toContainText(
      "Evening Practice",
    );

    await page.getByLabel("Archive Evening Practice").click();
    await expect(page.locator(".session-selector-trigger")).toContainText(
      "Main Session",
    );
    await expect(page.locator(".solve-list > li")).toHaveCount(0);

    await page.getByLabel("Restore Evening Practice").click();
    await page
      .locator(".session-select-btn")
      .filter({ hasText: "Evening Practice" })
      .click();
    await expect(page.locator(".solve-list > li")).toHaveCount(1);
  });

  test("2. Puzzle isolation: 2x2 sessions and solves never leak into 3x3", async ({
    page,
  }) => {
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto("/");
    await waitTimerReady(page);

    // Switch to 2x2
    await page.locator(".puzzle-selector-trigger").click();
    await page.getByRole("option", { name: /2×2×2/ }).click();
    await waitTimerReady(page);

    // Create 2x2 session and solve
    await page.locator(".session-selector-trigger").click();
    await page.getByLabel("New session name").fill("Ortega Practice");
    await page.getByRole("button", { name: "Create" }).click();
    await page.keyboard.press("Escape");
    await runQuickSolve(page);
    await expect(page.locator(".solve-list > li")).toHaveCount(1);

    // Switch back to 3x3 -> 2x2 session & solve absent
    await page.locator(".puzzle-selector-trigger").click();
    await page.getByRole("option", { name: /3×3×3/ }).click();
    await waitTimerReady(page);
    await expect(page.locator(".session-selector-trigger")).toContainText(
      "Main Session",
    );
    await expect(page.locator(".solve-list > li")).toHaveCount(0);

    // Switch back to 2x2 -> Ortega Practice and its solve return
    await page.locator(".puzzle-selector-trigger").click();
    await page.getByRole("option", { name: /2×2×2/ }).click();
    await waitTimerReady(page);
    await expect(page.locator(".session-selector-trigger")).toContainText(
      "Ortega Practice",
    );
    await expect(page.locator(".solve-list > li")).toHaveCount(1);
  });

  test("3. Analytics empty state, seeded charts, filters, comparison, penalty/delete recalculation & screenshots", async ({
    page,
  }) => {
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto("/");
    await waitTimerReady(page);

    // Check empty Analytics state first
    await page.locator(".sidebar-nav .nav-item").filter({ hasText: "Progress" }).click();
    await expect(page.locator(".analytics-empty")).toBeVisible();
    await page.screenshot({ path: "outputs/phase8/analytics-empty-1440.png" });

    // Seed multi-session solves & reload
    await seedMultiSessionSolves(page);
    await page.reload();
    await waitTimerReady(page);

    // Navigate to Analytics Summary first
    await page.locator(".sidebar-nav .nav-item").filter({ hasText: "Progress" }).click();
    await expect(page.locator(".analytics-scope-banner")).toContainText(
      "Morning Practice",
    );
    await expect(page.locator(".analytics-scope-banner")).toContainText(
      "12 solves",
    );

    // Inspect Charts subview & switch Rolling Averages -> Ao12 & Distribution
    await page.getByRole("tablist", { name: "Progress views" }).getByRole("tab", { name: "Charts" }).click();
    await expect(page.getByRole("heading", { name: "Solve Time Progression" })).toBeVisible();
    await page.getByRole("button", { name: "Rolling Averages", exact: true }).click();
    await expect(page.getByRole("heading", { name: "Rolling Averages" })).toBeVisible();

    // Switch rolling average to Ao12
    const rollingCard = page
      .locator(".analytics-card")
      .filter({ hasText: "Rolling Averages" });
    await rollingCard.getByRole("button", { name: "Ao12", exact: true }).click();
    await expect(rollingCard.locator(".chart-inspector")).toContainText("Ao12:");

    await page.getByRole("button", { name: "Distribution", exact: true }).click();
    await expect(page.getByRole("heading", { name: "Solve-Time Distribution" })).toBeVisible();

    // Inspect Compare subview
    await page.getByRole("tablist", { name: "Progress views" }).getByRole("tab", { name: "Compare" }).click();
    await expect(page.getByRole("heading", { name: /Session Comparison/ })).toBeVisible();

    // Return to Summary for screenshots and KPI assertions
    await page.getByRole("tablist", { name: "Progress views" }).getByRole("tab", { name: "Summary" }).click();

    // Desktop light screenshot
    await page.screenshot({
      path: "outputs/phase8/analytics-desktop-light-1440.png",
      fullPage: true,
    });

    // Desktop dark screenshot
    await page.locator(".theme-toggle").click();
    await page.screenshot({
      path: "outputs/phase8/analytics-desktop-dark-1440.png",
      fullPage: true,
    });
    await page.locator(".theme-toggle").click();

    // Session manager modal screenshot
    await page.getByRole("button", { name: "Manage sessions" }).click();
    await expect(page.getByRole("dialog", { name: "3×3×3 Sessions" })).toBeVisible();
    await page.screenshot({
      path: "outputs/phase8/analytics-session-manager-1440.png",
    });
    await page.getByLabel("Close session manager").click();

    // Test date filter & All Sessions scope
    await page.getByRole("button", { name: "7D", exact: true }).click();
    await expect(page.locator(".analytics-scope-banner")).toContainText("Last 7 days");
    await page.getByLabel("Analysis scope").selectOption("__all__");
    await expect(page.locator(".analytics-scope-banner")).toContainText("18 solves");
    await page.getByLabel("Analysis scope").selectOption("custom-morning");

    // Edit penalty on Timer and verify Analytics updates
    await page.locator(".sidebar-nav .nav-item").filter({ hasText: "Timer" }).click();
    await page.locator(".solve-list > li").first().locator("summary").click();
    await page.locator(".solve-list > li").first().locator(".penalty-select").selectOption("dnf");

    await page.locator(".sidebar-nav .nav-item").filter({ hasText: "Progress" }).click();
    await expect(page.locator(".analytics-kpi-grid")).toContainText("2 DNF");

    // Delete a solve and verify recalculation
    await page.locator(".sidebar-nav .nav-item").filter({ hasText: "Timer" }).click();
    await page.locator(".solve-list > li").first().locator(".delete").click();
    await page.getByRole("dialog").getByRole("button", { name: "Delete solve" }).click();
    await page.locator(".sidebar-nav .nav-item").filter({ hasText: "Progress" }).click();
    await expect(page.locator(".analytics-scope-banner")).toContainText("11 solves");

    // Mobile responsive checks: 390x844 and 320x640
    await page.setViewportSize({ width: 390, height: 844 });
    expect(
      await page.evaluate(
        () => document.documentElement.scrollWidth <= window.innerWidth,
      ),
    ).toBe(true);
    await page.screenshot({
      path: "outputs/phase8/analytics-mobile-390.png",
      fullPage: true,
    });

    await page.setViewportSize({ width: 320, height: 640 });
    expect(
      await page.evaluate(
        () => document.documentElement.scrollWidth <= window.innerWidth,
      ),
    ).toBe(true);
    await page.screenshot({
      path: "outputs/phase8/analytics-mobile-320.png",
      fullPage: true,
    });

    // Switch back to Timer at 390px and switch session
    await page.setViewportSize({ width: 390, height: 844 });
    await page.locator(".mobile-nav-item").filter({ hasText: "Timer" }).click();
    await page.locator(".session-selector-trigger").click();
    await page
      .locator(".session-popover .session-select-btn")
      .filter({ hasText: "Main Session" })
      .click();
    await expect(page.locator(".session-selector-trigger")).toContainText(
      "Main Session",
    );
    await page.screenshot({
      path: "outputs/phase8/timer-after-session-switch-390.png",
    });
  });
});
