import { expect, test, type Page } from "@playwright/test";
import { startLocalMultiplayerServer } from "../../worker/src/localDevServer";

const workerPort = Number(process.env.BATTLE_LAYOUT_WORKER_PORT);

test("joined Battle uses the Solve inset and keeps the timer centered before and after confirmation", async ({ browser }, info) => {
  test.skip(!Number.isInteger(workerPort) || workerPort <= 0, "Use an isolated preview pointing to BATTLE_LAYOUT_WORKER_PORT.");
  const server = await startLocalMultiplayerServer(workerPort);
  test.setTimeout(60000);
  const phone = await browser.newContext({ viewport: { width: 320, height: 640 }, colorScheme: "light" });
  const desktop = await browser.newContext({ viewport: { width: 1440, height: 900 }, colorScheme: "dark" });
  const host = await phone.newPage();
  const guest = await desktop.newPage();
  async function roomFits(page: Page, width: number, inset: number) {
    const room = page.getByRole("region", { name: "Battle Room" });
    await expect(room).toBeVisible();
    const box = await room.boundingBox();
    expect(box).not.toBeNull();
    expect(box!.x).toBeCloseTo(inset, 0);
    expect(box!.x + box!.width).toBeCloseTo(width - inset, 0);
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(width);
    const scramble = await page.getByTestId("mp-scramble-text").boundingBox();
    expect(scramble).not.toBeNull();
    expect(scramble!.x).toBeGreaterThanOrEqual(inset);
  }
  try {
    await host.goto("/#/race/battle");
    await expect(host.getByRole("region", { name: "Battle Room" })).toHaveCount(0);
    await host.getByTestId("mp-create-btn").click();
    await expect(host.getByTestId("mp-room-code")).toBeVisible();
    const code = (await host.getByTestId("mp-room-code").innerText()).trim().match(/[A-Z0-9]{6}$/)?.[0];
    expect(code).toBeDefined();

    await guest.goto(`/#/race/battle/${code}`);
    await guest.getByTestId("mp-join-btn").click();
    await expect(guest.getByTestId("mp-room-code")).toContainText(code!);
    await host.getByTestId("mp-start-match-btn").click();
    await expect(host.getByTestId("mp-solving-stage")).toBeVisible();
    await expect(guest.getByTestId("mp-solving-stage")).toBeVisible();
    await roomFits(host, 320, 12);
    await roomFits(guest, 1440, 43.2);

    const phoneTime = await host.locator(".battle-race-stage .timer-digits").boundingBox();
    expect(phoneTime).not.toBeNull();
    expect(phoneTime!.x + phoneTime!.width / 2).toBeCloseTo(160, 0);
    expect(phoneTime!.y + phoneTime!.height).toBeLessThan(640);
    await host.screenshot({ path: info.outputPath("battle-phone-active.png") });

    await guest.setViewportSize({ width: 1920, height: 1000 });
    await roomFits(guest, 1920, 44);
    const timer = guest.getByTestId("mp-solving-stage").locator("#timer");
    await guest.keyboard.down("Space");
    await expect(timer).toHaveClass(/ready/);
    await guest.keyboard.up("Space");
    await expect(timer).toHaveClass(/running/);
    await guest.waitForTimeout(120);
    await guest.keyboard.press("Space");
    await guest.getByTestId("mp-result-ok").click();
    const confirmed = guest.getByTestId("mp-submitted-time");
    await expect(confirmed).toContainText("Confirmed time");
    await roomFits(guest, 1920, 44);
    const digits = await confirmed.locator(".battle-waiting-value, .timer-digits").first().boundingBox();
    expect(digits).not.toBeNull();
    expect(digits!.x + digits!.width / 2).toBeCloseTo(960, 0);
    expect(digits!.y + digits!.height / 2).toBeLessThan(660);
    await guest.screenshot({ path: info.outputPath("battle-desktop-confirmed.png") });
  } finally {
    await phone.close();
    await desktop.close();
    await server.close();
  }
});
