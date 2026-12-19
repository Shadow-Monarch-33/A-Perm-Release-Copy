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

for (const [width, height] of [[1440, 900], [390, 844], [320, 720]]) {
  test(`Battle lobby fits at ${width}×${height}`, async ({ page }, info) => {
    await page.setViewportSize({ width, height });
    await page.emulateMedia({ colorScheme: width === 1440 ? "dark" : "light" });
    await page.goto("/#/race/battle");
    const host = page.getByRole("form", { name: "Host a battle" });
    const guest = page.getByRole("form", { name: "Join a battle" });
    const create = host.getByTestId("mp-create-btn");
    const join = guest.getByTestId("mp-join-btn");
    await expect(page.getByText("Shared scramble")).toBeVisible();
    await expect(page.getByText("First to 3")).toBeVisible();
    await expect(page.getByRole("button", { name: "History" })).toBeVisible();
    await expect(page.getByRole("button", { name: "Random handle" })).toBeVisible();
    await expect(join).toBeInViewport({ ratio: 1 });
    await page.evaluate(() => document.fonts.ready);
    const [left, right, primary, secondary] = await Promise.all(
      [host, guest, create, join].map(control => control.boundingBox()),
    );
    const dock = await page.locator(".v3-mobile-nav").boundingBox();
    expect(secondary!.y + secondary!.height).toBeLessThanOrEqual(dock?.y ?? height);
    expect(await page.locator(".v3-main").evaluate(main => main.scrollWidth <= main.clientWidth)).toBe(true);
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(width);
    for (const pane of [left!, right!]) {
      expect(pane.x).toBeGreaterThanOrEqual(0);
      expect(pane.x + pane.width).toBeLessThanOrEqual(width);
    }
    if (width === 1440) {
      expect(left!.width).toBeGreaterThan(right!.width * 1.25);
      expect(left!.x + left!.width).toBeLessThanOrEqual(right!.x + 1);
      expect(primary!.y + primary!.height).toBeCloseTo(secondary!.y + secondary!.height, 0);
      expect(primary!.y + primary!.height).toBeGreaterThan(height * .7);
    } else {
      expect(right!.y).toBeGreaterThanOrEqual(left!.y + left!.height - 1);
      expect(left!.width).toBeCloseTo(right!.width, 0);
      expect(left!.width).toBeGreaterThan(width * .8);
    }
    await page.screenshot({ path: info.outputPath(`battle-lobby-${width}.png`) });
  });
}

test("Battle validates incomplete codes after editing and keeps the draft across History", async ({ page }) => {
  await page.goto("/#/race/battle");
  const code = page.getByRole("textbox", { name: "6-character code" });
  const handle = page.getByRole("textbox", { name: "Your handle" });
  await handle.fill("Test Cuber");
  await code.fill("a-b2");
  await expect(code).toHaveValue("AB2");
  await expect(code).toHaveAttribute("aria-invalid", "false");
  await code.press("Tab");
  await expect(code).toHaveAttribute("aria-invalid", "true");
  await expect(code).toHaveAccessibleDescription("Enter 6 letters or digits.");
  await code.fill("i0o1z9");
  await expect(code).toHaveValue("I0O1Z9");
  await expect(code).toHaveAttribute("aria-invalid", "false");
  await page.getByTestId("battle-tab-history").click();
  await expect(code).toBeHidden();
  await page.getByRole("button", { name: "Lobby", exact: true }).click();
  await expect(handle).toHaveValue("Test Cuber");
  await expect(code).toHaveValue("I0O1Z9");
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
    await page.goto("/#/profile");
    await page.getByTestId("v3-profile-settings-btn").click();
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
    await Promise.all([enableInspection(host), enableInspection(guest)]);
    await host.goto("/#/race/battle");
    await host.getByTestId("mp-create-btn").click();
    const room = host.getByTestId("mp-room-code");
    await expect(room).toBeVisible();
    const code = (await room.innerText()).trim().match(/[A-Z0-9]{6}$/)?.[0];
    expect(code).toBeDefined();
    await guest.goto(`/#/race/battle/${code}`);
    await guest.getByTestId("mp-join-btn").click();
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
