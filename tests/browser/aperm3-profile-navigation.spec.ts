import { expect, test } from "@playwright/test";

for (const [width, height, nav] of [
  [1280, 800, "Primary modes"],
  [390, 844, "Mobile modes"],
] as const) {
  test(`Social gets the main tab while Profile keeps analytics in the account menu at ${width}px`, async ({ page }) => {
    await page.setViewportSize({ width, height });
    await page.goto("/#/solve");
    const socialNav = page.getByRole("navigation", { name: nav }).getByRole("button", { name: "Social", exact: true });
    await expect(socialNav).toHaveText("Social");
    await socialNav.click();
    await expect(page).toHaveURL(/#\/profile\/social\?tab=following$/);
    await expect(socialNav).toHaveAttribute("aria-current", "page");
    await expect(page.getByRole("heading", { name: "Social", exact: true })).toBeVisible();

    await page.getByTestId("v3-topbar-account-btn").click();
    await page.getByRole("menuitem", { name: "Profile", exact: true }).click();
    await expect(page).toHaveURL(/#\/profile$/);
    await expect(socialNav).not.toHaveAttribute("aria-current");
    await expect(page.getByRole("heading", { name: "Profile", exact: true })).toBeVisible();
    const toggle = page.getByTestId("v3-profile-analytics-toggle");
    await expect(toggle).toHaveAttribute("aria-expanded", "false");
    await toggle.focus();
    await page.keyboard.press("Enter");
    await expect(toggle).toHaveAttribute("aria-expanded", "true");
    const panel = page.getByTestId("v3-profile-analytics-panel");
    await expect(panel).toBeVisible();
    await panel.getByRole("tab", { name: "Sessions", exact: true }).click();
    await expect(page).toHaveURL(/#\/profile\/sessions$/);
    await expect(panel.getByRole("region", { name: "Progress sessions" })).toBeVisible();
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(width);
    await toggle.click();
    await expect(page).toHaveURL(/#\/profile$/);
    await expect(panel).not.toBeVisible();
  });
}

test("Legacy Profile and analytics URLs redirect, preserving a bookmarked subview and query", async ({ page }) => {
  await page.goto("/#/me");
  await expect(page).toHaveURL(/#\/profile$/);
  await page.goto("/#/progress/sessions?source=bookmark");
  await expect(page).toHaveURL(/#\/profile\/sessions\?source=bookmark$/);
  await expect(page.getByRole("region", { name: "Progress sessions" })).toBeVisible();
  await page.goto("/#/me/charts");
  await expect(page).toHaveURL(/#\/profile\/charts$/);
  await expect(page.getByTestId("v3-profile-analytics-panel")).toBeVisible();
});
