import { expect, test } from "@playwright/test";

for (const viewport of [{ width: 1280, height: 800 }, { width: 390, height: 844 }]) {
  test.describe(`Learn home at ${viewport.width}px`, () => {
    test.use({ viewport });

    test("features each new workshop once without replacing the core methods", async ({ page }) => {
      const workshops = page.getByRole("region", { name: "Method Workshops" });
      const additional = page.getByRole("region", { name: "Additional documented methods" });
      await page.goto("/#/learn");
      await expect(page.getByRole("region", { name: "Core solving methods" }).getByRole("button")).toHaveCount(4);
      await expect(workshops.getByRole("button")).toHaveCount(3);
      await additional.getByTestId("v3-all-methods-toggle").click();

      for (const [name, id] of [["Petrus", "petrus"], ["Belt", "belt"], ["Lau", "lau"]]) {
        const startsWithName = new RegExp(`^${name}(?:\\b|$)`, "i");
        await expect(additional.getByRole("button", { name: startsWithName })).toHaveCount(0);
        await workshops.getByRole("button", { name: startsWithName }).click();
        await expect(page).toHaveURL(new RegExp(`/learn/method/${id}$`));
        await page.goBack();
        await expect(workshops).toBeVisible();
        await additional.getByTestId("v3-all-methods-toggle").click();
      }
    });
  });
}
