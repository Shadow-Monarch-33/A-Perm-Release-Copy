import { expect, test } from "@playwright/test";

const upcoming = [
  ["Petrus", "petrus"], ["Belt", "belt"], ["Lau", "lau"], ["Mehta", "mehta"], ["ZB", "zb"],
  ["Waterman", "waterman"], ["CFCE", "cfce"], ["Heise", "heise"], ["YruRU", "yruru"],
  ["Columns First", "columns"], ["Corners First", "corners"],
] as const;

for (const viewport of [{ width: 1280, height: 800 }, { width: 390, height: 844 }]) {
  test.describe(`Learn home at ${viewport.width}px`, () => {
    test.use({ viewport });
    test.skip(process.env.RUN_WORKSHOP_PREVIEW_E2E === "1", "Tests the default release-priority Learn home.");

    test("shows case sets first and lists upcoming methods without links or actions", async ({ page }) => {
      await page.goto("/#/learn");
      const home = page.getByTestId("v3-learn-home");
      await expect(home.getByRole("heading", { level: 2 })).toHaveText(["Quick Case Sets", "Basics", "Core Methods", "More Methods"]);
      await expect(home.getByRole("region", { name: "Core solving methods" }).getByRole("button")).toHaveCount(4);

      const workshops = home.getByRole("region", { name: "More Methods" });
      await expect(workshops.getByRole("heading", { name: "Coming soon" })).toBeVisible();
      await expect(workshops.locator("[data-coming-soon]")).toHaveCount(11);
      await expect(workshops.locator("button, a, [tabindex]")).toHaveCount(0);
      for (const [name] of upcoming) await expect(workshops.getByText(name, { exact: true })).toHaveCount(1);
      await workshops.getByText("Petrus", { exact: true }).click();
      await expect(page).toHaveURL(/#\/learn$/);
    });
  });
}

test("old method URLs cannot bypass the Learn Coming soon state", async ({ page }) => {
  test.skip(process.env.RUN_WORKSHOP_PREVIEW_E2E === "1", "Tests the default routes, not the workshop development preview.");
  for (const [, id] of upcoming) {
    await page.goto(`/#/learn/method/${id}`);
    await expect(page.getByTestId("v3-learn-home")).toBeVisible();
    await expect(page.getByTestId(`v3-method-overview-${id}`)).toHaveCount(0);
  }
  for (const path of ["learn/methods/petrus/eo", "learn/petrus/eo", "algorithms/petrus/eo"]) {
    await page.goto(`/#/${path}`);
    await expect(page.getByTestId("v3-learn-home")).toBeVisible();
    await expect(page.getByTestId("v3-method-overview-petrus")).toHaveCount(0);
  }
});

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
  await expect(home.getByRole("region", { name: "Algorithm case sets" }).getByRole("button").first()).toBeFocused();
  for (let i = 0; i < 7; i++) await page.keyboard.press("Tab");
  await expect(home.getByTestId("v3-learn-notation-card")).toBeFocused();
  await page.keyboard.press("Tab");
  await expect(home.getByTestId("v3-learn-algorithm-basics-card")).toBeFocused();
  await page.keyboard.press("Tab");
  await expect(cfop).toBeFocused();
  await expect(cfop).toHaveCSS("outline-style", "solid");
  await page.keyboard.press("Enter");
  await expect(page).toHaveURL(/\/learn\/method\/cfop$/);
});

test("Quick Case Sets returns to Learn while method collections keep their parent", async ({ page }) => {
  await page.goto("/#/learn");
  const quickSets = page.getByRole("region", { name: "Algorithm case sets" });
  await quickSets.getByRole("button", { name: /^PLL\b/ }).click();
  await expect(page).toHaveURL(/from=learn/);
  await page.reload();
  await page.getByRole("button", { name: "Learn", exact: true }).last().click();
  await expect(page).toHaveURL(/#\/learn$/);
  await page.goto("/#/learn/pll?from=cfop%2Fpll");
  await page.getByRole("button", { name: "CFOP", exact: true }).click();
  await expect(page).toHaveURL(/#\/learn\/method\/cfop\/pll$/);
});
