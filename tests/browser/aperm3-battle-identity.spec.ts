import { expect, test } from "@playwright/test";
import { startLocalMultiplayerServer } from "../../worker/src/localDevServer";

const workerPort = Number(process.env.BATTLE_IDENTITY_WORKER_PORT);

test("signed-in Battle shows the claimed username on both sides of a code invite", async ({ browser }) => {
  test.skip(!Number.isInteger(workerPort) || workerPort <= 0, "Requires a local preview configured for the disposable Worker port.");
  const server = await startLocalMultiplayerServer(workerPort);
  const host = await browser.newPage();
  const guest = await browser.newPage();
  const user = {
    id: "00000000-0000-4000-8000-000000000056",
    email: "battle-private-email@local.test",
    aud: "authenticated", role: "authenticated", app_metadata: {},
    user_metadata: { display_name: "Never Show This Name" },
  };
  try {
    await host.route("**/auth/v1/**", route => route.fulfill({ json: user }));
    await host.route("**/rest/v1/**", route => {
      if (route.request().url().endsWith("/rpc/account_identity")) {
        return route.fulfill({ json: { username: "Real_Cuber", displayName: "Never Show This Name" } });
      }
      return route.fulfill({ json: null });
    });
    await host.addInitScript(user => {
      const exp = Math.floor(Date.now() / 1_000) + 3600;
      const token = [btoa(JSON.stringify({ alg: "HS256" })), btoa(JSON.stringify({ sub: user.id, exp, role: "authenticated" })), "local-only"].join(".");
      localStorage.setItem("aperm-active-account-v1", JSON.stringify({ accountId: user.id, email: user.email, displayName: user.user_metadata.display_name, generation: 1 }));
      localStorage.setItem("aperm-auth-session-v1", JSON.stringify({ access_token: token, refresh_token: "local-only", expires_at: exp, token_type: "bearer", user }));
      sessionStorage.setItem("aperm-mp-nickname", "SavedGuestNickname");
    }, user);
    await host.goto("/#/race/battle");
    await expect(host.getByTestId("mp-account-username")).toHaveText("Real_Cuber");
    await expect(host.getByTestId("mp-nickname-input")).toHaveCount(0);
    await host.getByTestId("mp-create-btn").click();
    const room = host.getByTestId("mp-room-code");
    await expect(room).toBeVisible();
    const code = (await room.innerText()).trim().match(/[A-Z0-9]{6}$/)?.[0];
    expect(code).toBeDefined();

    await guest.goto(`/#/race/battle/${code}`);
    await guest.getByTestId("mp-nickname-input").fill("Guest Cuber");
    await guest.getByTestId("mp-join-btn").click();
    const hostRoom = host.getByRole("region", { name: "Battle Room" });
    const guestRoom = guest.getByRole("region", { name: "Battle Room" });
    for (const panel of [hostRoom, guestRoom]) {
      await expect(panel.locator(".battle-player-name").filter({ hasText: "Real_Cuber" })).toBeVisible();
      await expect(panel.locator(".battle-player-name").filter({ hasText: "Guest Cuber" })).toBeVisible();
      await expect(panel.getByText("Never Show This Name")).toHaveCount(0);
      await expect(panel.getByText(user.email)).toHaveCount(0);
    }
    expect(await host.evaluate(() => sessionStorage.getItem("aperm-mp-nickname"))).toBe("SavedGuestNickname");
    await host.reload();
    await expect(hostRoom.locator(".battle-player-name").filter({ hasText: "Real_Cuber" })).toBeVisible();
  } finally {
    await host.close();
    await guest.close();
    await server.close();
  }
});
