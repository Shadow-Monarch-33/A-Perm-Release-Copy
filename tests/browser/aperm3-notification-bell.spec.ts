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

for (const result of ["accepted", "pending"] as const) {
  test(`Accept keeps the same read follow notification and shows the verified ${result} state`, async ({ page }) => {
    const viewer = "00000000-0000-4000-8000-000000000061";
    const requester = "00000000-0000-4000-8000-000000000062";
    const id = "00000000-0000-4000-8000-000000000063";
    const email = "follow-inbox@local.test";
    const createdAt = new Date().toISOString();
    const actor = {
      id: requester, handle: "friend_cuber", displayName: "Friend Cuber",
      relationship: { following: "none", followsYou: "pending", friend: "none", isSelf: false },
    };
    let notice = { id, kind: "follow_request", createdAt, readAt: null as string | null, actor };
    const actions: string[] = [];
    let suspendNext = false;
    let waiting = false;
    let release: (() => void) | undefined;
    const user = { id: viewer, email, aud: "authenticated", role: "authenticated",
      app_metadata: {}, user_metadata: {}, created_at: createdAt };
    await page.route("**/auth/v1/**", route => route.fulfill({ json: user }));
    await page.addInitScript(user => {
      localStorage.setItem("aperm-active-account-v1", JSON.stringify({
        accountId: user.id, email: user.email, displayName: "Fixture Viewer", generation: 1,
      }));
      const exp = Math.floor(Date.now() / 1000) + 3600;
      const token = [btoa(JSON.stringify({ alg: "HS256" })), btoa(JSON.stringify({ sub: user.id, exp, role: "authenticated" })), "local-only"].join(".");
      localStorage.setItem("aperm-auth-session-v1", JSON.stringify({ access_token: token, refresh_token: "local-only", expires_at: exp, token_type: "bearer", user }));
    }, user);
    await page.route("**/rest/v1/**", async route => {
      const pathname = new URL(route.request().url()).pathname;
      if (pathname.endsWith("/social_unread_count")) return route.fulfill({ json: notice.readAt ? 0 : 1 });
      if (pathname.endsWith("/social_inbox")) {
        const snapshot = structuredClone(notice);
        if (suspendNext) {
          suspendNext = false;
          waiting = true;
          await new Promise<void>(resolve => { release = resolve; });
        }
        return route.fulfill({ json: [snapshot] });
      }
      if (pathname.endsWith("/social_act_on_follow_notice")) {
        const { p_id, p_action } = route.request().postDataJSON();
        expect(p_id).toBe(id);
        actions.push(p_action);
        const relationship = p_action === "accept"
          ? { ...actor.relationship, followsYou: "accepted" }
          : { ...actor.relationship, followsYou: "accepted", following: result, friend: result === "accepted" ? "friends" : "none" };
        notice = { ...notice, kind: "follow_request_approved", readAt: notice.readAt ?? createdAt, actor: { ...actor, relationship } };
        return route.fulfill({ json: { kind: notice.kind, readAt: notice.readAt, relationship } });
      }
      return route.fulfill({ json: null });
    });
    await page.setViewportSize({ width: result === "accepted" ? 1366 : 320, height: 760 });
    await page.goto("/#/race");
    const bell = page.getByTestId("v3-topbar-notifications");
    await expect(bell).toHaveAccessibleName("Notifications (1 unread)");
    await bell.click();
    const panel = page.getByRole("dialog", { name: "Notifications" });
    const row = panel.locator(`[data-notice-id="${id}"]`);
    await expect(row.getByRole("button", { name: "Accept", exact: true })).toBeVisible();
    await expect(row.getByRole("button", { name: "Decline follow request" })).toBeVisible();
    await expect(row.getByRole("button", { name: "Follow back" })).toHaveCount(0);
    const original = await row.elementHandle();

    suspendNext = true;
    await page.evaluate(() => window.dispatchEvent(new Event("focus")));
    await expect.poll(() => waiting).toBe(true);
    try {
      await row.getByRole("button", { name: "Accept", exact: true }).click();
      await expect(row).toHaveAttribute("data-unread", "false");
      await expect(row).toContainText("You accepted their follow request.");
      await expect(row.getByRole("button", { name: "Decline follow request" })).toHaveCount(0);
      await expect(row.getByRole("button", { name: "Follow back" })).toBeVisible();
    } finally {
      release?.();
    }
    await expect(bell).toHaveAccessibleName("Notifications");
    await row.getByRole("button", { name: "Follow back" }).click();
    const final = result === "accepted" ? "Following each other" : "Follow request sent";
    await expect(row.getByRole("status")).toHaveText(final);
    await expect(row).toHaveAttribute("data-unread", "false");
    expect(await row.evaluate((current, first) => current === first, original)).toBe(true);
    await expect(bell).toHaveAccessibleName("Notifications");
    expect(actions).toEqual(["accept", "follow_back"]);
    await panel.getByRole("button", { name: "Close notifications" }).click();
    await bell.click();
    await expect(row.getByRole("status")).toHaveText(final);
    await expect(row).toHaveAttribute("data-unread", "false");
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(result === "accepted" ? 1366 : 320);
  });
}
