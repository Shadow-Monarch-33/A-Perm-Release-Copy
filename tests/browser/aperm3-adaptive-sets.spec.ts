import { expect, test } from "@playwright/test";
import { quickCaseSetStorageKey } from "../../src/v3/learn/quickCaseSets";

const guest = quickCaseSetStorageKey({ kind: "guest" });
const initial = ["oll", "pll", "2look-oll", "2look-pll", "f2l", "cmll", "coll"];

for (const viewport of [{ width: 1280, height: 800 }, { width: 390, height: 844 }]) {
  test.describe(`adaptive Quick Case Sets at ${viewport.width}px`, () => {
    test.use({ viewport });

    test("ranks real opens and persists the order without counting loads", async ({ page }) => {
      const region = page.getByRole("region", { name: "Algorithm case sets" });
      const sets = region.getByRole("button");
      const order = () => sets.evaluateAll((nodes) => nodes.map((node) =>
        node.getAttribute("data-testid")?.replace("v3-learn-collection-", "")));
      const counts = () => page.evaluate((key) =>
        JSON.parse(localStorage.getItem(key) ?? "{}"), guest);

      await page.goto("/#/learn");
      await expect(sets).toHaveCount(initial.length);
      expect(await order()).toEqual(initial);
      await expect.poll(counts).toEqual({});

      await region.getByTestId("v3-learn-collection-cmll").click();
      await expect(page).toHaveURL(/\/learn\/cmll\?from=learn$/);
      await page.reload();
      await expect.poll(counts).toEqual({ cmll: 1 });
      await page.goBack();
      await expect(sets.first()).toHaveAttribute("data-testid", "v3-learn-collection-cmll");

      await page.goto("/#/learn/method/cfop/oll");
      await page.getByTestId("v3-open-stage-collection-oll").click();
      await expect(page).toHaveURL(/\/learn\/oll$/);
      await expect.poll(counts).toEqual({ oll: 1, cmll: 1 });
      await page.goto("/#/learn");
      await expect(sets.first()).toHaveAttribute("data-testid", "v3-learn-collection-oll");

      await region.getByTestId("v3-learn-collection-cmll").click();
      await expect(page).toHaveURL(/\/learn\/cmll\?from=learn$/);
      await page.goto("/#/learn/f2l");
      await page.goto("/#/learn");
      await page.reload();
      await expect(sets.first()).toHaveAttribute("data-testid", "v3-learn-collection-cmll");
      expect(await order()).toEqual(["cmll", "oll", "pll", "2look-oll", "2look-pll", "f2l", "coll"]);
      await expect.poll(counts).toEqual({ oll: 1, cmll: 2 });
    });
  });
}
