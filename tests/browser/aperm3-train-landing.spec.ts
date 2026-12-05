import { expect, test } from "@playwright/test";

for (const [width, height] of [[1440, 900], [768, 720], [320, 568]]) {
  test(`Train opens a drill chooser without generating a case at ${width}×${height}`, async ({ page }) => {
    await page.setViewportSize({ width, height });
    await page.addInitScript(() => {
      const put = IDBObjectStore.prototype.put;
      const globals = window as unknown as { trainPracticeWrites: number };
      globals.trainPracticeWrites = 0;
      IDBObjectStore.prototype.put = function (...args: Parameters<IDBObjectStore["put"]>) {
        if (this.transaction.db.name === "cubelab-practice") globals.trainPracticeWrites++;
        return put.apply(this, args);
      };
    });
    await page.goto("/#/solve");
    await page.getByRole("button", { name: /Train recognition, recall/ }).filter({ visible: true }).click();
    const home = page.getByTestId("v3-train-home");
    const options = home.getByRole("navigation", { name: "Training drills" }).getByRole("link");
    await expect(home).toBeVisible();
    await expect(options).toHaveCount(3);
    for (const name of ["Recognition", "Recall", "Execution"]) {
      const link = options.filter({ hasText: name });
      await expect(link).toHaveAccessibleName(new RegExp(`^${name} `));
      const title = link.locator("strong");
      expect(await title.evaluate((node) => node.scrollWidth <= node.clientWidth)).toBe(true);
    }
    await expect(page.locator(".v3-train-cube-mat, .v3-exec-timer-wrap")).toHaveCount(0);
    await page.keyboard.press("1");
    const rect = (await options.last().boundingBox())!;
    const mobileNav = page.locator(".v3-mobile-nav");
    const usableBottom = await mobileNav.isVisible() ? (await mobileNav.boundingBox())!.y : height;
    expect(rect.y + rect.height).toBeLessThan(usableBottom + 1);
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(width);
    expect(await page.evaluate(() => (window as unknown as { trainPracticeWrites: number }).trainPracticeWrites)).toBe(0);
    await page.reload();
    await expect(home).toBeVisible();
    await expect(page.getByTestId("v3-train-room-recognition")).toHaveCount(0);
  });
}

test("Train only resumes a saved review when asked, and named links still open directly", async ({ page }) => {
  await page.goto("/#/train");
  await page.getByTestId("v3-train-start-recognition").click();
  await expect(page).toHaveURL(/#\/train\/recognition$/);
  const review = page.getByTestId("v3-train-review-10q");
  await review.click();
  const progress = page.getByTestId("v3-train-review-status");
  await expect(progress).toContainText("Question 1 of 10");
  await page.keyboard.press("1");
  await expect(page.getByTestId("v3-train-next-btn")).toBeEnabled();
  await page.keyboard.press("Enter");
  await expect(progress).toContainText("Question 2 of 10");

  await page.getByRole("button", { name: "Back to Train home" }).click();
  const resume = page.getByTestId("v3-train-resume");
  await expect(resume).toContainText("Full OLL · 1/10 answered");
  await page.reload();
  await expect(page.getByTestId("v3-train-home")).toBeVisible();
  await expect(progress).toHaveCount(0);
  await resume.click();
  await expect(page).toHaveURL(/resume=/);
  await expect(progress).toContainText("Question 2 of 10");

  await page.goto("/#/train/recognition?collection=2look-pll&stage=ep");
  await expect(page.getByTestId("v3-train-home")).toHaveCount(0);
  await expect(page.getByTestId("v3-train-col-ep")).toHaveAttribute("aria-pressed", "true");
  await expect(page.locator(".v3-choice-grid button").first()).toBeEnabled();
  await page.goto("/#/train/execution?family=oll&case=oll-27");
  await expect(page.getByTestId("v3-exec-case-select")).toHaveAttribute("data-value", "oll-27");
  await expect(page.locator(".v3-exec-timer-wrap .timer-area")).toHaveAttribute("data-timer-ready", "true");
});
