import { chooseOption } from "./chooseOption";
import { expect, test, type Page } from "@playwright/test";

async function seedTwoSessions(page: Page) {
  await page.evaluate(async () => {
    const now = Date.now();
    const solves = [
      ...Array.from({ length: 6 }, (_, i) => ({
        id: `alpha-${i}`,
        duration: 10500 + i * 250,
        scramble: "R U R' U'",
        completedAt: now - (6 - i) * 60_000,
        resultVersion: 2,
        inspectionPenalty: "none",
        manualPenalty: "none",
        eventId: "333",
        sessionId: "custom-alpha",
      })),
      ...Array.from({ length: 3 }, (_, i) => ({
        id: `main-${i}`,
        duration: 14500 + i * 300,
        scramble: "U2 F2 L2",
        completedAt: now - (3 - i) * 120_000,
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
            id: "custom-alpha",
            eventId: "333",
            name: "Alpha Drill",
            createdAt: now - 90000,
            updatedAt: now - 90000,
            archived: false,
          },
        ],
        selectedByEvent: { "333": "default-333" },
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

test.describe("Progress workspace: independent Analysis scope, subviews, and data tables", () => {
  test("changing Analysis scope never mutates Timer Recording session, subview routes sync, and charts provide data tables", async ({
    page,
  }) => {
    await page.setViewportSize({ width: 1280, height: 860 });
    await page.goto("/#/v2/timer");
    await expect(page.locator("#timer")).toHaveAttribute("aria-disabled", "false", {
      timeout: 30000,
    });
    await seedTwoSessions(page);
    await page.reload();
    await expect(page.locator("#timer")).toHaveAttribute("aria-disabled", "false", {
      timeout: 30000,
    });

    await expect(page.locator(".session-selector-trigger")).toContainText("Main Session");

    await page
      .locator(".sidebar-nav")
      .getByRole("button", { name: "Progress", exact: true })
      .click();
    await expect(page).toHaveURL(/#\/v2\/progress$/);
    await expect(page.getByRole("heading", { name: "Progress", level: 1 })).toBeVisible();
    await expect(page.getByTestId("progress-recording-badge")).toContainText("Main Session");

    // Switch Analysis scope to Alpha Drill -> Recording session stays Main Session!
    await chooseOption(page.getByLabel("Analysis scope"), "custom-alpha");
    await expect(page.locator(".analytics-scope-banner")).toContainText("Alpha Drill");
    await expect(page.locator(".analytics-scope-banner")).toContainText("6 solves");
    await expect(page.getByTestId("progress-recording-badge")).toContainText("Main Session");

    // Switch back to Timer -> Recording session is STILL Main Session!
    await page
      .locator(".sidebar-nav")
      .getByRole("button", { name: "Timer", exact: true })
      .click();
    await expect(page.locator(".session-selector-trigger")).toContainText("Main Session");

    // Return to Progress -> Analysis scope remained Alpha Drill!
    await page
      .locator(".sidebar-nav")
      .getByRole("button", { name: "Progress", exact: true })
      .click();
    await expect(page.getByLabel("Analysis scope")).toHaveAttribute("data-value", "custom-alpha");

    // Navigate Progress subview tabs with keyboard arrows + verify Charts tables & Compare
    const tablist = page.getByRole("tablist", { name: "Progress views" });
    const summaryTab = tablist.getByRole("tab", { name: "Summary" });
    await summaryTab.focus();
    await page.keyboard.press("ArrowRight");
    await expect(tablist.getByRole("tab", { name: "Charts" })).toHaveAttribute(
      "aria-selected",
      "true",
    );
    await expect(page).toHaveURL(/#\/v2\/progress\/charts$/);

    // One chart visible at a time + accessible table disclosure
    await expect(page.getByRole("heading", { name: "Solve Time Progression" })).toBeVisible();
    await expect(page.getByRole("heading", { name: "Rolling Averages" })).toHaveCount(0);
    await page.getByText(/Progression data table/).click();
    await expect(page.getByRole("table", { name: "Solve progression data" })).toBeVisible();
    await expect(
      page.getByRole("table", { name: "Solve progression data" }).locator("tbody tr"),
    ).toHaveCount(6);

    await page.getByRole("button", { name: "Distribution", exact: true }).click();
    await expect(page.getByRole("heading", { name: "Solve-Time Distribution" })).toBeVisible();
    await page.getByText(/Distribution buckets table/).click();
    await expect(page.getByRole("table", { name: "Solve-time distribution data" })).toBeVisible();

    // Compare subview
    await tablist.getByRole("tab", { name: "Compare" }).click();
    await expect(page).toHaveURL(/#\/v2\/progress\/compare$/);
    await expect(page.getByRole("heading", { name: /Session Comparison/ })).toBeVisible();

    // Sessions subview & explicit "Record here"
    await tablist.getByRole("tab", { name: "Sessions" }).click();
    await expect(page).toHaveURL(/#\/v2\/progress\/sessions$/);
    await page.reload();
    await expect(page).toHaveURL(/#\/v2\/progress\/sessions$/);
    await page.getByRole("button", { name: "Record here", exact: true }).click();
    await expect(page.getByTestId("progress-recording-badge")).toContainText("Alpha Drill");

    // Mobile horizontal fit across subviews
    await page.setViewportSize({ width: 390, height: 844 });
    for (const subTab of ["Summary", "Charts", "Compare", "Sessions"]) {
      await tablist.getByRole("tab", { name: subTab }).click();
      expect(
        await page.evaluate(
          () => document.documentElement.scrollWidth <= window.innerWidth,
        ),
      ).toBe(true);
    }
  });
});
