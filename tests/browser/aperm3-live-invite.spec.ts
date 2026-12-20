import { expect, test } from "@playwright/test";

for (const transport of ["realtime", "poll"] as const) {
  test(`an already-open notification bell and inbox receive a Battle invite through ${transport}`, async ({ page }) => {
    const viewer = "00000000-0000-4000-8000-000000000091";
    const sender = "00000000-0000-4000-8000-000000000092";
    const id = "00000000-0000-4000-8000-000000000093";
    const user = { id: viewer, email: "live-invite@local.test", aud: "authenticated", role: "authenticated",
      app_metadata: {}, user_metadata: {}, created_at: new Date().toISOString() };
    let published = false;
    const emit: (() => void)[] = [];
    await page.routeWebSocket("**/realtime/v1/websocket**", socket => {
      if (transport === "poll") { socket.close({ code: 1001 }); return; }
      socket.onMessage(message => {
        if (typeof message !== "string") return;
        const [join, ref, topic, event, payload] = JSON.parse(message);
        if (event === "phx_join") {
          const filter = payload.config.postgres_changes[0];
          expect(filter).toMatchObject({ schema: "public", table: "social_inbox_signals", filter: "recipient_id=eq." + viewer });
          const binding = emit.length + 1;
          socket.send(JSON.stringify([join, ref, topic, "phx_reply", {
            status: "ok", response: { postgres_changes: [{ ...filter, id: binding }] },
          }]));
          emit.push(() => socket.send(JSON.stringify([join, null, topic, "postgres_changes", {
            ids: [binding], data: { type: "INSERT", schema: "public", table: "social_inbox_signals",
              columns: [{ name: "recipient_id", type: "uuid" }, { name: "revision", type: "int8" }],
              record: { recipient_id: viewer, revision: 1 }, commit_timestamp: new Date().toISOString() },
          }])));
        } else if (event === "heartbeat") {
          socket.send(JSON.stringify([join, ref, topic, "phx_reply", { status: "ok", response: {} }]));
        }
      });
    });
    await page.route("**/auth/v1/**", route => route.fulfill({ json: user }));
    await page.route("**/rest/v1/**", route => {
      const path = new URL(route.request().url()).pathname;
      if (path.endsWith("/social_unread_count")) return route.fulfill({ json: published ? 1 : 0 });
      if (path.endsWith("/social_inbox")) return route.fulfill({ json: published ? [{
        id, kind: "battle_invite", readAt: null, createdAt: new Date().toISOString(),
        expiresAt: new Date(Date.now() + 60_000).toISOString(),
        actor: { id: sender, handle: "battle-friend", displayName: "Battle Friend",
          relationship: { following: "accepted", followsYou: "accepted", friend: "friends", isSelf: false } },
      }] : [] });
      return route.fulfill({ json: null });
    });
    await page.addInitScript(user => {
      localStorage.setItem("aperm-active-account-v1", JSON.stringify({
        accountId: user.id, email: user.email, displayName: "Local Cuber", generation: 1,
      }));
      const exp = Math.floor(Date.now() / 1000) + 3600;
      const token = [btoa(JSON.stringify({ alg: "HS256" })), btoa(JSON.stringify({ sub: user.id, exp, role: "authenticated" })), "fixture-only"].join(".");
      localStorage.setItem("aperm-auth-session-v1", JSON.stringify({
        access_token: token, refresh_token: "fixture-only", expires_at: exp, token_type: "bearer", user,
      }));
    }, user);
    await page.goto("/#/race");
    const bell = page.getByTestId("v3-topbar-notifications");
    await bell.click();
    const panel = page.getByRole("dialog", { name: "Notifications" });
    await expect(panel.getByText("Quiet for now.")).toBeVisible();
    if (transport === "realtime") await expect.poll(() => emit.length).toBe(2);

    published = true;
    emit.forEach(send => send());
    const timeout = transport === "realtime" ? 2_000 : 7_000;
    await expect(bell).toHaveAccessibleName("Notifications (1 unread)", { timeout });
    await expect(panel.getByText("invited you to Battle")).toBeVisible({ timeout });
    await expect(page).toHaveURL(/#\/race$/);
  });
}
