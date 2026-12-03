import { expect, test } from "@playwright/test";

test("Timer workspace preserves scramble provenance behind Scramble options, clarifies Recording session, and applies shared penalties", async ({
  page,
}) => {
  await page.setViewportSize({ width: 1280, height: 860 });
  await page.goto("/#/v2/timer");
  const timer = page.locator("#timer");
  await expect(timer).toHaveAttribute("aria-disabled", "false", { timeout: 30000 });
  await expect(timer).toHaveAttribute("data-timer-ready", "true");

  // Main scramble bar stays uncluttered: no direct provenance pill or inline import button
  await expect(page.locator(".scramble-provenance-pill")).toHaveCount(0);
  await expect(
    page.getByRole("button", { name: "Import official scrambles" }),
  ).toHaveCount(0);

  // Recording session is explicitly labeled
  await expect(page.locator(".session-selector-trigger")).toContainText("Recording");
  await expect(
    page.getByRole("button", { name: /Select session/i }),
  ).toContainText("Main Session");

  // Secondary "Scramble options" opens Import Scrambles modal cleanly without verbose WCA audit UI
  const optionsBtn = page.getByRole("button", { name: "Scramble options", exact: true });
  await optionsBtn.click();
  const optionsDialog = page.getByRole("dialog", { name: "Import Scrambles" });
  await expect(optionsDialog).toBeVisible();
  await expect(timer).toHaveAttribute("aria-disabled", "true");
  await expect(optionsDialog.getByText(/WCA Audit|Kociemba|Min Solution Depth/i)).toHaveCount(0);
  await expect(optionsDialog.locator(".scramble-import-textarea")).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(optionsDialog).not.toBeVisible();
  await expect(optionsBtn).toBeFocused();
  await expect(timer).toHaveAttribute("aria-disabled", "false");

  // Complete a solve cleanly, use shared PenaltyActions (+2), verify pointer returns Space readiness
  await timer.focus();
  await page.keyboard.down("Space");
  await expect(timer).toHaveClass(/ready/);
  await page.keyboard.up("Space");
  await expect(timer).toHaveClass(/running/);
  await page.waitForTimeout(80);
  await page.keyboard.press("Space");
  await expect(timer).toHaveClass(/stopped/);

  const penaltyGroup = page.getByRole("group", { name: "Result penalty" });
  await expect(penaltyGroup).toBeVisible();
  await penaltyGroup.getByRole("button", { name: "+2", exact: true }).click();
  await expect(page.locator(".timer-history .solve-list strong")).toContainText("+");
  await expect(timer).toBeFocused();
});
