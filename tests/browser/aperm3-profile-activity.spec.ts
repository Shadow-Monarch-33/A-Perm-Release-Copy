import { expect, test } from "@playwright/test";

test("Profile activity follows input, idling, and browser connectivity", async ({ page, context }) => {
  await page.setViewportSize({ width: 320, height: 800 });
  await page.clock.install();
  await page.goto("/#/profile");
  const status = page.getByTestId("v3-profile-activity");
  const dot = page.locator(".v3-profile-activity-dot");
  await expect(status).toContainText("Online");
  await expect(dot).toHaveAttribute("data-activity", "online");
  await page.clock.fastForward(300_100);
  await expect(status).toContainText("Idle");
  await expect(dot).toHaveAttribute("data-activity", "idle");
  await page.mouse.move(80, 80);
  await expect(status).toContainText("Online");
  await context.setOffline(true);
  await expect(status).toContainText("Offline");
  await expect(dot).toHaveAttribute("data-activity", "offline");
  await context.setOffline(false);
  await expect(status).toContainText("Online");
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(320);
});

test("a connected account retries a missed presence heartbeat and pulses on return", async ({ page }) => {
  const id = "00000000-0000-4000-8000-000000000092";
  const user = {
    id, email: "presence-recovery@local.test", aud: "authenticated", role: "authenticated",
    app_metadata: {}, user_metadata: {}, created_at: new Date().toISOString(),
  };
  let pulses = 0;
  await page.route("**/auth/v1/**", route => route.fulfill({ json: user }));
  await page.route("**/rest/v1/**", route => {
    if (new URL(route.request().url()).pathname.endsWith("/pulse_account_presence")) {
      pulses++;
      if (pulses === 1) return route.fulfill({ status: 503, json: { message: "Temporary local fixture failure" } });
    }
    return route.fulfill({ json: null });
  });
  await page.addInitScript(user => {
    localStorage.setItem("aperm-active-account-v1", JSON.stringify({
      accountId: user.id, email: user.email, displayName: "Presence QA", generation: 1,
    }));
    const exp = Math.floor(Date.now() / 1000) + 3600;
    const token = [btoa(JSON.stringify({ alg: "HS256" })), btoa(JSON.stringify({ sub: user.id, exp, role: "authenticated" })), "local-only"].join(".");
    localStorage.setItem("aperm-auth-session-v1", JSON.stringify({
      access_token: token, refresh_token: "local-only", expires_at: exp, token_type: "bearer", user,
    }));
  }, user);
  await page.clock.install();
  await page.goto("/#/profile");
  await expect.poll(() => pulses).toBe(1);
  await page.clock.runFor(5200);
  await expect.poll(() => pulses).toBe(2);
  // Returning before the usual 45-second heartbeat should still report us.
  await page.clock.runFor(13000);
  await page.evaluate(() => window.dispatchEvent(new Event("focus")));
  await expect.poll(() => pulses).toBe(3);
});
