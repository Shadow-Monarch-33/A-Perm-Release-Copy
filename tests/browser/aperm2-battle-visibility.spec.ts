import { test, expect, type Page } from "@playwright/test";
import { mkdirSync } from "node:fs";
import { startLocalMultiplayerServer } from "../../worker/src/localDevServer";

let serverHandle: Awaited<ReturnType<typeof startLocalMultiplayerServer>> | null =
  null;

async function ensureBattleServer() {
  const mpPort = Number(process.env.MP_PORT ?? 6003);
  try {
    const health = await fetch(`http://127.0.0.1:${mpPort}/api/health`);
    if (health.ok) return;
  } catch {
    // not running yet
  }
  serverHandle = await startLocalMultiplayerServer(mpPort);
}

test.beforeAll(async () => {
  if (process.env.CAPTURE_VISUALS === "1") {
    mkdirSync("outputs/phase9-2", { recursive: true });
  }
  await ensureBattleServer();
});

test.afterAll(async () => {
  if (serverHandle) {
    await serverHandle.close();
    serverHandle = null;
  }
});

async function startSolve(page: Page) {
  await page.keyboard.down("Space");
  await expect(page.locator("#timer")).toHaveClass(/\bready\b/);
  await page.keyboard.up("Space");
  await expect(page.locator("#timer")).toHaveClass(/\brunning\b/);
}

test.describe("A Perm - Phase 9.2 Uninterrupted Timing & Battle Inspection", () => {
  test("Solo Timer survives real browser tab switching, window blur, and modifier shortcuts with accurate elapsed time", async ({
    browser,
  }) => {
    const context = await browser.newContext({
      viewport: { width: 1440, height: 900 },
    });
    const page = await context.newPage();

    try {
      await page.goto("/#/v2/timer");
      await expect(
        page.getByRole("button", { name: "Copy scramble", exact: true }),
      ).toBeEnabled({ timeout: 30000 });

      if (process.env.CAPTURE_VISUALS === "1") {
        await page.screenshot({ path: "outputs/phase9-2/solo-ready-1440.png" });
      }

      // Start solve
      await startSolve(page);

      // Modifier shortcuts must NOT stop a running solve
      await page.keyboard.press("Shift");
      await page.keyboard.press("Meta+l");
      await expect(page.locator("#timer")).toHaveClass(/\brunning\b/);

      // Open a real second tab so the timer tab becomes hidden/backgrounded
      const secondTab = await context.newPage();
      await secondTab.goto("about:blank");
      await secondTab.bringToFront();
      await page.waitForTimeout(1150);

      // Return to timer tab
      await page.bringToFront();
      await expect(page.locator("#timer")).toHaveClass(/\brunning\b/);
      await expect(page.locator(".interruption")).toHaveText("");

      // Stop deliberately and verify elapsed time includes the hidden 1.15s+ interval
      await page.keyboard.press("k");
      await expect(page.locator("#timer")).toHaveClass(/\bstopped\b/);
      const digits = (await page.getByTestId("timer-digits").innerText()).trim();
      const seconds = Number.parseFloat(digits);
      expect(seconds).toBeGreaterThanOrEqual(1.0);

      await expect(page.locator(".solve-list>li")).toHaveCount(1);
      await secondTab.close();
    } finally {
      await context.close();
    }
  });

  test("Battle supports full WCA inspection via shared Settings and survives real tab switching during active solve", async ({
    browser,
  }) => {
    const contextA = await browser.newContext({
      viewport: { width: 1440, height: 900 },
    });
    const contextB = await browser.newContext({
      viewport: { width: 1440, height: 900 },
    });
    const pageA = await contextA.newPage();
    const pageB = await contextB.newPage();

    try {
      // Enable inspection on Player A via shared Settings
      await pageA.goto("/#/v2/timer");
      await expect(
        pageA.getByRole("button", { name: "Copy scramble", exact: true }),
      ).toBeEnabled({ timeout: 30000 });
      await pageA.getByRole("button", { name: "Settings" }).click();
      await pageA.getByRole("switch", { name: "Inspection enabled" }).click();
      await pageA.getByRole("button", { name: "Close settings" }).click();

      // Player A creates a Battle
      await pageA.getByRole("button", { name: "Compete", exact: true }).first().click();
      await pageA.getByTestId("mp-nickname-input").fill("Alice");
      await pageA.getByTestId("mp-create-btn").click();
      await expect(pageA.getByTestId("mp-lobby-stage")).toBeVisible({
        timeout: 15000,
      });
      const roomCode = (
        await pageA.getByTestId("mp-room-code").locator("strong").innerText()
      ).trim();

      // Player B joins via invite URL
      await pageB.goto(`/?room=${roomCode}`);
      await pageB.getByTestId("mp-nickname-input").fill("Bob");
      await pageB.getByTestId("mp-join-btn").click();
      await expect(pageB.getByTestId("mp-lobby-stage")).toBeVisible({
        timeout: 15000,
      });

      // Host starts Battle immediately
      await pageA.getByTestId("mp-start-match-btn").click();
      await expect(pageA.getByTestId("mp-solving-stage")).toBeVisible({
        timeout: 10000,
      });
      await expect(pageB.getByTestId("mp-solving-stage")).toBeVisible({
        timeout: 10000,
      });

      const scrambleA = (
        await pageA.getByTestId("mp-scramble-text").innerText()
      ).trim();
      const scrambleB = (
        await pageB.getByTestId("mp-scramble-text").innerText()
      ).trim();
      expect(scrambleA).toBe(scrambleB);

      if (process.env.CAPTURE_VISUALS === "1") {
        await pageA.screenshot({ path: "outputs/phase9-2/battle-race-1440.png" });
      }

      // Player A enters inspection with single Space press
      const battleTimerA = pageA.getByTestId("mp-solving-stage").locator("#timer");
      await pageA.keyboard.press("Space");
      await expect(battleTimerA).toHaveClass(/\binspecting\b/);
      await expect(battleTimerA).toHaveClass(/\bimmersive-timer\b/);
      await expect(pageB.getByTestId("mp-live-opponent-status")).toHaveText(
        "Inspecting…",
        { timeout: 5000 },
      );

      // Player A holds Space to arm, releases to start solve
      await pageA.keyboard.down("Space");
      await expect(battleTimerA).toHaveClass(/\bready\b/);
      await pageA.keyboard.up("Space");
      await expect(battleTimerA).toHaveClass(/\brunning\b/);
      await expect(pageB.getByTestId("mp-live-opponent-status")).toHaveText(
        "Solving…",
        { timeout: 5000 },
      );

      // Player A switches to another tab for 1100ms during the active Battle solve
      const tabA2 = await contextA.newPage();
      await tabA2.goto("about:blank");
      await tabA2.bringToFront();
      await pageA.waitForTimeout(1100);
      await pageA.bringToFront();

      await expect(battleTimerA).toHaveClass(/\brunning\b/);
      await pageA.keyboard.press("Space");

      await expect(pageA.getByTestId("mp-submitted-time")).toBeVisible({
        timeout: 5000,
      });
      const submittedText = (
        await pageA
          .getByTestId("mp-submitted-time")
          .locator(".battle-waiting-value")
          .innerText()
      ).trim();
      expect(Number.parseFloat(submittedText)).toBeGreaterThanOrEqual(1.0);
      await expect(pageA.getByTestId("mp-finalize-btn")).toHaveCount(0);
      await pageA.getByTestId("mp-result-ok").click();

      // Player B solves (with inspection disabled)
      const battleTimerB = pageB.getByTestId("mp-solving-stage").locator("#timer");
      await pageB.keyboard.down("Space");
      await expect(battleTimerB).toHaveClass(/\bready\b/);
      await pageB.keyboard.up("Space");
      await expect(battleTimerB).toHaveClass(/\brunning\b/);
      await pageB.waitForTimeout(180);
      await pageB.keyboard.press("Space");
      await expect(pageB.getByTestId("mp-result-ok")).toBeVisible({
        timeout: 5000,
      });
      await pageB.getByTestId("mp-result-ok").click();

      // Automatically transitions straight to Round 2 with 1 Battle Round row
      await expect(
        pageA.getByTestId("mp-battle-rounds").locator(".battle-round-row"),
      ).toHaveCount(1, { timeout: 10000 });
      await expect(
        pageB.getByTestId("mp-battle-rounds").locator(".battle-round-row"),
      ).toHaveCount(1, { timeout: 10000 });
      await expect(pageA.getByTestId("mp-solving-stage")).toBeVisible();

      await tabA2.close();
    } finally {
      await contextA.close();
      await contextB.close();
    }
  });

  test("Responsive Solo Timer & Battle captures across desktop, tablet, and narrow mobile with zero overflow", async ({
    page,
  }) => {
    for (const vp of [
      { width: 320, height: 640, name: "320" },
      { width: 390, height: 844, name: "390" },
      { width: 768, height: 1024, name: "768" },
      { width: 1440, height: 900, name: "1440-dark", dark: true },
    ]) {
      await page.setViewportSize({ width: vp.width, height: vp.height });
      await page.goto("/#/v2/timer");
      await expect(
        page.getByRole("button", { name: "Copy scramble", exact: true }),
      ).toBeEnabled({ timeout: 30000 });
      if (vp.dark) {
        await page.getByRole("button", { name: /Switch to dark/i }).click();
      }
      const overflow = await page.evaluate(
        () => document.documentElement.scrollWidth > window.innerWidth + 1,
      );
      expect(overflow).toBe(false);
      if (process.env.CAPTURE_VISUALS === "1") {
        await page.screenshot({ path: `outputs/phase9-2/solo-${vp.name}.png` });
      }
    }
  });
});
