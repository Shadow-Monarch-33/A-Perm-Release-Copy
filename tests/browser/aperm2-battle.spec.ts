import { chooseOption } from "./chooseOption";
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
    mkdirSync("outputs/phase9", { recursive: true });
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
    await page.goto("/#/v2/timer");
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
    if (process.env.CAPTURE_VISUALS === "1") {
      await page.screenshot({ path: "outputs/phase9/desktop-settings-blur.png" });
    }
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
    await expect(page.locator(".solve-list > li")).toHaveCount(1);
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
      await pageA.goto("/#/v2/timer");
      await pageA.getByRole("button", { name: "Compete", exact: true }).first().click();
      await pageA.getByTestId("mp-nickname-input").fill("Alice");
      await pageA.getByTestId("mp-create-btn").click();

      await expect(pageA.getByTestId("mp-lobby-stage")).toBeVisible({
        timeout: 15000,
      });
      const roomCode = (
        await pageA.getByTestId("mp-room-code").locator("strong").innerText()
      ).trim();
      expect(roomCode).toMatch(/^[A-Z0-9]{6}$/);

      if (process.env.CAPTURE_VISUALS === "1") {
        await pageA.screenshot({
          path: "outputs/phase9/desktop-lobby-light.png",
        });
      }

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
      await chooseOption(pageA.getByTestId("mp-lobby-event"), "222");
      await expect(pageB.getByTestId("mp-lobby-event")).toHaveAttribute("data-value", "222");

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
        expect(scrambleA.length).toBeGreaterThan(5);
        await expect(pageB.getByTestId("mp-scramble-text")).toHaveText(
          scrambleA,
          { timeout: 10000 },
        );
        const scrambleB = scrambleA;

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
        await expect(pageA.getByTestId("mp-finalize-btn")).toHaveCount(0);
        await expect(pageA.getByTestId("mp-result-ok")).toBeVisible();
        await expect(pageA.getByTestId("mp-result-plus2")).toBeVisible();
        await expect(pageA.getByTestId("mp-result-dnf")).toBeVisible();
        await expect(
          pageA.getByText(/Select OK, \+2, or DNF to finalize immediately/i),
        ).toHaveCount(0);

        if (round === 1) {
          await pageA.getByRole("button", { name: /Switch to dark theme/i }).click();
          if (process.env.CAPTURE_VISUALS === "1") {
            await pageA.screenshot({
              path: "outputs/phase9/desktop-race-dark.png",
            });
          }
        }

        // Bob still sees "Solving…" / "Scrambling…" until Alice clicks OK/+2/DNF, then "Finished"
        await pageA.getByTestId("mp-result-ok").click();
        await expect(pageB.getByTestId("mp-live-opponent-status")).toHaveText(
          "Finished",
        );

        // Bob starts and finishes slower (~320ms), match MUST NOT resolve until Bob taps OK/+2/DNF
        await completeSolveWithKey(pageB, "Enter", 320);
        await expect(pageB.getByTestId("mp-result-ok")).toBeVisible();
        await expect(pageB.getByTestId("mp-match-complete-stage")).toHaveCount(0);

        if (round === 3) {
          // Last-player match-point round: Bob taps +2 -> immediately finalizes and completes match!
          await pageB.getByTestId("mp-result-plus2").click();
        } else {
          await pageB.getByTestId("mp-result-ok").click();
          // Automatically progresses straight to next round with NO 10s countdown or Next Round button!
          await expect(pageA.getByTestId("mp-auto-advance-countdown")).toHaveCount(0);
          await expect(pageA.getByTestId("mp-next-round-btn")).toHaveCount(0);
          await expect(pageA.getByTestId("mp-round-complete-stage")).toHaveCount(0);
          await expect(pageA.getByTestId("mp-your-wins")).toHaveText(
            String(round),
            { timeout: 15000 },
          );
          await expect(
            pageA.getByTestId("mp-battle-rounds").locator(".battle-round-row"),
          ).toHaveCount(round);
          if (round === 2 && process.env.CAPTURE_VISUALS === "1") {
            await pageA.screenshot({
              path: "outputs/phase9/desktop-round-result.png",
            });
          }
        }
      }

      // Battle Complete (3 - 0)
      await expect(pageA.getByTestId("mp-match-complete-stage")).toBeVisible({
        timeout: 15000,
      });
      await expect(pageB.getByTestId("mp-match-complete-stage")).toBeVisible({
        timeout: 15000,
      });
      await expect(
        pageA.getByTestId("mp-battle-rounds").locator(".battle-round-row"),
      ).toHaveCount(3);
      await expect(pageA.getByTestId("mp-round-row-3")).toContainText(/2\.\d{2}\+/);
      await expect(pageA.getByTestId("mp-your-wins")).toHaveText("3");
      await expect(pageB.getByTestId("mp-opponent-wins")).toHaveText("3");

      // Check mobile 390x844 Battle Rounds layout has zero horizontal overflow
      await pageA.setViewportSize({ width: 390, height: 844 });
      if (process.env.CAPTURE_VISUALS === "1") {
        await pageA.screenshot({
          path: "outputs/phase9/mobile-390-match.png",
        });
      }
      const overflowMatch390 = await pageA.evaluate(
        () => document.documentElement.scrollWidth > window.innerWidth,
      );
      expect(overflowMatch390).toBe(false);
      await pageA.setViewportSize({ width: 1440, height: 900 });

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

      if (process.env.CAPTURE_VISUALS === "1") {
        await pageA.screenshot({
          path: "outputs/phase9/desktop-battle-history.png",
        });
      }

      // Click into detailed battle record and verify 3 rounds
      await pageA.getByTestId("battle-history-item").click();
      await expect(pageA.getByTestId("battle-history-detail")).toBeVisible();
      await expect(pageA.locator(".battle-detail-round-row")).toHaveCount(3);

      // Reload page and confirm Battle History persists without duplication
      await pageA.reload();
      await pageA.getByRole("button", { name: "Compete", exact: true }).first().click();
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
      await page.goto("/#/v2/timer");
      await page.getByRole("button", { name: "Compete", exact: true }).first().click();

      // Wrong room code
      await page.getByTestId("mp-nickname-input").fill("MobileUser");
      await page.getByTestId("mp-join-code-input").fill("ZZZZZZ");
      await page.getByTestId("mp-join-btn").click();
      await expect(page.getByRole("alert")).toContainText("Room not found");

      if (process.env.CAPTURE_VISUALS === "1") {
        await page.screenshot({
          path: "outputs/phase9/mobile-320-entry.png",
        });
      }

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

      if (process.env.CAPTURE_VISUALS === "1") {
        await page.screenshot({
          path: "outputs/phase9/mobile-390-match.png",
        });
      }

      const overflow390 = await page.evaluate(
        () => document.documentElement.scrollWidth > window.innerWidth,
      );
      expect(overflow390).toBe(false);
    } finally {
      await mobileContext.close();
    }
  });

  test("Escape during Battle solve never cancels or permits retry, and reload preserves pending result", async ({
    browser,
  }) => {
    const contextA = await browser.newContext({
      viewport: { width: 1280, height: 800 },
    });
    const contextB = await browser.newContext({
      viewport: { width: 1280, height: 800 },
    });
    const pageA = await contextA.newPage();
    const pageB = await contextB.newPage();

    try {
      await pageA.goto("/#/v2/timer");
      await pageA.getByRole("button", { name: "Compete", exact: true }).first().click();
      await pageA.getByTestId("mp-nickname-input").fill("Alice");
      await pageA.getByTestId("mp-create-btn").click();
      const roomCode = (
        await pageA.getByTestId("mp-room-code").locator("strong").innerText()
      ).trim();

      await pageB.goto("/#/v2/timer");
      await pageB.getByRole("button", { name: "Compete", exact: true }).first().click();
      await pageB.getByTestId("mp-join-code-input").fill(roomCode);
      await pageB.getByTestId("mp-nickname-input").fill("Bob");
      await pageB.getByTestId("mp-join-btn").click();
      await pageA.getByTestId("mp-start-match-btn").click();

      await expect(pageA.getByTestId("mp-solving-stage")).toBeVisible({
        timeout: 15000,
      });
      const r1Scramble = (
        await pageA.getByTestId("mp-scramble-text").innerText()
      ).trim();

      // Start solving, wait 250ms, press Escape -> timer MUST keep running with same scramble!
      await startSolve(pageA);
      const timerA = pageA.getByTestId("mp-solving-stage").locator("#timer");
      await expect(timerA).toHaveClass(/\brunning\b/);
      await pageA.waitForTimeout(250);
      await pageA.keyboard.press("Escape");
      await expect(timerA).toHaveClass(/\brunning\b/);
      await expect(pageA.getByTestId("mp-scramble-text")).toHaveText(r1Scramble);

      // Wait another 200ms and stop normally -> elapsed >= 0.40s, then Escape after stop still keeps result!
      await pageA.waitForTimeout(200);
      await pageA.keyboard.press("Space");
      await expect(pageA.getByTestId("mp-result-ok")).toBeVisible();
      const timeText = (
        await pageA
          .getByTestId("mp-submitted-time")
          .locator(".battle-waiting-value")
          .innerText()
      ).trim();
      expect(Number.parseFloat(timeText)).toBeGreaterThanOrEqual(0.4);
      await pageA.keyboard.press("Escape");
      await expect(pageA.getByTestId("mp-result-ok")).toBeVisible();

      // Reload pageA before tapping OK -> pending result is restored, no free retry!
      await pageA.reload();
      await pageA.getByRole("button", { name: "Compete", exact: true }).first().click();
      await expect(pageA.getByTestId("mp-result-ok")).toBeVisible({
        timeout: 15000,
      });
      await pageA.getByTestId("mp-result-ok").click();
      await expect(pageB.getByTestId("mp-live-opponent-status")).toHaveText(
        "Finished",
        { timeout: 10000 },
      );
    } finally {
      await contextA.close();
      await contextB.close();
    }
  });

  test("Battle inspection exceeding 17s triggers automatic DNF, exits immersion, and advances on opponent finish", async ({
    browser,
  }) => {
    test.setTimeout(45000);
    const contextA = await browser.newContext({
      viewport: { width: 1280, height: 800 },
    });
    const contextB = await browser.newContext({
      viewport: { width: 1280, height: 800 },
    });
    const pageA = await contextA.newPage();
    const pageB = await contextB.newPage();

    try {
      await pageA.goto("/#/v2/timer");
      await pageA.getByRole("button", { name: "Settings" }).click();
      await pageA.getByRole("switch", { name: "Inspection enabled" }).click();
      await pageA.getByRole("button", { name: "Close settings" }).click();

      await pageA.getByRole("button", { name: "Compete", exact: true }).first().click();
      await pageA.getByTestId("mp-nickname-input").fill("Alice");
      await pageA.getByTestId("mp-create-btn").click();
      const roomCode = (
        await pageA.getByTestId("mp-room-code").locator("strong").innerText()
      ).trim();

      await pageB.goto("/#/v2/timer");
      await pageB.getByRole("button", { name: "Compete", exact: true }).first().click();
      await pageB.getByTestId("mp-join-code-input").fill(roomCode);
      await pageB.getByTestId("mp-nickname-input").fill("Bob");
      await pageB.getByTestId("mp-join-btn").click();
      await pageA.getByTestId("mp-start-match-btn").click();

      await expect(pageA.getByTestId("mp-solving-stage")).toBeVisible({
        timeout: 15000,
      });
      await expect(pageB.getByTestId("mp-solving-stage")).toBeVisible({
        timeout: 15000,
      });

      // Start inspection on Alice
      await pageA.keyboard.down("Space");
      await pageA.keyboard.up("Space");
      const timerA = pageA.getByTestId("mp-solving-stage").locator("#timer");
      await expect(timerA).toHaveClass(/\binspecting\b/);

      // Wait past 17s -> inspection DNF fires automatically, exits immersion, no OK/+2 buttons
      await pageA.waitForTimeout(17200);
      await expect(pageA.getByTestId("mp-inspection-dnf-notice")).toBeVisible({
        timeout: 10000,
      });
      await expect(pageA.getByTestId("mp-submitted-time")).toContainText("DNF");
      await expect(pageA.getByTestId("mp-result-ok")).toHaveCount(0);
      // Pressing Escape after inspection DNF never permits a retry
      await pageA.keyboard.press("Escape");
      await expect(pageA.getByTestId("mp-submitted-time")).toContainText("DNF");

      // Bob finishes normally -> Round 1 records DNF vs Bob's time & automatically starts Round 2!
      await completeSolveWithKey(pageB, "Space", 180);
      await pageB.getByTestId("mp-result-ok").click();
      await expect(
        pageA.getByTestId("mp-battle-rounds").locator(".battle-round-row"),
      ).toHaveCount(1, { timeout: 10000 });
      await expect(pageA.getByTestId("mp-round-row-1")).toContainText("DNF");
      await expect(pageA.getByTestId("mp-opponent-wins")).toHaveText("1");
    } finally {
      await contextA.close();
      await contextB.close();
    }
  });

  test("Simultaneous OK/OK & +2/DNF submissions succeed without round-ID errors, and finished player cannot solve again while opponent is still solving", async ({
    browser,
  }) => {
    const contextA = await browser.newContext({
      viewport: { width: 1280, height: 800 },
    });
    const contextB = await browser.newContext({
      viewport: { width: 1280, height: 800 },
    });
    const pageA = await contextA.newPage();
    const pageB = await contextB.newPage();

    try {
      await pageA.goto("/#/v2/timer");
      await pageA.getByRole("button", { name: "Compete", exact: true }).first().click();
      await pageA.getByTestId("mp-nickname-input").fill("Alice");
      await pageA.getByTestId("mp-create-btn").click();
      const roomCode = (
        await pageA.getByTestId("mp-room-code").locator("strong").innerText()
      ).trim();

      await pageB.goto("/#/v2/timer");
      await pageB.getByRole("button", { name: "Compete", exact: true }).first().click();
      await pageB.getByTestId("mp-join-code-input").fill(roomCode);
      await pageB.getByTestId("mp-nickname-input").fill("Bob");
      await pageB.getByTestId("mp-join-btn").click();
      await pageA.getByTestId("mp-start-match-btn").click();

      await expect(pageA.getByTestId("mp-solving-stage")).toBeVisible({
        timeout: 15000,
      });
      await expect(pageB.getByTestId("mp-solving-stage")).toBeVisible({
        timeout: 15000,
      });

      // Round 1: Alice finishes and clicks OK while Bob is STILL solving.
      await completeSolveWithKey(pageA, "Space", 150);
      await pageA.getByTestId("mp-result-ok").click();
      await expect(pageA.getByTestId("mp-submitted-time")).toContainText(
        "Waiting for opponent…",
      );
      await expect(
        pageA.getByTestId("mp-solving-stage").locator("#timer"),
      ).toHaveCount(0);

      // Pressing Space or tapping on Alice MUST NOT start another solve!
      await pageA.keyboard.down("Space");
      await pageA.waitForTimeout(380);
      await pageA.keyboard.up("Space");
      await expect(
        pageA.getByTestId("mp-solving-stage").locator("#timer"),
      ).toHaveCount(0);
      await expect(pageA.getByTestId("mp-submitted-time")).toContainText(
        "Waiting for opponent…",
      );

      // Refreshing Alice while Bob is still solving MUST keep Alice locked on Round 1!
      await pageA.reload();
      await pageA.getByRole("button", { name: "Compete", exact: true }).first().click();
      await pageA.evaluate(() => (document.activeElement as HTMLElement | null)?.blur());
      await expect(pageA.getByTestId("mp-submitted-time")).toContainText(
        "Waiting for opponent…",
        { timeout: 15000 },
      );
      await expect(
        pageA.getByTestId("mp-solving-stage").locator("#timer"),
      ).toHaveCount(0);

      // Bob finishes Round 1 -> both advance automatically to Round 2 and Alice unlocks!
      await completeSolveWithKey(pageB, "Space", 240);
      await pageB.getByTestId("mp-result-ok").click();
      await expect(
        pageA.getByTestId("mp-battle-rounds").locator(".battle-round-row"),
      ).toHaveCount(1, { timeout: 15000 });
      await expect(
        pageA.getByTestId("mp-solving-stage").locator("#timer"),
      ).toBeVisible({ timeout: 10000 });

      // Round 2: Simultaneous OK/OK submission -> zero error alerts, advances to Round 3!
      await completeSolveWithKey(pageA, "Space", 140);
      await completeSolveWithKey(pageB, "Space", 220);
      await Promise.all([
        pageA.getByTestId("mp-result-ok").click(),
        pageB.getByTestId("mp-result-ok").click(),
      ]);
      await expect(
        pageA.getByTestId("mp-battle-rounds").locator(".battle-round-row"),
      ).toHaveCount(2, { timeout: 15000 });
      await expect(pageA.getByRole("alert")).toHaveCount(0);
      await expect(pageB.getByRole("alert")).toHaveCount(0);

      // Round 3: Simultaneous +2/DNF submission -> zero error alerts, match completes 3-0!
      await completeSolveWithKey(pageA, "Space", 140);
      await completeSolveWithKey(pageB, "Space", 220);
      await Promise.all([
        pageA.getByTestId("mp-result-plus2").click(),
        pageB.getByTestId("mp-result-dnf").click(),
      ]);
      await expect(pageA.getByTestId("mp-match-complete-stage")).toBeVisible({
        timeout: 15000,
      });
      await expect(pageB.getByTestId("mp-match-complete-stage")).toBeVisible({
        timeout: 15000,
      });
      await expect(pageA.getByRole("alert")).toHaveCount(0);
      await expect(pageB.getByRole("alert")).toHaveCount(0);
    } finally {
      await contextA.close();
      await contextB.close();
    }
  });
});
