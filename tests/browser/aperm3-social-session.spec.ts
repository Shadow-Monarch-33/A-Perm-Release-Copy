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

test("opening Social from the main navigation recovers initial connection failures without a reload", async ({ page }) => {
  const id = "00000000-0000-4000-8000-000000000052";
  const user = {
    id, email: "social-recovery@local.test", aud: "authenticated", role: "authenticated",
    app_metadata: {}, user_metadata: {}, created_at: "2026-01-01T00:00:00Z",
  };
  const settings = {
    id, handle: "recovery-cuber", displayName: "Recovery Cuber", visibility: "private",
    discoverable: false, statsAudience: "friends", calendarAudience: "friends",
    presenceAudience: "friends", listsAudience: "friends", requests: "everyone",
  };
  let bootstraps = 0;
  let following = 0;
  await page.route("**/auth/v1/**", route => route.fulfill({ json: user }));
  await page.route("**/rest/v1/**", route => {
    const path = new URL(route.request().url()).pathname;
    if (path.endsWith("/social_ensure_private")) {
      if (++bootstraps === 1) return route.fulfill({ status: 503, json: { message: "Temporarily unavailable" } });
      return route.fulfill({ json: settings });
    }
    if (path.endsWith("/social_people")) {
      if (route.request().postDataJSON().p_kind === "following" && ++following === 1) {
        return route.abort("failed");
      }
      return route.fulfill({ json: [] });
    }
    return route.fulfill({ json: null });
  });
  await page.addInitScript(user => {
    localStorage.setItem("aperm-active-account-v1", JSON.stringify({
      accountId: user.id, email: user.email, displayName: "Recovery Cuber", generation: 1,
    }));
    sessionStorage.setItem("social-test-page-loads", String(Number(sessionStorage.getItem("social-test-page-loads")) + 1));
    const exp = Math.floor(Date.now() / 1000) + 3600;
    const token = [btoa(JSON.stringify({ alg: "HS256" })), btoa(JSON.stringify({ sub: user.id, exp, role: "authenticated" })), "local-only"].join(".");
    localStorage.setItem("aperm-auth-session-v1", JSON.stringify({
      access_token: token, refresh_token: "local-only", expires_at: exp, token_type: "bearer", user,
    }));
  }, user);

  await page.goto("/");
  await page.getByRole("button", { name: "Social", exact: true }).first().click();
  const social = page.getByRole("region", { name: "Social", exact: true });
  await expect(social.getByRole("heading", { name: "Following" })).toBeVisible();
  await expect.poll(() => following).toBeGreaterThan(1);
  await expect(social.getByRole("alert")).toHaveCount(0);
  expect(bootstraps).toBeGreaterThan(1);
  expect(await page.evaluate(() => sessionStorage.getItem("social-test-page-loads"))).toBe("1");
});
