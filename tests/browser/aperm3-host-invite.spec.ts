import { expect, test, type Page } from "@playwright/test";
import { startLocalMultiplayerServer } from "../../worker/src/localDevServer";

test("a host invites a mutual into the same Battle room from its Invite dialog", async ({ browser }) => {
  test.skip(process.env.RUN_ROOM_INVITE_BROWSER !== "1", "Use isolated Supabase and Battle URLs on ports 56421 and 6143.");
  const localWorker = await fetch("http://127.0.0.1:6143/api/health").catch(() => null);
  const server = localWorker?.ok ? null : await startLocalMultiplayerServer(6143);
  const host = await browser.newPage();
  const guest = await browser.newPage();
  const hostId = "00000000-0000-4000-8000-000000000081";
  const guestId = "00000000-0000-4000-8000-000000000082";
  const noticeId = "00000000-0000-4000-8000-000000000083";
  const relation = { following: "accepted", followsYou: "accepted", friend: "friends", isSelf: false };
  const friend = { id: guestId, displayName: "Battle Friend", handle: "battle-friend", relationship: relation };
  let invitedRoom = "";
  let published = false;
  const token = "stub-proof-for-browser.test";
  async function session(page: Page, id: string) {
    const user = { id, email: "test@local.test", aud: "authenticated", role: "authenticated",
      app_metadata: {}, user_metadata: {}, created_at: new Date().toISOString() };
    await page.route("**/auth/v1/**", route => route.fulfill({ json: user }));
    await page.route("**/rest/v1/**", route => {
      const path = new URL(route.request().url()).pathname;
      if (path.endsWith("/account_identity")) return route.fulfill({ json: { username: id === hostId ? "battlehost" : "battleguest" } });
      if (path.endsWith("/social_people")) {
        expect(route.request().postDataJSON().p_kind).toBe("friends");
        return route.fulfill({ json: [friend] });
      }
      if (path.endsWith("/social_unread_count")) return route.fulfill({ json: id === guestId && published ? 1 : 0 });
      if (path.endsWith("/social_inbox")) return route.fulfill({ json: id === guestId && published ? [{
        id: noticeId, kind: "battle_invite", readAt: null, createdAt: new Date().toISOString(),
        expiresAt: new Date(Date.now() + 60_000).toISOString(),
        actor: { id: hostId, handle: "battle-host", displayName: "Battle Host", relationship: relation },
      }] : [] });
      return route.fulfill({ json: null });
    });
    await page.addInitScript(user => {
      localStorage.setItem("aperm-active-account-v1", JSON.stringify({
        accountId: user.id, email: user.email, displayName: "Local Cuber", generation: 1,
      }));
      const exp = Math.floor(Date.now() / 1000) + 3600;
      const access = [btoa(JSON.stringify({ alg: "HS256" })), btoa(JSON.stringify({ sub: user.id, exp, role: "authenticated" })), "fixture-only"].join(".");
      localStorage.setItem("aperm-auth-session-v1", JSON.stringify({
        access_token: access, refresh_token: "fixture-only", expires_at: exp, token_type: "bearer", user,
      }));
    }, user);
  }
  try {
    await session(host, hostId);
    await session(guest, guestId);
    await host.route("**/invite-proof", async route => {
      invitedRoom = new URL(route.request().url()).pathname.split("/")[3];
      expect(route.request().postDataJSON()).toMatchObject({
        socialActor: hostId, socialRecipient: guestId, participantToken: expect.any(String),
      });
      await route.fulfill({ json: { socialProof: token } });
    });
    await host.route("**/functions/v1/social-battle", async route => {
      expect(route.request().postDataJSON()).toMatchObject({
        action: "publish_room", subject: guestId, room: invitedRoom, proof: token,
      });
      published = true;
      await route.fulfill({ json: { sent: true } });
    });
    await guest.route("**/functions/v1/social-battle", async route => {
      const body = route.request().postDataJSON();
      expect(body).toMatchObject({ action: "join", subject: noticeId });
      const response = await fetch(`http://127.0.0.1:6143/api/rooms/${invitedRoom}/join`, {
        method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ nickname: "GuestCuber" }),
      });
      expect(response.ok).toBe(true);
      await route.fulfill({ json: await response.json() });
    });
    await guest.goto("/#/race");
    await guest.getByTestId("v3-topbar-notifications").click();
    await expect(guest.getByText("Quiet for now.")).toBeVisible();

    await host.goto("/#/race/battle");
    await host.getByTestId("mp-create-btn").click();
    const code = (await host.getByTestId("mp-room-code").locator("strong").innerText()).trim();
    await host.getByRole("button", { name: "Invite a friend" }).click();
    const dialog = host.getByRole("dialog", { name: "Invite to Battle" });
    await expect(dialog.getByRole("button", { name: "Copy link" })).toBeVisible();
    await dialog.getByRole("button", { name: "Invite Battle Friend" }).click();
    await expect(dialog.getByRole("button", { name: "Sent to Battle Friend" })).toBeDisabled();
    expect(invitedRoom).toBe(code);

    await guest.getByRole("button", { name: "Join Battle" }).click();
    await expect(guest.getByTestId("mp-room-code")).toContainText(code);
    await expect(host.getByTestId("mp-start-match-btn")).toBeEnabled();
    await expect(dialog).toHaveCount(0);
  } finally {
    await host.context().close();
    await guest.context().close();
    await server?.close();
  }
});
