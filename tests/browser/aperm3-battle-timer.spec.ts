import { expect, test, type Page } from "@playwright/test";
import { startLocalMultiplayerServer } from "../../worker/src/localDevServer";

async function startTimer(page: Page) {
  const timer = page.getByTestId("mp-solving-stage").locator("#timer");
  await timer.focus();
  await page.keyboard.down("Space");
  await expect(timer).toHaveAttribute("data-phase", "ready");
  await page.keyboard.up("Space");
  await expect(timer).toHaveAttribute("data-phase", "running");
}

test("Battle cancels a pre-start hold and waits for both confirmed results", async ({ browser }) => {
  const port = Number(process.env.MP_PORT ?? 6003);
  const existing = await fetch(`http://127.0.0.1:${port}/api/health`).then((r) => r.ok).catch(() => false);
  const server = existing ? null : await startLocalMultiplayerServer(port);
  const a = await browser.newContext();
  const b = await browser.newContext({ hasTouch: true, viewport: { width: 390, height: 844 } });
  await b.addInitScript(() => localStorage.setItem("cubelab-preferences", JSON.stringify({
    version: 1, inspectionEnabled: true, holdMs: 200,
  })));
  try {
    const alice = await a.newPage();
    const bob = await b.newPage();
    await bob.clock.install();
    const app = process.env.PLAYWRIGHT_BASE_URL ?? "http://localhost:6001";
    await Promise.all([alice.goto(`${app}/#/race/battle`), bob.goto(`${app}/#/race/battle`)]);
    await alice.getByTestId("mp-nickname-input").fill("Test Alice");
    await alice.getByTestId("mp-create-btn").click();
    const room = await alice.getByTestId("mp-room-code").locator("strong").innerText();
    await bob.getByTestId("mp-join-code-input").fill(room.trim());
    await bob.getByTestId("mp-nickname-input").fill("Test Bob");
    await bob.getByTestId("mp-join-btn").click();
    await alice.getByTestId("mp-start-match-btn").click();
    const aliceTimer = alice.getByTestId("mp-solving-stage").locator("#timer");
    await expect(aliceTimer).toHaveAttribute("data-timer-ready", "true");
    await expect(bob.getByTestId("mp-solving-stage").locator("#timer")).toHaveAttribute("data-timer-ready", "true");

    await aliceTimer.focus();
    await alice.keyboard.down("Space");
    await expect(aliceTimer).toHaveAttribute("data-phase", "ready");
    await expect(aliceTimer).toHaveAttribute("data-immersive", "false");
    await alice.keyboard.press("Escape");
    await alice.keyboard.up("Space");
    await expect(aliceTimer).toHaveAttribute("data-phase", "idle");
    await startTimer(alice);
    await expect(aliceTimer).toHaveAttribute("data-immersive", "true");
    expect(await alice.evaluate(() => Boolean(document.fullscreenElement))).toBe(false);
    await alice.keyboard.press("Shift");
    await expect(aliceTimer).toHaveAttribute("data-phase", "running");
    await alice.keyboard.press("k");
    await alice.getByTestId("mp-result-ok").click();
    await expect(alice.getByTestId("mp-submitted-time")).toContainText("Waiting for opponent");
    await alice.keyboard.press("Space");
    await expect(aliceTimer).toHaveCount(0);

    const bobTimer = bob.getByTestId("mp-solving-stage").locator("#timer");
    const touch = { pointerType: "touch", pointerId: 12, isPrimary: true, button: 0 };
    await bobTimer.dispatchEvent("pointerdown", touch);
    await expect(bobTimer).toHaveAttribute("data-phase", "inspection-start");
    await expect(bobTimer).toHaveAttribute("data-immersive", "true");
    await bobTimer.dispatchEvent("pointerup", touch);
    await expect(bobTimer).toHaveAttribute("data-phase", "inspecting");
    await expect(bobTimer).toHaveAttribute("data-inspection-tone", "normal");
    await bob.clock.fastForward(15100);
    await expect(bobTimer).toHaveAttribute("data-inspection-tone", "late");
    await expect(bobTimer).toContainText("+2");
    await bobTimer.dispatchEvent("pointerdown", touch);
    await expect(bobTimer).toHaveAttribute("data-phase", "ready");
    await expect(bobTimer).toHaveAttribute("data-immersive", "true");
    await bobTimer.dispatchEvent("pointerup", touch);
    await expect(bobTimer).toHaveAttribute("data-phase", "running");
    await expect(bobTimer).toHaveAttribute("data-immersive", "true");
    const mobileBounds = await bobTimer.boundingBox();
    expect(mobileBounds?.x).toBeCloseTo(0, 0);
    expect(mobileBounds?.y).toBeCloseTo(0, 0);
    expect(mobileBounds?.width).toBeCloseTo(390, 0);
    expect(mobileBounds?.height).toBeCloseTo(844, 0);
    expect(await bob.evaluate(() => Boolean(document.fullscreenElement))).toBe(false);
    await bobTimer.tap();
    await expect(bob.locator(".timer-area.immersive-timer:visible")).toHaveCount(0);
    await expect(bob.getByTestId("mp-submitted-time")).toContainText("Inspection +2 applied");
    await bob.getByTestId("mp-result-ok").click();
    await expect(alice.getByTestId("mp-solving-stage")).toContainText("Round 2", { timeout: 15000 });
    await expect(bob.getByTestId("mp-solving-stage")).toContainText("Round 2", { timeout: 15000 });
    await expect(aliceTimer).toHaveAttribute("data-timer-ready", "true");
    await bobTimer.tap();
    await expect(bobTimer).toHaveAttribute("data-phase", "inspecting");
    await bob.clock.fastForward(17100);
    await expect(bob.getByTestId("mp-inspection-dnf-notice")).toBeVisible();
    await expect(bob.locator(".timer-area.immersive-timer:visible")).toHaveCount(0);
    await expect(bob.getByTestId("mp-result-ok")).toHaveCount(0);
  } finally {
    await a.close();
    await b.close();
    await server?.close();
  }
});
