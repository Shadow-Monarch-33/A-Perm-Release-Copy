import { expect, test } from "@playwright/test";

test("pointer buttons release Space, keyboard activation and auth field focus remain native", async ({ page }) => {
  await page.goto("/#/profile");
  const opener = page.getByTestId("v3-topbar-login-btn");
  test.skip(!await opener.isVisible(), "Requires auth configured; no login is performed.");
  await opener.click();
  const dialog = page.getByRole("dialog", { name: "Log in" });
  await expect(dialog).toBeVisible();

  const password = dialog.getByPlaceholder("Password", { exact: true });
  await dialog.locator('label[for="v3-account-password"]').evaluate((label: HTMLLabelElement) => label.click());
  await expect(password).toBeFocused();
  await page.keyboard.type("test password");
  await expect(password).toHaveValue("test password");

  await dialog.getByRole("button", { name: "Show password" }).click();
  await expect(password).toHaveAttribute("type", "text");
  await expect(dialog).toBeFocused();
  await page.keyboard.press("Space");
  await expect(password).toHaveAttribute("type", "text");

  await password.focus();
  await page.keyboard.press("Tab");
  await expect(dialog.getByRole("button", { name: "Hide password" })).toBeFocused();
  await page.keyboard.press("Space");
  await expect(password).toHaveAttribute("type", "password");
  await expect(password).toHaveValue("test password");
  await expect(dialog.getByRole("button", { name: "Show password" })).toBeFocused();

  await page.keyboard.press("Escape");
  await expect(dialog).toBeHidden();
  await expect(opener).toBeFocused();
});

test("Space still starts the timer after pointer actions and Settings retains switch keyboard use", async ({ page }) => {
  await page.goto("/#/profile");
  const settingsButton = page.getByTestId("v3-profile-settings-btn");
  await settingsButton.click();
  const settings = page.getByRole("dialog", { name: "Settings" });
  await expect(settings).toBeVisible();
  const inspection = settings.getByRole("switch", { name: "Inspection enabled" });
  const checked = await inspection.getAttribute("aria-checked");
  await inspection.click();
  await expect(inspection).toBeFocused();
  await expect(inspection).toHaveAttribute("aria-checked", checked === "true" ? "false" : "true");
  await page.keyboard.press("Space");
  await expect(inspection).toHaveAttribute("aria-checked", checked!);
  if (checked === "true") await inspection.click();
  await page.keyboard.press("Escape");
  await expect(settings).toBeHidden();

  await page.goto("/#/solve");
  const timer = page.locator("#timer");
  const refresh = page.getByRole("button", { name: "New scramble" });
  await refresh.click();
  await expect(refresh).not.toBeFocused();
  const solve = page.getByRole("button", { name: "A Perm Solve" });
  await solve.click();
  await expect(solve).not.toBeFocused();
  await expect(timer).toHaveAttribute("data-timer-ready", "true");
  await page.keyboard.down("Space");
  await expect(timer).toHaveAttribute("data-phase", "ready");
  await page.keyboard.up("Space");
  await expect(timer).toHaveAttribute("data-phase", "running");
  await page.keyboard.press("Space");
  await expect(timer).toHaveAttribute("data-phase", "stopped");
});
