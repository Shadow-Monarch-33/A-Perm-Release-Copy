import { expect, test, type Page } from "@playwright/test";
import { cube3x3x3 } from "cubing/puzzles";
import { experimentalSolve3x3x3IgnoringCenters } from "cubing/search";

async function choose(page: Page, name: string) {
  await page.getByRole("button", { name: /^Select puzzle/ }).click();
  await page.getByRole("option", { name, exact: true }).click();
}

test("FMC grades a real scramble and stays separate from the ordinary timer", async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto("/#/solve");
  await choose(page, "3×3 FMC");
  await expect(page.getByRole("heading", { name: "3×3 FMC" })).toBeVisible();
  await expect(page.locator("#timer")).toBeHidden();
  await page.getByRole("button", { name: "Start attempt" }).click();
  const scramble = (await page.locator(".special-workbench .special-scramble").textContent())!;
  expect(scramble).toMatch(/^R' U' F .+ R' U' F$/);
  await expect(page.getByRole("button", { name: /^Select puzzle/ })).toBeDisabled();
  const pattern = (await cube3x3x3.kpuzzle()).defaultPattern().applyAlg(scramble);
  const solution = (await experimentalSolve3x3x3IgnoringCenters(pattern)).toString();
  await page.getByLabel("Final solution").fill(solution);
  await page.getByRole("button", { name: "Submit solution" }).click();
  await expect(page.getByRole("heading", { name: /^\d+ moves?$/ })).toBeVisible();
  await choose(page, "3×3×3");
  const timer = page.locator("#timer");
  await expect(timer).toBeFocused();
  await expect(timer).toHaveAttribute("data-timer-ready", "true");
  await page.keyboard.down("Space");
  await expect(timer).toHaveAttribute("data-phase", "ready");
  await page.keyboard.up("Space");
  await expect(timer).toHaveAttribute("data-phase", "running");
  await page.keyboard.press("Escape");
  await expect(page.getByTestId("v3-open-history-btn")).toHaveAccessibleName("Solve History (1 solves)");
  await page.reload();
  await choose(page, "3×3 FMC");
  await page.getByRole("button", { name: "Practice history" }).click();
  await expect(page.locator(".special-history summary")).toContainText(/\d+ moves?/);
  await page.goto("/#/profile");
  const stats = page.getByRole("article", { name: "Special event stats" });
  await expect(stats.getByRole("row", { name: /3×3 FMC/ })).toContainText(/\d+ moves.*1 \/ 1/);
  await expect(page.getByText("1 solve + 1 special attempt in the last year")).toBeVisible();
  await expect(page.getByTestId("v3-profile-kpi-count")).toHaveText("1");
});

test("Multi-BLD hides its scrambles while timing and saves a scored attempt on mobile", async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 640 });
  await page.emulateMedia({ colorScheme: "dark" });
  await page.goto("/#/solve");
  await choose(page, "3×3 Multi-BLD");
  await expect(page.getByRole("heading", { name: "3×3 Multi-BLD" })).toBeVisible();
  await expect(page.locator("html")).toHaveAttribute("data-theme", "dark");
  await page.getByRole("button", { name: "Prepare scrambles" }).click();
  await expect(page.getByRole("heading", { name: "Cube 1 of 2" })).toBeVisible();
  const scramble = (await page.locator(".special-workbench .special-scramble").textContent())!;
  await page.getByRole("button", { name: "Next cube" }).click();
  await expect(page.getByRole("heading", { name: "Cube 2 of 2" })).toBeVisible();
  await expect(page.locator(".special-workbench .special-scramble")).not.toHaveText(scramble);
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(320);
  await page.getByRole("button", { name: "Start attempt" }).click();
  await expect(page.locator(".special-workbench .special-scramble")).toHaveCount(0);
  await expect(page.getByRole("button", { name: /^Select puzzle/ })).toBeDisabled();
  await page.getByRole("button", { name: "Finish attempt" }).click();
  await page.getByLabel("Cubes solved (of 2)").fill("2");
  await page.getByRole("button", { name: "Save attempt" }).click();
  await page.reload();
  await choose(page, "3×3 Multi-BLD");
  await page.getByRole("button", { name: "Practice history" }).click();
  await expect(page.locator(".special-history summary")).toContainText("2/2");
  await page.goto("/#/profile");
  const stats = page.getByRole("article", { name: "Special event stats" });
  await expect(stats.getByRole("row", { name: /3×3 Multi-BLD/ })).toContainText(/2\/2.*2 pts.*1 \/ 1/);
  await expect(page.getByText("0 solves + 1 special attempt in the last year")).toBeVisible();
  await expect(page.getByTestId("v3-profile-heatmap").locator('[data-count="1"]')).toHaveCount(1);
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(320);
});
