import { expect, test } from "@playwright/test";

test("verified inbox opens in place, marks notices read, and shows a friendly empty state", async ({ page }) => {
  const id = "00000000-0000-4000-8000-000000000027";
  const actor = "00000000-0000-4000-8000-000000000028";
  let showNotice = false;
  let readAt: string | null = null;
  const noticeId = "00000000-0000-4000-8000-000000000029";
  let markedId: string | null = null;
  await page.route("**/rest/v1/**", async route => {
    const path = new URL(route.request().url()).pathname;
    if (path.endsWith("/social_mark_read")) {
      markedId = route.request().postDataJSON().p_id;
      if (markedId === noticeId) readAt = new Date().toISOString();
      return route.fulfill({ json: null });
    }
    if (path.endsWith("/social_unread_count")) {
      return route.fulfill({ json: showNotice && !readAt ? 12 : 0 });
    }
    if (path.endsWith("/social_inbox")) {
      return route.fulfill({ json: showNotice ? [{
        id: noticeId, kind: "follow_accepted", readAt, createdAt: new Date().toISOString(),
        actor: { id: actor, handle: "practice-friend", displayName: "Practice Friend",
          relationship: { following: "accepted", followsYou: "none", friend: "none", isSelf: false } },
      }] : [] });
    }
    return route.fulfill({ json: null });
  });
  await page.route("**/auth/v1/**", route => route.fulfill({ json: {
    id, aud: "authenticated", role: "authenticated", email: "inbox-preview@local.test",
    app_metadata: {}, user_metadata: {}, created_at: new Date().toISOString(),
  } }));
  await page.addInitScript(id => {
    const email = "inbox-preview@local.test";
    const user = { id, email, aud: "authenticated", role: "authenticated",
      app_metadata: {}, user_metadata: {}, created_at: new Date().toISOString() };
    localStorage.setItem("aperm-active-account-v1", JSON.stringify({ accountId: id, email, displayName: "Local Cuber", generation: 1 }));
    const exp = Math.floor(Date.now() / 1000) + 3600;
    const token = [btoa(JSON.stringify({ alg: "HS256" })), btoa(JSON.stringify({ sub:id, exp, role:"authenticated" })), "local-only"].join(".");
    localStorage.setItem("aperm-auth-session-v1", JSON.stringify({ access_token:token, refresh_token:"local-only", expires_at:exp, token_type:"bearer", user }));
  }, id);
  await page.goto("/#/race");
  const bell = page.getByTestId("v3-topbar-notifications");
  await bell.click();
  const panel = page.getByRole("dialog", { name: "Notifications" });
  await expect(page).toHaveURL(/#\/race$/);
  await expect(panel.getByText("Quiet for now.")).toBeVisible();
  await panel.getByRole("button", { name: "Close notifications" }).click();
  await expect(bell).toBeFocused();
  showNotice = true;
  await page.evaluate(() => window.dispatchEvent(new Event("focus")));
  await expect(bell).toContainText("9+");
  await bell.click();
  await expect(panel.getByText("Practice Friend")).toBeVisible();
  await expect(panel.getByText("accepted your follow request")).toBeVisible();
  await panel.getByRole("button", { name: "Mark notification read" }).click();
  await expect(panel.getByRole("button", { name: "Mark notification read" })).toHaveCount(0);
  await expect(panel.locator("li[data-unread=false]")).toHaveCount(1);
  expect(markedId).toBe(noticeId);
  await expect(bell).not.toContainText("9+");
  await page.getByRole("heading", { name: "Race", exact: true }).click();
  await expect(panel).toHaveCount(0);
});
