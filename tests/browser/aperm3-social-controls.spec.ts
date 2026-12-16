import { expect, test } from "@playwright/test";
import { chooseOption } from "./chooseOption";

test("Social request tabs restore from history and privacy saves without unmounting its controls", async ({ page }) => {
  const id = "00000000-0000-4000-8000-000000000051";
  const email = "social-controls@local.test";
  const user = {
    id, email, aud: "authenticated", role: "authenticated",
    app_metadata: {}, user_metadata: {}, created_at: new Date().toISOString(),
  };
  let settings = {
    id, handle: "practice-cuber", displayName: "Practice Cuber",
    visibility: "private", discoverable: false, sharingPolicy: "profile", profileSummarySharing: true,
    friendAnalyticsSharing: false,
    statsAudience: "friends", calendarAudience: "friends", presenceAudience: "friends",
    listsAudience: "only_me", requests: "everyone",
  };
  let bootstraps = 0;
  const analyticsSaves: boolean[] = [];
  await page.route("**/rest/v1/**", async route => {
    const path = new URL(route.request().url()).pathname;
    if (path.endsWith("/social_ensure_private")) {
      bootstraps++;
      return route.fulfill({ json: settings });
    }
    if (path.endsWith("/social_save")) {
      settings = { ...settings, ...route.request().postDataJSON().p_settings };
      return route.fulfill({ json: settings });
    }
    if (path.endsWith("/social_set_discoverable")) {
      settings.discoverable = route.request().postDataJSON().p_enabled;
      return route.fulfill({ json: settings.discoverable });
    }
    if (path.endsWith("/social_set_friend_analytics")) {
      settings.friendAnalyticsSharing = route.request().postDataJSON().p_enabled;
      analyticsSaves.push(settings.friendAnalyticsSharing);
      return route.fulfill({ json: settings.friendAnalyticsSharing });
    }
    if (path.endsWith("/social_people")) return route.fulfill({ json: [] });
    return route.fulfill({ json: null });
  });
  await page.route("**/auth/v1/**", route => route.fulfill({ json: user }));
  await page.addInitScript(user => {
    localStorage.setItem("aperm-active-account-v1", JSON.stringify({
      accountId: user.id, email: user.email, displayName: "Practice Cuber", generation: 1,
    }));
    const exp = Math.floor(Date.now() / 1000) + 3600;
    const token = [btoa(JSON.stringify({ alg: "HS256" })), btoa(JSON.stringify({ sub: user.id, exp, role: "authenticated" })), "local-only"].join(".");
    localStorage.setItem("aperm-auth-session-v1", JSON.stringify({
      access_token: token, refresh_token: "local-only", expires_at: exp, token_type: "bearer", user,
    }));
  }, user);

  await page.setViewportSize({ width: 320, height: 664 });
  await page.goto("/#/profile/social?tab=requests");
  const received = page.getByRole("button", { name: "Received" });
  const sent = page.getByRole("button", { name: "Sent", exact: true });
  await expect(received).toHaveAttribute("aria-pressed", "true");
  await sent.press("Enter");
  await expect(page).toHaveURL(/kind=outgoing_follows$/);
  await expect(sent).toHaveAttribute("aria-pressed", "true");
  await page.reload();
  await expect(sent).toHaveAttribute("aria-pressed", "true");
  await received.click();
  await page.goBack();
  await expect(sent).toHaveAttribute("aria-pressed", "true");

  await page.getByRole("button", { name: "Privacy", exact: true }).click();
  const visibility = page.getByRole("combobox", { name: "Profile visibility" });
  const search = page.getByRole("checkbox", { name: "Show me in cuber search" });
  await expect(visibility).toHaveText("Private");
  await expect(search).not.toBeChecked();
  await search.press("Space");
  await expect(page.getByText("Shown in cuber search.")).toBeVisible();
  const beforeSave = bootstraps;
  await chooseOption(visibility, "public");
  await page.getByRole("button", { name: "Save changes" }).click();
  await expect(page.getByText("Saved.", { exact: true })).toBeVisible();
  await expect(visibility).toHaveText("Public");
  await expect(search).toBeChecked();
  expect(bootstraps).toBe(beforeSave);
  const analytics = page.getByRole("checkbox", { name: "Share analytics with mutual friends" });
  await expect(analytics).not.toBeChecked();
  await analytics.press("Space");
  await expect(page.getByText("Analytics shared with mutual friends.")).toBeVisible();
  await expect(analytics).toBeChecked();
  await expect(visibility).toHaveText("Public");
  await page.reload();
  await expect(analytics).toBeChecked();
  await analytics.click();
  await expect(page.getByText("Analytics are private.")).toBeVisible();
  await expect(analytics).not.toBeChecked();
  expect(analyticsSaves).toEqual([true, false]);
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(320);
});
