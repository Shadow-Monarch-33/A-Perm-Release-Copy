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
