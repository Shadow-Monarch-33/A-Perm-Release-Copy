import { expect, test } from "@playwright/test";
import { startLocalMultiplayerServer } from "../../worker/src/localDevServer";

test("a joined lobby waits for reconnect and lets the host retry a dropped start", async ({ browser, baseURL }) => {
  const port = Number(process.env.MP_PORT ?? 6003);
  const existing = await fetch(`http://127.0.0.1:${port}/api/health`).then(r => r.ok).catch(() => false);
  const server = existing ? null : await startLocalMultiplayerServer(port);
  const hostContext = await browser.newContext();
  const guestContext = await browser.newContext();
  const host = await hostContext.newPage();
  const guest = await guestContext.newPage();
  let attempt = 0;
  let dropNextStart = true;
  let holdHostSnapshot = false;
  let sendSnapshot: (() => void) | undefined;
  let closeHostSocket: (() => void) | undefined;
  await host.routeWebSocket("**/api/rooms/*/ws", ws => {
    const real = ws.connectToServer();
    closeHostSocket = () => ws.close({ code: 1001 });
    real.onMessage(raw => {
      if (holdHostSnapshot && JSON.parse(String(raw)).type === "state_sync") {
        sendSnapshot = () => ws.send(raw);
      } else {
        ws.send(raw);
      }
    });
    ws.onMessage(raw => {
      if (JSON.parse(String(raw)).type === "start_match") {
        attempt++;
        if (dropNextStart) { dropNextStart = false; return; }
      }
      real.send(raw);
    });
  });

  try {
    await Promise.all([host.goto(`${baseURL}/#/race/battle`), guest.goto(`${baseURL}/#/race/battle`)]);
    await host.getByTestId("mp-nickname-input").fill("Start Host");
    await host.getByTestId("mp-create-btn").click();
    const room = (await host.getByTestId("mp-room-code").locator("strong").innerText()).trim();
    await guest.getByTestId("mp-join-code-input").fill(room);
    await guest.getByTestId("mp-nickname-input").fill("Start Guest");
    await guest.getByTestId("mp-join-btn").click();
    const start = host.getByTestId("mp-start-match-btn");
    await expect(start).toBeEnabled();
    await expect(guest.getByTestId("mp-start-match-btn")).toHaveCount(0);

    await start.click();
    await expect(start).toHaveText("Starting…");
    await expect(start).toBeDisabled();
    await expect(host.getByRole("alert")).toContainText("Battle didn’t start. Try again.", { timeout: 7_000 });
    await expect(start).toBeEnabled();
    expect(attempt).toBe(1);

    holdHostSnapshot = true;
    closeHostSocket?.();
    await expect.poll(() => Boolean(sendSnapshot), { timeout: 8_000 }).toBe(true);
    await expect(host.getByTestId("mp-connection-status")).not.toHaveText("Live");
    await expect(start).toBeDisabled();
    holdHostSnapshot = false;
    sendSnapshot?.();
    await expect(host.getByTestId("mp-connection-status")).toHaveText("Live");
    await start.click();

    const hostStage = host.getByTestId("mp-solving-stage");
    const guestStage = guest.getByTestId("mp-solving-stage");
    await expect(hostStage).toBeVisible();
    await expect(guestStage).toBeVisible();
    expect(attempt).toBe(2);
  } finally {
    await Promise.all([hostContext.close(), guestContext.close()]);
    await server?.close();
  }
});
