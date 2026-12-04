import { expect, test } from "@playwright/test";

for (const viewport of [{ width: 1280, height: 800 }, { width: 390, height: 844 }]) {
  test.describe(`Learn home at ${viewport.width}px`, () => {
    test.use({ viewport });

    test("features each new workshop once without replacing the core methods", async ({ page }) => {
      const workshops = page.getByRole("region", { name: "More Methods" });
      const additional = page.getByRole("region", { name: "Additional documented methods" });
      await page.goto("/#/learn");
      await expect(page.getByRole("region", { name: "Core solving methods" }).getByRole("button")).toHaveCount(4);
      await expect(workshops.getByRole("button")).toHaveCount(9);
      await additional.getByRole("button", { name: "Coming Soon", exact: true }).click();

      for (const [name, id] of [["Petrus", "petrus"], ["Belt", "belt"], ["Lau", "lau"], ["Mehta", "mehta"], ["ZB", "zb"], ["Waterman", "waterman"], ["CFCE", "cfce"], ["Heise", "heise"], ["YruRU", "yruru"]]) {
        const startsWithName = new RegExp(`^${name}(?:\\b|$)`, "i");
        await expect(additional.getByRole("button", { name: startsWithName })).toHaveCount(0);
        await workshops.getByRole("button", { name: startsWithName }).click();
        await expect(page).toHaveURL(new RegExp(`/learn/method/${id}$`));
        await page.goBack();
        await expect(workshops).toBeVisible();
        await additional.getByRole("button", { name: "Coming Soon", exact: true }).click();
      }
    });
  });
}

test("Learn stays within a small screen and has a visible keyboard path", async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 760 });
  await page.goto("/#/learn");
  const home = page.getByTestId("v3-learn-home");
  const cfop = home.getByRole("button", { name: "CFOP", exact: true });
  await expect(cfop).toBeVisible();
  const overflow = await home.evaluate((el) => el.scrollWidth - el.clientWidth);
  expect(overflow).toBeLessThanOrEqual(1);
  await expect(home.getByRole("region", { name: "Algorithm case sets" }).getByRole("button")).toHaveCount(7);

  await page.getByTestId("v3-topbar-account-btn").focus();
  await page.keyboard.press("Tab");
  await expect(cfop).toBeFocused();
  await expect(cfop).toHaveCSS("outline-style", "solid");
  await page.keyboard.press("Enter");
  await expect(page).toHaveURL(/\/learn\/method\/cfop$/);
});
