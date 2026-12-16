import { expect, test } from "@playwright/test";

test("A Perm is one accessible vector wordmark and fits the V3 header", async ({ page }) => {
  for (const width of [1280, 900, 768, 390, 320]) {
    await page.setViewportSize({ width, height: 800 });
    await page.emulateMedia({ colorScheme: width === 390 || width === 900 ? "dark" : "light" });
    await page.goto("/#/learn");
    const brand = page.getByRole("button", { name: "A Perm Solve", exact: true });
    await expect(brand.locator("svg")).toBeVisible();
    await expect(brand.locator(".v3-brand-beta")).toHaveText("Beta");
    await expect(brand).toHaveAccessibleDescription("Public beta");
    await expect(page.getByTestId("v3-topbar-account-btn")).toBeVisible();
    const auth = page.getByTestId("v3-topbar-auth");
    if (await auth.count()) {
      await expect(auth.getByTestId("v3-topbar-login-btn")).toBeVisible();
      await expect(auth.getByTestId("v3-topbar-signup-btn")).toBeVisible();
    } else {
      await expect(page.getByTestId("v3-topbar-login-btn")).toHaveCount(0);
      await expect(page.getByTestId("v3-topbar-signup-btn")).toHaveCount(0);
    }
    const [mark, actions] = await Promise.all([
      brand.boundingBox(),
      page.locator(".v3-top-actions").boundingBox(),
    ]);
    expect(mark!.x + mark!.width).toBeLessThanOrEqual(actions!.x);
    expect(actions!.x + actions!.width).toBeLessThanOrEqual(width);
    if (width >= 768) {
      const dock = await page.getByRole("navigation", { name: "Primary modes" }).boundingBox();
      expect(dock!.x).toBeGreaterThanOrEqual(mark!.x + mark!.width);
      expect(dock!.x + dock!.width).toBeLessThanOrEqual(actions!.x);
    }
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(width);
    await brand.click();
    await expect(page).toHaveURL(/#\/solve$/);
  }
});
