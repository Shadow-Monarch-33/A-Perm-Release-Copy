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

test("Battle lobby gives the sidebar and entry controls room without mobile overflow", async ({ page }, info) => {
  for (const width of [320, 390, 1440, 2048]) {
    await page.setViewportSize({ width, height: 850 });
    await page.goto("/#/race/battle");
    const nav = page.getByRole("navigation", { name: "Switch race mode" });
    const create = page.getByTestId("mp-create-btn");
    const join = page.getByTestId("mp-join-btn");
    await expect(create).toBeVisible();
    await expect(join).toBeVisible();
    const navBox = await nav.boundingBox();
    expect(navBox).not.toBeNull();
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(width);
    if (width >= 1440) {
      expect(navBox!.width).toBeGreaterThan(250);
      expect(navBox!.height).toBeGreaterThan(260);
      expect((await create.boundingBox())!.x).toBeGreaterThan(navBox!.x + navBox!.width);
      const heights = await nav.getByRole("button").evaluateAll((buttons) =>
        buttons.map((button) => button.getBoundingClientRect().height),
      );
      expect(heights).toHaveLength(4);
      expect(Math.max(...heights) - Math.min(...heights)).toBeLessThan(2);
    }
    await page.screenshot({ path: info.outputPath(`battle-lobby-${width}.png`) });
  }
});

test("Battle uses the whole Solve overlay for keyboard and touch inspection, then restores room controls", async ({ browser }, info) => {
  test.skip(!Number.isInteger(workerPort) || workerPort <= 0, "Use an isolated preview pointing to BATTLE_LAYOUT_WORKER_PORT.");
  test.setTimeout(60000);
  const server = await startLocalMultiplayerServer(workerPort);
  const phone = await browser.newContext({
    viewport: { width: 390, height: 720 }, hasTouch: true, isMobile: true,
    colorScheme: "light", reducedMotion: "reduce",
  });
  const desktop = await browser.newContext({ viewport: { width: 1440, height: 900 }, colorScheme: "dark" });
  const host = await desktop.newPage();
  const guest = await phone.newPage();

  async function enableInspection(page: Page) {
    const roomSettings = page.getByTestId("v3-battle-settings");
    await expect(roomSettings).toBeVisible();
    await expect(roomSettings).toBeEnabled();
    const controls = page.locator(".v3-topbar button").filter({ visible: true });
    for (const control of await controls.all()) {
      if (await control.getAttribute("data-testid") !== "v3-battle-settings") {
        await expect(control).toBeDisabled();
      }
    }
    await roomSettings.click();
    const settings = page.getByRole("dialog", { name: "Settings" });
    const inspection = settings.getByRole("switch", { name: "Inspection enabled", exact: true });
    if ((await inspection.getAttribute("aria-checked")) !== "true") await inspection.click();
    await expect(inspection).toHaveAttribute("aria-checked", "true");
    await settings.getByRole("button", { name: "Close settings" }).click();
  }

  async function assertFullscreen(page: Page, phase: string) {
    const timer = page.getByTestId("mp-solving-stage").locator("#timer");
    await expect(timer).toHaveAttribute("data-phase", phase);
    await expect(timer).toHaveAttribute("data-immersive", "true");
    await expect(page.getByTestId("mp-copy-invite")).toBeHidden();
    await expect(page.getByTestId("mp-scramble-text")).toBeHidden();
    const coversViewport = await timer.evaluate(el => {
      const { x, y, width, height } = el.getBoundingClientRect();
      const corners = [[1, 1], [innerWidth - 2, 1], [1, innerHeight - 2], [innerWidth - 2, innerHeight - 2]];
      const digits = el.querySelector(".timer-digits")!.getBoundingClientRect();
      return x === 0 && y === 0 && Math.abs(width - innerWidth) < 1 && Math.abs(height - innerHeight) < 1 &&
        Math.abs(digits.x + digits.width / 2 - innerWidth / 2) < 2 &&
        corners.every(([px, py]) => el.contains(document.elementFromPoint(px, py)));
    });
    expect(coversViewport).toBe(true);
    return timer;
  }

  try {
    await host.goto("/#/race/battle");
    await host.getByTestId("mp-create-btn").click();
    const room = host.getByTestId("mp-room-code");
    await expect(room).toBeVisible();
    const code = (await room.innerText()).trim().match(/[A-Z0-9]{6}$/)?.[0];
    expect(code).toBeDefined();
    await guest.goto(`/#/race/battle/${code}`);
    await guest.getByTestId("mp-join-btn").click();
    await expect(guest.getByTestId("mp-lobby-stage")).toBeVisible();
    await expect(host.getByTestId("mp-lobby-stage")).toContainText("Ready to Battle");
    const score = await host.getByTestId("mp-scoreboard").boundingBox();
    const dock = await host.getByTestId("mp-lobby-stage").boundingBox();
    expect(score!.height).toBeGreaterThan(390);
    expect(dock!.y + dock!.height).toBeGreaterThan(810);
    expect(dock!.y + dock!.height).toBeLessThanOrEqual(900);
    expect(await guest.evaluate(() => document.documentElement.scrollWidth)).toBe(390);
    await host.screenshot({ path: info.outputPath("battle-room-desktop.png") });
    await guest.screenshot({ path: info.outputPath("battle-room-phone.png") });
    await Promise.all([enableInspection(host), enableInspection(guest)]);
    await host.getByTestId("mp-start-match-btn").click();
    await expect(host.getByTestId("mp-solving-stage")).toBeVisible();
    await expect(guest.getByTestId("mp-solving-stage")).toBeVisible();

    await host.keyboard.down("Space");
    const hostTimer = await assertFullscreen(host, "inspection-start");
    await expect(hostTimer.getByTestId("timer-digits")).toHaveText("0.00");
    await host.screenshot({ path: info.outputPath("battle-keyboard-inspection-hold.png") });
    await host.keyboard.up("Space");
    await assertFullscreen(host, "inspecting");
    await expect(hostTimer.getByTestId("timer-digits")).toHaveCSS("color", "rgb(52, 211, 153)");
    await host.keyboard.down("Space");
    await assertFullscreen(host, "ready");
    await host.keyboard.up("Space");
    await assertFullscreen(host, "running");
    await host.keyboard.press("A");
    await expect(host.getByTestId("mp-scramble-text")).toBeVisible();
    await host.getByTestId("mp-result-ok").click();
    await expect(host.getByTestId("mp-submitted-time")).toContainText("Confirmed time");
    await expect(host.getByTestId("mp-copy-invite")).toBeEnabled();

    const cdp = await phone.newCDPSession(guest);
    const guestTimer = guest.getByTestId("mp-solving-stage").locator("#timer");
    async function touch(type: "touchStart" | "touchEnd") {
      const box = await guestTimer.boundingBox();
      expect(box).not.toBeNull();
      await cdp.send("Input.dispatchTouchEvent", {
        type,
        touchPoints: type === "touchStart" ? [{ x: box!.x + box!.width / 2, y: box!.y + box!.height / 2 }] : [],
      });
    }
    await touch("touchStart");
    await assertFullscreen(guest, "inspection-start");
    await touch("touchEnd");
    await assertFullscreen(guest, "inspecting");
    await expect(guestTimer.getByTestId("timer-digits")).toHaveCSS("color", "rgb(15, 118, 80)");
    await guest.screenshot({ path: info.outputPath("battle-touch-inspection.png") });
    await touch("touchStart");
    await assertFullscreen(guest, "ready");
    await touch("touchEnd");
    await assertFullscreen(guest, "running");
    await guestTimer.tap();
    await expect(guest.getByTestId("mp-scramble-text")).toBeVisible();
    await expect(guest.getByTestId("mp-result-ok")).toBeVisible();
    await expect(guest.getByTestId("mp-copy-invite")).toBeEnabled();
  } finally {
    await desktop.close();
    await phone.close();
    await server.close();
  }
});
