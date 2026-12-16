import { expect, test } from "@playwright/test";

for (const reducedMotion of ["no-preference", "reduce"] as const) {
  test(`login errors are announced and respect ${reducedMotion} motion`, async ({ page }) => {
    await page.emulateMedia({ reducedMotion });
    await page.setViewportSize({ width: 390, height: 700 });
    await page.route("**/auth/v1/token?grant_type=password", async (route) => {
      await route.fulfill({
        status: 400,
        json: { code: "invalid_credentials", message: "Invalid login credentials" },
      });
    });
    await page.goto("/#/profile");
    await page.getByTestId("v3-topbar-login-btn").click();
    const dialog = page.getByTestId("v3-account-dialog");
    test.skip(await dialog.getByTestId("v3-account-unconfigured").isVisible(), "Requires app auth configuration");
    const password = dialog.getByLabel("Password", { exact: true });
    await dialog.getByTestId("v3-account-email-input").fill("retry@example.test");
    await password.fill("synthetic-invalid-password");
    const feedback = dialog.locator(".v3-auth-feedback");
    expect(await feedback.evaluate((node) => node.getBoundingClientRect().height)).toBe(0);
    const transitions = await feedback.evaluateHandle((node) => {
      const properties: string[] = [];
      node.addEventListener("transitionrun", (event) => properties.push((event as TransitionEvent).propertyName));
      return properties;
    });
    await password.press("Enter");
    await expect(dialog.getByRole("alert")).toContainText("Invalid email or password.");
    await expect(dialog.getByRole("alert")).toBeVisible();
    await expect(password).toBeFocused();
    await expect(feedback).toHaveCSS("opacity", "1");
    const properties = await transitions.jsonValue();
    if (reducedMotion === "reduce") expect(properties).toEqual([]);
    else expect(properties).toContain("grid-template-rows");
  });
}

test("the auth backdrop covers the entire shell, not just page content", async ({ page }) => {
  await page.setViewportSize({ width: 1366, height: 768 });
  await page.goto("/#/profile");
  for (const mode of ["login", "signup"]) {
    await page.getByTestId(`v3-topbar-${mode}-btn`).click();
    const dialog = page.getByTestId("v3-account-dialog");
    await expect(dialog).toBeVisible();
    expect(await dialog.evaluate((element) => {
      const backdrop = element.parentElement!;
      const topbar = document.querySelector(".v3-topbar")!;
      const rect = topbar.getBoundingClientRect();
      return {
        capturesTopbar: backdrop.contains(document.elementFromPoint(20, rect.top + rect.height / 2)),
        blur: getComputedStyle(backdrop).backdropFilter,
        panelFilter: getComputedStyle(element).filter,
      };
    })).toEqual({ capturesTopbar: true, blur: "blur(12px)", panelFilter: "none" });
    await page.keyboard.press("Escape");
  }
});

for (const width of [320, 1366]) {
  test(`password visibility works on login, signup and reset at ${width}px`, async ({ page }) => {
    await page.setViewportSize({ width, height: 760 });
    await page.route("**/auth/v1/recover*", (route) => route.fulfill({ json: {} }));
    await page.goto("/#/profile");
    await page.getByTestId("v3-topbar-login-btn").click();
    const dialog = page.getByTestId("v3-account-dialog");
    test.skip(await dialog.getByTestId("v3-account-unconfigured").isVisible(), "Requires app auth configuration");
    const password = dialog.getByLabel("Password", { exact: true });
    await expect(password).toHaveAttribute("type", "password");
    await password.fill("syntheticPassword123");
    await dialog.getByRole("button", { name: "Show password", exact: true }).click();
    await expect(password).toHaveAttribute("type", "text");
    await expect(password).toHaveValue("syntheticPassword123");
    await dialog.getByTestId("v3-auth-switch-signup").click();
    await expect(password).toHaveAttribute("type", "password");
    const confirm = dialog.getByLabel("Confirm Password", { exact: true });
    await confirm.fill("syntheticPassword123");
    await dialog.getByRole("button", { name: "Show confirmation password" }).click();
    await expect(confirm).toHaveAttribute("type", "text");
    await expect(password).toHaveAttribute("type", "password");
    await dialog.getByTestId("v3-auth-switch-login").click();
    await dialog.getByTestId("v3-auth-forgot-btn").click();
    await dialog.getByTestId("v3-account-reset-email-input").fill("reset@example.test");
    await dialog.getByTestId("v3-account-reset-send").click();
    await expect(password).toHaveAttribute("type", "password");
    await dialog.getByRole("button", { name: "Show password", exact: true }).click();
    await expect(password).toHaveAttribute("type", "text");
    await page.keyboard.press("Escape");
    await page.getByTestId("v3-topbar-login-btn").click();
    await expect(password).toHaveAttribute("type", "password");
  });
}
