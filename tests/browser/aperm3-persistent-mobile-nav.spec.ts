import { expect, test } from "@playwright/test";

test("the mobile navigation remains rendered and clickable on every route-change frame", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 700 });
  await page.emulateMedia({ reducedMotion: "no-preference" });
  await page.goto("/#/solve");
  const nav = page.getByRole("navigation", { name: "Mobile modes" });
  await expect(nav).toBeInViewport();
  const readings = await nav.evaluateHandle((original) => {
    const result = { frames: 0, misses: 0, nativeSnapshots: 0, done: false };
    function sample() {
      result.frames++;
      const rect = original.getBoundingClientRect();
      const hit = document.elementFromPoint(rect.left + rect.width / 2, rect.top + 20);
      if (!original.isConnected || getComputedStyle(original).opacity !== "1" ||
        Math.abs(rect.bottom - innerHeight) > 1 || !original.contains(hit)) result.misses++;
      if (document.documentElement.matches(":active-view-transition")) result.nativeSnapshots++;
      if (!result.done) requestAnimationFrame(sample);
    }
    requestAnimationFrame(sample);
    return result;
  });
  for (const [tab, testId] of [["Learn", "v3-screen-learn"], ["Train", "v3-screen-train"], ["Race", "v3-screen-race"], ["Solve", "v3-screen-solve"]]) {
    const button = nav.getByRole("button", { name: new RegExp("^" + tab + "\\b") });
    await button.click();
    await expect(button).toHaveAttribute("aria-current", "page");
    const screen = tab === "Solve" ? page.locator("#timer")
      : tab === "Learn" ? page.getByTestId(testId).or(page.getByRole("heading", { name: "Coming soon", exact: true }))
      : page.getByTestId(testId);
    await expect(screen).toBeVisible();
  }
  const result = await readings.evaluate((sample) => { sample.done = true; return sample; });
  expect(result.frames).toBeGreaterThan(5);
  expect(result.misses).toBe(0);
  expect(result.nativeSnapshots).toBe(0);
});
