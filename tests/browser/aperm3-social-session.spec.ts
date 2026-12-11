import { expect, test } from "@playwright/test";

test("a saved account without a cloud session can reconnect without losing its device profile", async ({ page }) => {
  const deviceAccountId = "00000000-0000-4000-8000-000000000012";
  await page.addInitScript((accountId) => {
    localStorage.setItem("aperm-active-account-v1", JSON.stringify({
      accountId, email: "saved-profile@local.test", displayName: "Saved Cuber", generation: 1,
    }));
  }, deviceAccountId);
  let socialMeRequests = 0;
  page.on("request", (request) => {
    if (new URL(request.url()).pathname.endsWith("/rpc/social_me")) socialMeRequests++;
  });
  await page.goto("/#/profile/social");
  const reconnect = page.getByText("Sign in again to open Social.");
  const unavailable = page.getByText("Can’t reach account services right now.");
  await expect(reconnect.or(unavailable)).toBeVisible();
  test.skip(await unavailable.isVisible(), "Requires a preview configured for Account Sync.");
  await expect(reconnect).toBeVisible();
  await expect(page.getByText("Your local solves are still on this device.")).toBeVisible();
  expect(socialMeRequests).toBe(0);
  expect(await page.evaluate(() => JSON.parse(localStorage.getItem("aperm-active-account-v1")!).accountId))
    .toBe(deviceAccountId);
  await page.getByRole("region", { name: "Social" })
    .getByRole("button", { name: "Sign in", exact: true }).click();
  const dialog = page.getByRole("dialog", { name: "Sign in again" });
  await expect(dialog).toBeVisible();
  await expect(dialog.getByTestId("v3-account-email-input")).toHaveValue("saved-profile@local.test");
  await expect(dialog.getByTestId("v3-account-email-input")).toHaveJSProperty("readOnly", true);
  await expect(dialog.getByTestId("v3-auth-switch-signup")).toHaveCount(0);
});
