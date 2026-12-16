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

for (const [path, width] of [
  ["/train/recall?collection=pll&source=profile-test", 1280],
  ["/profile/social?tab=followers", 320],
] as const) {
  test(`Profile Back returns to ${path} at ${width}px, even from Analytics`, async ({ page }) => {
    await page.setViewportSize({ width, height: 800 });
    await page.goto("/#" + path);
    await page.getByTestId("v3-topbar-account-btn").click();
    await page.getByRole("menuitem", { name: "Profile", exact: true }).click();
    await expect(page).toHaveURL(/#\/profile$/);
    const title = page.getByRole("heading", { name: "Profile", level: 1 });
    const back = page.getByRole("button", { name: "Back", exact: true });
    await expect(back).toBeVisible();
    const titleBox = await title.boundingBox();
    const backBox = await back.boundingBox();
    expect(titleBox?.x).toBeGreaterThan((backBox?.x ?? 0) + (backBox?.width ?? 0));
    expect(Math.abs((titleBox?.y ?? 0) + (titleBox?.height ?? 0) / 2 - (backBox?.y ?? 0) - (backBox?.height ?? 0) / 2)).toBeLessThan(2);
    await page.getByTestId("v3-profile-analytics-toggle").click();
    await page.getByRole("tab", { name: "Charts", exact: true }).click();
    await expect(page).toHaveURL(/#\/profile\/charts$/);
    await back.focus();
    await back.press("Enter");
    await expect.poll(() => new URL(page.url()).hash).toBe("#" + path);
  });
}

test("Profile Back uses Solve without an earlier in-app route", async ({ page }) => {
  await page.goto("/#/profile/charts?source=direct");
  await page.getByRole("button", { name: "Back", exact: true }).click();
  await expect(page).toHaveURL(/#\/solve$/);
});
