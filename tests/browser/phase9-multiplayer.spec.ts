import { test, expect, type Page } from "@playwright/test";
import { mkdirSync } from "node:fs";
import { startLocalMultiplayerServer } from "../../worker/src/localDevServer";

let serverHandle: Awaited<ReturnType<typeof startLocalMultiplayerServer>> | null =
  null;

async function ensureBattleServer() {
  try {
    const health = await fetch("http://127.0.0.1:6003/api/health");
    if (health.ok) return;
  } catch {
    // not running yet
  }
  serverHandle = await startLocalMultiplayerServer(6003);
}

test.beforeAll(async () => {
  mkdirSync("outputs/phase9", { recursive: true });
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
  await page.waitForTimeout(360);
  await page.keyboard.up("Space");
}

async function completeSolveWithKey(
  page: Page,
  stopKey: string,
  solveDurationMs = 160,
) {
  await startSolve(page);
  await page.waitForTimeout(solveDurationMs);
  await page.keyboard.press(stopKey);
}

test.describe("A Perm - Phase 9.1 Battle, History, Scramble & Settings Polish", () => {
  test("Solo Timer: any-key-to-stop, clean scramble UI, and Settings modal open/close", async ({
    page,
  }) => {
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto("/");
    await expect(
      page.getByRole("button", { name: "Copy scramble", exact: true }),
    ).toBeEnabled({ timeout: 30000 });

    // Provenance pill & import button must be absent
    await expect(page.locator(".scramble-provenance-pill")).toHaveCount(0);
    await expect(
      page.getByRole("button", { name: "Import official scrambles" }),
    ).toHaveCount(0);

    // Open Settings and verify smooth open/close
    await page.getByRole("button", { name: "Settings" }).click();
    await expect(page.locator(".settings-dialog")).toBeVisible();
    await page.screenshot({ path: "outputs/phase9/desktop-settings-blur.png" });
    await page.getByRole("button", { name: "Close settings" }).click();
    await expect(page.locator(".settings-dialog")).not.toBeVisible({ timeout: 3000 });

    // Start solve with Space
    await startSolve(page);
    await expect(page.locator("#timer")).toHaveClass(/\brunning\b/);

    // Pressing Shift (modifier-only) must NOT stop the running solve
    await page.keyboard.press("Shift");
    await page.waitForTimeout(80);
    await expect(page.locator("#timer")).toHaveClass(/\brunning\b/);

    // Pressing any normal key ('k') stops immediately
    await page.keyboard.press("k");
    await expect(page.locator("#timer")).toHaveClass(/\bstopped\b/);
    await expect(page.locator(".solve-card")).toHaveCount(1);
  });

  test("Two-client independent Battle race, live statuses, persistent Battle History, rematch & disconnect", async ({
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
      // Player A opens Battle and creates a room
      await pageA.goto("/");
      await pageA.getByRole("button", { name: "Battle" }).click();
      await pageA.getByTestId("mp-nickname-input").fill("Alice");
      await pageA.getByTestId("mp-create-btn").click();

      await expect(pageA.getByTestId("mp-lobby-stage")).toBeVisible({
        timeout: 15000,
      });
      const roomCode = (
        await pageA.getByTestId("mp-room-code").locator("strong").innerText()
      ).trim();
      expect(roomCode).toMatch(/^[A-Z0-9]{6}$/);

      await pageA.screenshot({
        path: "outputs/phase9/desktop-lobby-light.png",
      });

      // Player B opens invite URL directly
      await pageB.goto(`/?room=${roomCode}`);
      await expect(pageB.getByTestId("mp-join-code-input")).toHaveValue(
        roomCode,
      );
      await pageB.getByTestId("mp-nickname-input").fill("Bob");
      await pageB.getByTestId("mp-join-btn").click();

      await expect(pageB.getByTestId("mp-lobby-stage")).toBeVisible({
        timeout: 15000,
      });

      // Non-host Bob cannot change event or start battle
      await expect(pageB.getByTestId("mp-lobby-event")).toBeDisabled();
      await expect(pageB.getByTestId("mp-start-match-btn")).toHaveCount(0);

      // Host Alice switches puzzle to 2x2x2 and Bob sees it update live
      await pageA.getByTestId("mp-lobby-event").selectOption("222");
      await expect(pageB.getByTestId("mp-lobby-event")).toHaveValue("222");

      // Host clicks Start Battle -> goes DIRECTLY to solving with NO ready barrier / countdown
      await pageA.getByTestId("mp-start-match-btn").click();

      for (let round = 1; round <= 3; round += 1) {
        await expect(pageA.getByTestId("mp-solving-stage")).toBeVisible({
          timeout: 15000,
        });
        await expect(pageB.getByTestId("mp-solving-stage")).toBeVisible({
          timeout: 15000,
        });

        // Both receive identical scramble
        const scrambleA = (
          await pageA.getByTestId("mp-scramble-text").innerText()
        ).trim();
        const scrambleB = (
          await pageB.getByTestId("mp-scramble-text").innerText()
        ).trim();
        expect(scrambleA.length).toBeGreaterThan(5);
        expect(scrambleA).toBe(scrambleB);

        // Initially both see Opponent: Scrambling…
        await expect(pageA.getByTestId("mp-live-opponent-status")).toHaveText(
          "Scrambling…",
        );
        await expect(pageB.getByTestId("mp-live-opponent-status")).toHaveText(
          "Scrambling…",
        );

        // No false disconnect warning while connected
        await expect(pageA.getByTestId("battle-disconnect-banner")).toHaveCount(0);

        // Round 1: verify Alice can start solving independently while Bob is still scrambling
        await startSolve(pageA);
        await expect(pageB.getByTestId("mp-live-opponent-status")).toHaveText(
          "Solving…",
          { timeout: 5000 },
        );
        // Bob still sees the scramble and is still in Scrambling…
        await expect(pageB.getByTestId("mp-scramble-text")).toHaveText(scrambleB);
        await expect(pageA.getByTestId("mp-live-opponent-status")).toHaveText(
          "Scrambling…",
        );

        await pageA.waitForTimeout(100);
        await pageA.keyboard.press("j");
        await expect(pageA.getByTestId("mp-submitted-time")).toBeVisible();

        if (round === 1) {
          await pageA.getByRole("button", { name: /Switch to dark theme/i }).click();
          await pageA.screenshot({
            path: "outputs/phase9/desktop-race-dark.png",
          });
        }

        // Bob sees "Finished" for Alice, NOT her numeric time
        await expect(pageB.getByTestId("mp-live-opponent-status")).toHaveText(
          "Finished",
        );

        // Bob starts and finishes slower (~320ms)
        await completeSolveWithKey(pageB, "Enter", 320);

        if (round < 3) {
          await expect(
            pageA.getByTestId("mp-round-complete-stage"),
          ).toBeVisible({ timeout: 15000 });
          await expect(
            pageB.getByTestId("mp-round-complete-stage"),
          ).toBeVisible({ timeout: 15000 });
          await expect(pageA.getByTestId("mp-your-wins")).toHaveText(
            String(round),
          );
          await pageA.getByTestId("mp-next-round-btn").click();
        }
      }

      // Battle Complete (3 - 0)
      await expect(pageA.getByTestId("mp-match-complete-stage")).toBeVisible({
        timeout: 15000,
      });
      await expect(pageB.getByTestId("mp-match-complete-stage")).toBeVisible({
        timeout: 15000,
      });
      await expect(pageA.getByTestId("mp-your-wins")).toHaveText("3");
      await expect(pageB.getByTestId("mp-opponent-wins")).toHaveText("3");

      // Rematch requires both approvals and jumps straight to active round 1
      await pageA.getByTestId("mp-rematch-btn").click();
      await expect(pageB.getByTestId("mp-rematch-status")).toContainText(
        "Alice wants to play again",
      );
      await pageB.getByTestId("mp-rematch-btn").click();

      await expect(pageA.getByTestId("mp-solving-stage")).toBeVisible({
        timeout: 15000,
      });
      await expect(pageA.getByTestId("mp-your-wins")).toHaveText("0");
      await expect(pageA.getByTestId("mp-opponent-wins")).toHaveText("0");

      // Genuine disconnect test: closing Bob's page triggers disconnect notice on Alice
      await pageB.close();
      await expect(pageA.getByTestId("battle-disconnect-banner")).toBeVisible({
        timeout: 10000,
      });

      // Leave room and check persistent Battle History for Alice
      await pageA.getByTestId("mp-leave-btn").click();
      await pageA.getByTestId("battle-tab-history").click();
      await expect(pageA.getByTestId("battle-stat-total")).toHaveText("1");
      await expect(pageA.getByTestId("battle-stat-wins")).toHaveText("1");
      await expect(pageA.getByTestId("battle-history-item")).toHaveCount(1);

      await pageA.screenshot({
        path: "outputs/phase9/desktop-battle-history.png",
      });

      // Click into detailed battle record and verify 3 rounds
      await pageA.getByTestId("battle-history-item").click();
      await expect(pageA.getByTestId("battle-history-detail")).toBeVisible();
      await expect(pageA.locator(".battle-detail-round-row")).toHaveCount(3);

      // Reload page and confirm Battle History persists without duplication
      await pageA.reload();
      await pageA.getByRole("button", { name: "Battle" }).click();
      await pageA.getByTestId("battle-tab-history").click();
      await expect(pageA.getByTestId("battle-stat-total")).toHaveText("1");
      await expect(pageA.getByTestId("battle-history-item")).toHaveCount(1);
    } finally {
      await contextA.close();
      await contextB.close();
    }
  });

  test("Error handling & Mobile responsive layout (390px and 320px)", async ({
    browser,
  }) => {
    const mobileContext = await browser.newContext({
      viewport: { width: 320, height: 640 },
      hasTouch: true,
      isMobile: true,
    });
    const page = await mobileContext.newPage();
    try {
      await page.goto("/");
      await page.getByRole("button", { name: "Battle" }).click();

      // Wrong room code
      await page.getByTestId("mp-nickname-input").fill("MobileUser");
      await page.getByTestId("mp-join-code-input").fill("ZZZZZZ");
      await page.getByTestId("mp-join-btn").click();
      await expect(page.getByRole("alert")).toContainText("Room not found");

      await page.screenshot({
        path: "outputs/phase9/mobile-320-entry.png",
      });

      const overflow320 = await page.evaluate(
        () => document.documentElement.scrollWidth > window.innerWidth,
      );
      expect(overflow320).toBe(false);

      // Resize to 390px and create room
      await page.setViewportSize({ width: 390, height: 844 });
      await page.getByTestId("mp-create-btn").click();
      await expect(page.getByTestId("mp-lobby-stage")).toBeVisible({
        timeout: 15000,
      });

      await page.screenshot({
        path: "outputs/phase9/mobile-390-match.png",
      });

      const overflow390 = await page.evaluate(
        () => document.documentElement.scrollWidth > window.innerWidth,
      );
      expect(overflow390).toBe(false);
    } finally {
      await mobileContext.close();
    }
  });
});
