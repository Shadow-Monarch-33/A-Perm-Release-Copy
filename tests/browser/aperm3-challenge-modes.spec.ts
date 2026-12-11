import { expect, test } from "@playwright/test";

test("Call Your Time saves the selected target and hides the live clock", async ({ page }) => {
  await page.goto("/#/race/challenges");
  const composer = page.getByRole("region", { name: "Create a challenge" });
  await composer.getByRole("radio", { name: /Call Your Time/ }).click();
  const target = composer.getByRole("spinbutton", { name: "Target time (seconds)" });
  const start = composer.getByRole("button", { name: "Start Challenge", exact: true });
  await target.fill("0");
  await expect(start).toBeDisabled();
  await target.fill("12.34");
  await start.click();
  await expect(page.getByRole("heading", { name: "Call Your Time" })).toBeVisible();
  await expect(page.getByText("12.34", { exact: true })).toBeVisible();
  await expect(page.getByText(/Attempt 1 of 3/)).toBeVisible();
  const timer = page.locator(".challenge-arena .timer-area");
  await expect(timer).toHaveAttribute("aria-disabled", "false");
  await timer.focus();
  await page.keyboard.down("Space");
  await expect(timer).toHaveClass(/ready/);
  await page.keyboard.up("Space");
  await expect(timer.locator(".timer-digits")).toHaveText("Solving");
  await page.keyboard.press("Space");
  await page.getByTestId("mp-result-ok").click();
  await expect(page.getByText(/Attempt 2 of 3/)).toBeVisible();
});
