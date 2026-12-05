import { expect, test } from "@playwright/test";

test("Profile trend shows labelled axes, real Ao5, and accessible point details", async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 720 });
  await page.goto("/#/profile");
  await expect(page.getByTestId("v3-profile-empty")).toBeVisible();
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
      [25_920, 18_820, 23_410, 20_300, 19_700, 18_550, 19_350].forEach((duration, i) => store.put({
        id: `trend-test-${i}`, duration, completedAt: Date.now() - (8 - i) * 1000,
        scramble: "R U R'", resultVersion: 2, inspectionPenalty: "none",
        manualPenalty: i === 2 ? "DNF" : "none", eventId: "333", sessionId: "default-333",
      }));
    });
    db.close();
  });
  await page.reload();
  const trend = page.locator(".v3-profile-band-trend");
  const plot = trend.getByRole("slider", { name: "Explore solve times" });
  await expect(plot).toBeVisible();
  await expect(trend.getByText("Time (s)", { exact: true })).toBeVisible();
  await expect(trend.getByText("Solve number", { exact: true })).toBeVisible();
  await expect(trend.getByText(/Last \d+ valid solves/)).toHaveCount(0);
  await expect(trend.getByText("Ao5", { exact: true })).toBeVisible();
  await plot.focus();
  await plot.press("End");
  await expect(plot).toHaveAttribute("aria-valuetext", /19\.35s/);
  await plot.press("Home");
  await expect(plot).toHaveAttribute("aria-valuetext", /25\.92s/);
  await expect(trend.locator(".v3-profile-trend-tooltip")).toContainText("25.92s");
  await plot.press("Escape");
  await expect(trend.locator(".v3-profile-trend-tooltip")).toHaveCount(0);
  const rect = (await plot.boundingBox())!;
  const cardRect = (await trend.boundingBox())!;
  expect(rect.width).toBeGreaterThan(cardRect.width * 0.8);
  expect(rect.x + rect.width).toBeLessThanOrEqual(320);
});
