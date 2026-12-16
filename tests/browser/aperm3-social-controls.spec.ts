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
    visibility: "private", discoverable: false, sharingPolicy: "legacy", profileSummarySharing: false,
    friendAnalyticsSharing: false, friendAnalyticsDefault: false,
    statsAudience: "friends", calendarAudience: "friends", presenceAudience: "friends",
    listsAudience: "friends", requests: "everyone",
  };
  let bootstraps = 0;
  const analyticsSaves: boolean[] = [];
  const privacySaves: object[] = [];
  const searchSaves: boolean[] = [];
  await page.route("**/rest/v1/**", async route => {
    const path = new URL(route.request().url()).pathname;
    if (path.endsWith("/social_ensure_private")) {
      bootstraps++;
      return route.fulfill({ json: settings });
    }
    if (path.endsWith("/social_save")) {
      const changes = route.request().postDataJSON().p_settings;
      privacySaves.push(changes);
      settings = { ...settings, ...changes,
        ...(changes.useProfileSummarySharing ? { sharingPolicy: "profile", profileSummarySharing: true } : {}),
      };
      return route.fulfill({ json: settings });
    }
    if (path.endsWith("/social_set_discoverable")) {
      settings.discoverable = route.request().postDataJSON().p_enabled;
      searchSaves.push(settings.discoverable);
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
  const save = page.getByRole("button", { name: "Save changes" });
  const confirmation = page.getByRole("dialog", { name: "Make your profile public?" });
  const list = page.getByRole("button", { name: "List my username" });
  await expect(visibility).toHaveText("Private");
  await expect(list).toBeVisible();
  await expect(page.getByRole("combobox", { name: "Connections lists" })).toHaveCount(0);
  const hideConnections = page.getByRole("button", { name: "Make connections lists private" });
  await expect(hideConnections).toBeVisible();
  await expect(page.getByRole("checkbox", { name: /show me in cuber search|apply these sharing rules/i })).toHaveCount(0);
  const beforeSave = bootstraps;
  await save.click();
  await expect(page.getByText("Saved.", { exact: true })).toBeVisible();
  expect(privacySaves).toHaveLength(1);
  expect(privacySaves[0]).not.toHaveProperty("useProfileSummarySharing");
  expect(privacySaves[0]).not.toHaveProperty("listsAudience");
  expect(settings.listsAudience).toBe("friends");
  expect(searchSaves).toEqual([]);

  await chooseOption(visibility, "public");
  await save.click();
  await expect(confirmation).toBeVisible();
  await confirmation.getByRole("button", { name: "Cancel" }).click();
  await expect(confirmation).toHaveCount(0);
  await expect(save).toBeFocused();
  expect(settings.visibility).toBe("private");
  expect(privacySaves).toHaveLength(1);
  expect(searchSaves).toEqual([]);

  await save.click();
  await confirmation.getByRole("button", { name: "Make public" }).click();
  await expect(confirmation).toHaveCount(0);
  await expect(visibility).toHaveText("Public");
  expect(privacySaves[1]).toMatchObject({ visibility: "public", useProfileSharing: true, useProfileSummarySharing: true });
  expect(privacySaves[1]).not.toHaveProperty("discoverable");
  expect(searchSaves).toEqual([]);
  await expect(list).toBeVisible();

  await chooseOption(visibility, "private");
  await save.click();
  await expect(confirmation).toHaveCount(0);
  await expect.poll(() => settings.visibility).toBe("private");
  expect(privacySaves[2]).not.toHaveProperty("useProfileSummarySharing");
  expect(searchSaves).toEqual([]);
  await list.click();
  await expect(page.getByText("Listed in cuber search", { exact: true })).toBeVisible();
  await expect(list).toHaveCount(0);
  expect(searchSaves).toEqual([true]);
  expect(bootstraps).toBe(beforeSave);
  expect(settings.listsAudience).toBe("friends");
  await hideConnections.click();
  await expect(hideConnections).toHaveCount(0);
  expect(privacySaves[3]).toEqual({ listsAudience: "only_me" });
  expect(settings.listsAudience).toBe("only_me");
  const shareTrends = page.getByRole("button", { name: "Share weekly trends with mutuals" });
  const stopSharing = page.getByRole("button", { name: "Stop sharing weekly trends" });
  await expect(shareTrends).toBeVisible();
  expect(analyticsSaves).toEqual([]);
  await shareTrends.press("Space");
  await expect(page.getByText("Analytics shared with mutual friends.")).toBeVisible();
  await expect(stopSharing).toBeVisible();
  await expect(visibility).toHaveText("Private");
  await page.reload();
  await expect(stopSharing).toBeVisible();
  await stopSharing.click();
  await expect(page.getByText("Analytics are private.")).toBeVisible();
  await expect(shareTrends).toBeVisible();
  expect(analyticsSaves).toEqual([true, false]);

  settings = { ...settings, friendAnalyticsSharing: true, friendAnalyticsDefault: true };
  await page.reload();
  await expect(page.getByText("Weekly trends shared with mutuals")).toBeVisible();
  await expect(page.getByText(/Unfollowing or blocking removes access/)).toBeVisible();
  await expect(shareTrends).toHaveCount(0);
  await expect(stopSharing).toHaveCount(0);
  expect(analyticsSaves).toEqual([true, false]);
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(320);
});


test("new password signup discloses cuber listing and mutual trends before sending them", async ({ page }) => {
  await page.goto("/#/profile");
  await page.getByTestId("v3-topbar-signup-btn").click();
  const dialog = page.getByTestId("v3-account-dialog");
  const username = dialog.getByPlaceholder("Username", { exact: true });
  await expect(username).toHaveAccessibleDescription(/Signed-in cubers can find your username and display name in search/);
  await expect(username).toHaveAccessibleDescription(/Only people you follow who follow you back can see your synced weekly averages and solve counts/);
  await page.route("**/auth/v1/signup", (route) => route.fulfill({
    status: 400,
    json: { message: "Test signup request captured." },
  }));
  await username.fill("test_signup_listing");
  await dialog.getByPlaceholder("Display name", { exact: true }).fill("Signup Listing");
  await dialog.getByPlaceholder("Email", { exact: true }).fill("listing@local.test");
  await dialog.getByPlaceholder("Password", { exact: true }).fill("TestListingPass12!");
  await dialog.getByPlaceholder("Confirm Password", { exact: true }).fill("TestListingPass12!");
  const signup = page.waitForRequest((req) => new URL(req.url()).pathname.endsWith("/auth/v1/signup"));
  await dialog.getByTestId("v3-account-signup-submit").click();
  expect((await signup).postDataJSON()).toMatchObject({ data: {
    aperm_search_listing_v1: true,
    aperm_mutual_analytics_v1: true,
    aperm_username: "test_signup_listing",
    display_name: "Signup Listing",
  } });
});
