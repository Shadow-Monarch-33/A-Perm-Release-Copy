import { expect, test } from "@playwright/test";

test("A Perm is one accessible vector wordmark and fits the V3 header", async ({ page }) => {
  for (const width of [1280, 900, 768, 390, 320]) {
    await page.setViewportSize({ width, height: 800 });
    await page.emulateMedia({ colorScheme: width === 390 || width === 900 ? "dark" : "light" });
    await page.goto("/#/learn");
    const brand = page.getByRole("button", { name: "A Perm Solve", exact: true });
    await expect(brand.locator("svg")).toBeVisible();
    await expect(brand).toHaveText("");
    for (const id of ["v3-topbar-login-btn", "v3-topbar-signup-btn", "v3-topbar-account-btn"]) {
      await expect(page.getByTestId(id)).toBeVisible();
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
