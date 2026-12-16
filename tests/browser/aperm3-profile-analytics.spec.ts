import { expect, test, type Page } from "@playwright/test";

async function seedSolves(page: Page) {
  await page.evaluate(async () => {
    const request = indexedDB.open("cubelab", 1);
    const db = await new Promise<IDBDatabase>((resolve, reject) => {
      request.onsuccess = () => resolve(request.result);
      request.onerror = () => reject(request.error);
      request.onupgradeneeded = () => request.result.createObjectStore("solves", { keyPath: "id" });
    });
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction("solves", "readwrite");
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
      const store = tx.objectStore("solves");
      [21400, 18100, 15800, 17100, 19000, 16500, 15500].forEach((duration, i) => store.put({
        id: `overview-fixture-${i}`,
        duration,
        completedAt: Date.now() - (i === 0 ? 45 * 86400000 : (8 - i) * 1000),
        scramble: "R U R'",
        resultVersion: 2,
        inspectionPenalty: "none",
        manualPenalty: i === 2 ? "+2" : i === 3 ? "dnf" : "none",
        eventId: "333",
        sessionId: "default-333",
      }));
    });
    db.close();
  });
}

for (const [width, height, colorScheme] of [
  [1280, 800, "dark"],
  [320, 740, "light"],
] as const) {
  test(`Profile Analytics keeps a concise summary and preserves details at ${width}px`, async ({ page }, info) => {
    await page.setViewportSize({ width, height });
    await page.emulateMedia({ colorScheme, reducedMotion: width === 320 ? "reduce" : "no-preference" });
    await page.goto("/#/solve");
    await seedSolves(page);
    await page.reload();
    await page.getByTestId("v3-topbar-account-btn").click();
    await page.getByRole("menuitem", { name: "Profile", exact: true }).click();
    await page.getByTestId("v3-profile-analytics-toggle").click();
    const panel = page.getByTestId("v3-profile-analytics-panel");
    const summary = panel.getByTestId("profile-analytics-essentials");
    await expect(summary.locator("dt")).toHaveText(["Personal best", "Latest Ao5", "Solves"]);
    await expect(summary.locator("dd").first()).toHaveText("15.50");
    await expect(summary.locator("dd").last()).toHaveText("7");
    await expect(panel.getByRole("heading", { name: "Progress", exact: true })).toHaveCount(0);
    await expect(panel.getByText("Ao100 (latest / best)", { exact: true })).toBeHidden();
    await expect(panel.getByRole("region", { name: "Recent solves", exact: true })).toBeHidden();
    await expect(panel.getByLabel("Analysis scope", { exact: true })).toBeHidden();
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(width);
    const tabRows = await panel.getByRole("tab").evaluateAll((tabs) =>
      new Set(tabs.map((tab) => tab.getBoundingClientRect().top)).size);
    expect(tabRows).toBe(1);
    await panel.evaluate((el) => el.scrollIntoView({ block: "center" }));
    await panel.screenshot({ path: info.outputPath("essentials.png") });

    await panel.getByText("More stats", { exact: true }).click();
    await expect(panel.getByText("Ao100 (latest / best)", { exact: true })).toBeVisible();
    await expect(panel.getByRole("region", { name: "Best session", exact: true })).toBeVisible();
    await expect(panel.getByRole("region", { name: "Recent solves", exact: true }).getByRole("listitem")).toHaveCount(5);
    await panel.getByText("More stats", { exact: true }).click();

    await panel.getByText("Filters", { exact: true }).click();
    await expect(panel.getByLabel("Analysis scope", { exact: true })).toBeVisible();
    if (width === 320) {
      await expect(panel.locator(".profile-analytics-filter-body")).toHaveCSS("animation-name", "none");
    }
    await panel.getByRole("button", { name: "7D", exact: true }).click();
    await expect(summary.locator("dd").last()).toHaveText("6");
    await expect(panel.getByTestId("progress-recording-badge")).toContainText("Main Session");
    await panel.getByText("Filters", { exact: true }).click();

    await panel.getByRole("tab", { name: "Charts", exact: true }).click();
    await expect(page).toHaveURL(/#\/profile\/charts$/);
    await panel.getByRole("button", { name: "Distribution", exact: true }).click();
    await expect(panel.getByRole("img", { name: "Solve-time distribution histogram" })).toBeVisible();
    await panel.getByRole("tab", { name: "Compare", exact: true }).click();
    await expect(panel.getByRole("heading", { name: /Session Comparison/ })).toBeVisible();
    await panel.getByRole("tab", { name: "Sessions", exact: true }).click();
    await panel.getByRole("button", { name: "Create, rename, or archive sessions" }).click();
    await expect(page.getByRole("dialog", { name: /Sessions/ })).toBeVisible();
    await page.keyboard.press("Escape");
    await expect(page.getByRole("dialog", { name: /Sessions/ })).toBeHidden();
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(width);
  });
}
