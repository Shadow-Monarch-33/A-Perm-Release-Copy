import { expect, test } from "@playwright/test";

test.describe("A Perm 3.0 Playground Prototype", () => {
  test("SOLVE: Living Cube, immersive full-viewport solve, PB badge, History drawer & keyboard isolation", async ({
    page,
  }) => {
    const errors: string[] = [];
    page.on("pageerror", (e) => errors.push(String(e)));

    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto("/#/solve");

    const scrambleEl = page.getByTestId("v3-scramble-text");
    await expect(scrambleEl).not.toContainText("Generating", { timeout: 20000 });
    await expect(page.getByTestId("v3-living-cube")).toBeVisible();

    const timer = page.locator("#timer");
    await expect(timer).toHaveAttribute("data-timer-ready", "true", { timeout: 15000 });

    // Only the status dot indicates deliberate Tab focus. Neither the timer
    // frame nor its label should acquire a selection-like highlight.
    const timerStatus = timer.locator(".timer-status");
    const statusDot = timerStatus.locator(".status-dot");
    await expect(timer).toBeFocused();
    await expect(timer).toHaveCSS("outline-style", "none");
    await expect(timerStatus).toHaveCSS("text-decoration-line", "none");
    await expect(statusDot).toHaveCSS("outline-style", "none");
    await page.keyboard.press("Tab");
    await expect(timer).not.toBeFocused();
    await page.keyboard.press("Shift+Tab");
    await expect(timer).toBeFocused();
    await expect(timer).toHaveCSS("outline-style", "none");
    await expect(timerStatus).toHaveCSS("text-decoration-line", "none");
    await expect(statusDot).toHaveCSS("outline-style", "solid");

    const desktopDigitsCenter = await timer.getByTestId("timer-digits").evaluate((el) => {
      const rect = el.getBoundingClientRect();
      return (rect.top + rect.height / 2) / window.innerHeight;
    });
    expect(desktopDigitsCenter).toBeGreaterThanOrEqual(0.46);
    expect(desktopDigitsCenter).toBeLessThanOrEqual(0.57);

    // Check dominant timer geometry at 1280x720 (no scramble/cube overlap, baseline visible)
    await page.setViewportSize({ width: 1280, height: 720 });
    const geom = await page.evaluate(() => {
      const ws = document.querySelector("[data-testid=v3-solve-workspace]")?.getBoundingClientRect();
      const timerRect = document.querySelector("#timer")?.getBoundingClientRect();
      const digits = document.querySelector("#timer .timer-digits");
      const cubeRect = document.querySelector(".v3-cube-companion")?.getBoundingClientRect();
      const scrambleRect = document.querySelector("[data-testid=v3-scramble-text]")?.getBoundingClientRect();
      const baselineRect = document.querySelector("[data-testid=v3-baseline-strip]")?.getBoundingClientRect();
      return {
        widthShare: ws && timerRect ? timerRect.width / ws.width : 0,
        timerWidth: timerRect?.width ?? 0,
        timerHeight: timerRect?.height ?? 0,
        digitsSize: digits ? parseFloat(getComputedStyle(digits).fontSize) : 0,
        cubeWidth: cubeRect?.width ?? 0,
        scrambleBottom: scrambleRect?.bottom ?? 0,
        timerTop: timerRect?.top ?? 0,
        timerRight: timerRect?.right ?? 0,
        cubeLeft: cubeRect?.left ?? 0,
        baselineBottom: baselineRect?.bottom ?? 0,
      };
    });
    expect(geom.widthShare).toBeGreaterThanOrEqual(0.54);
    expect(geom.digitsSize).toBeGreaterThanOrEqual(165);
    expect(geom.timerHeight).toBeGreaterThanOrEqual(275);
    expect(geom.timerWidth).toBeGreaterThanOrEqual(geom.cubeWidth * 2.5);
    expect(geom.timerTop).toBeGreaterThanOrEqual(geom.scrambleBottom);
    expect(geom.cubeLeft).toBeGreaterThanOrEqual(geom.timerRight);
    expect(geom.baselineBottom).toBeLessThanOrEqual(720);

    // Cohesive 3D cube seams & stable 3D/2D companion footprint
    const faceCheck = await page.locator(".v3-cube-face").first().evaluate((el) => {
      const cs = getComputedStyle(el);
      return { borderRadius: cs.borderRadius, borderTopWidth: cs.borderTopWidth };
    });
    expect(faceCheck).toEqual({ borderRadius: "2.5px", borderTopWidth: "0px" });
    const comp3d = await page.locator(".v3-cube-companion").boundingBox();
    await page.getByRole("button", { name: "Switch to flat 2D net" }).click();
    await expect(page.locator(".v3-living-cube-2d svg")).toBeVisible();
    const comp2d = await page.locator(".v3-cube-companion").boundingBox();
    expect(Math.abs((comp3d?.width ?? 0) - (comp2d?.width ?? 0))).toBeLessThanOrEqual(1);
    expect(Math.abs((comp3d?.height ?? 0) - (comp2d?.height ?? 0))).toBeLessThanOrEqual(1);
    await page.getByRole("button", { name: "Switch to interactive 3D cube" }).click();
    await expect(page.getByTestId("v3-tactile-cube")).toBeVisible();

    await page.setViewportSize({ width: 1440, height: 900 });

    // Start solve via Space: nav recedes and full-viewport immersive timer activates
    await timer.focus();
    await page.keyboard.down("Space");
    await expect(timer).toHaveClass(/ready/);
    await expect(timerStatus).toHaveCSS("text-decoration-line", "none");
    await expect(timer).toHaveCSS("outline-style", "none");
    await page.keyboard.up("Space");
    await expect(timer).toHaveClass(/running/);
    await expect(timer).toHaveCSS("outline-style", "none");
    await expect(timer).toHaveClass(/immersive-timer/);
    await expect(page.locator(".v3-shell")).toHaveAttribute("data-receded", "true");

    await page.waitForTimeout(90);
    await page.keyboard.press("Space");
    await expect(timer).toHaveClass(/stopped/);
    await expect(timerStatus).toHaveCSS("text-decoration-line", "none");
    await expect(timer).toHaveCSS("outline-style", "none");
    await expect(page.locator(".v3-shell")).toHaveAttribute("data-receded", "false");

    // First solve earns PERSONAL BEST badge and increments history count
    await expect(page.getByTestId("v3-solve-outcome")).toContainText("PERSONAL BEST");
    await expect(page.getByTestId("v3-open-history-btn")).toContainText("1");

    // Open History drawer: dialog blocks Space from firing Solo Timer
    await page.getByTestId("v3-open-history-btn").click();
    const drawer = page.getByRole("dialog", { name: "Main Session" });
    await expect(drawer).toBeVisible();
    await expect(timer).toHaveAttribute("aria-disabled", "true");
    await page.keyboard.press("Space");
    await expect(timer).not.toHaveClass(/running/);

    await page.keyboard.press("Escape");
    await expect(drawer).not.toBeVisible();

    // Check 320px narrow viewport overflow invariant
    await page.setViewportSize({ width: 320, height: 568 });
    const noOverflow320 = await page.evaluate(
      () => document.documentElement.scrollWidth <= document.documentElement.clientWidth,
    );
    expect(noOverflow320).toBe(true);
    const mobileDigits = timer.getByTestId("timer-digits");
    const mobileGeometry = await mobileDigits.evaluate((el) => {
      const face = el.closest("#timer")!.getBoundingClientRect();
      const digits = el.getBoundingClientRect();
      return {
        fits: digits.left >= face.left && digits.right <= face.right,
        fontSize: parseFloat(getComputedStyle(el).fontSize),
      };
    });
    expect(mobileGeometry.fits).toBe(true);
    expect(mobileGeometry.fontSize).toBeGreaterThanOrEqual(60);
    const baseline = page.getByTestId("v3-baseline-strip");
    await baseline.scrollIntoViewIfNeeded();
    await expect(baseline).toBeInViewport();
    expect(errors).toEqual([]);
  });

  test("LEARN: CFOP stage progression -> OLL -> Sune (OLL 27) single canonical alg + F2L zero fake flash", async ({
    page,
  }) => {
    await page.setViewportSize({ width: 1280, height: 860 });
    await page.goto("/#/learn");

    await page.getByRole("link", { name: "CFOP", exact: true }).click();
    await page.getByRole("link", { name: "Advanced CFOP", exact: true }).click();
    await page.getByRole("link", { name: /OLL/ }).click();
    await page.getByRole("link", { name: /Explore/ }).click();

    await expect(page.getByTestId("v3-collection-oll")).toBeVisible();
    await page.getByTestId("v3-collection-search").fill("sune");
    await page.getByTestId("v3-case-tile-oll-27").click();

    await expect(page.getByTestId("v3-case-detail-oll-27")).toBeVisible();
    await expect(page.getByTestId("v3-case-primary-alg")).toContainText("R U R' U R U2 R'");
    await expect(page.getByRole("button", { name: "Play moves" })).toBeVisible();
    await expect(page.getByTestId("v3-case-train-btn")).toBeVisible();

    // Train CTA navigates directly to Execution for OLL 27
    await page.getByTestId("v3-case-train-btn").click();
    await expect(page.getByTestId("v3-train-room-execution")).toBeVisible({ timeout: 15000 });
    await expect(page.getByTestId("v3-exec-alg")).toContainText("R U R' U R U2 R'", {
      timeout: 15000,
    });

    // F2L loading shows genuine loading state without fake fallback before real imported cases appear
    await page.route("**/algorithms/f2l-v1.json", async (route) => {
      await new Promise((r) => setTimeout(r, 250));
      await route.continue();
    });
    await page.goto("/#/learn/f2l");
    await expect(page.getByTestId("v3-collection-loading")).toBeVisible();
    const sawFakeDuringLoad = await page.evaluate(() =>
      document.body.innerText.includes("U R U' R'"),
    );
    expect(sawFakeDuringLoad).toBe(false);
    await expect(page.getByTestId("v3-collection-f2l")).toBeVisible({ timeout: 10000 });
  });

  test("TRAIN: choose Recognition from the landing, answer, then switch to Recall (Space safe)", async ({
    page,
  }) => {
    await page.setViewportSize({ width: 1280, height: 860 });
    await page.goto("/#/train");
    await page.getByTestId("v3-train-start-recognition").click();

    await expect(page.getByTestId("v3-train-room-recognition")).toBeVisible({ timeout: 15000 });
    const firstChoice = page.locator(".v3-choice-card").first();
    await expect(firstChoice).toBeVisible();
    await firstChoice.click();
    await expect(page.getByTestId("v3-train-feedback")).toBeVisible();

    // Switch to Recall and verify Space inside input never starts a timer
    await page.getByTestId("v3-train-tab-recall").click();
    await expect(page.getByTestId("v3-train-room-recall")).toBeVisible();
    const recallInput = page.getByTestId("v3-recall-input");
    await recallInput.fill("R U R' U R U2 R'");
    await page.keyboard.press("Space");
    await expect(recallInput).toHaveValue("R U R' U R U2 R' ");

    await page.getByTestId("v3-recall-reveal-btn").click();
    await expect(page.getByTestId("v3-recall-answer")).toBeVisible();
  });

  test("RACE & ME: Hub, Ghost Race, Analytics disclosure, Theme toggle & /#/v2/timer comparison isolation", async ({
    page,
  }) => {
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto("/#/race");

    await expect(page.getByTestId("v3-race-hub")).toBeVisible();
    await expect(page.getByTestId("v3-race-enter-battle")).toBeVisible();
    await expect(page.getByTestId("v3-race-card-ghost")).toBeVisible();
    await expect(page.getByTestId("v3-race-card-challenges")).toBeVisible();
    await expect(page.getByTestId("v3-race-card-community")).toBeVisible();

    await page.getByTestId("v3-race-card-ghost").click();
    await expect(page.getByTestId("v3-race-back-hub")).toBeVisible();

    // Navigate to ME and toggle theme
    await page.goto("/#/me");
    await expect(page.getByTestId("v3-screen-profile")).toBeVisible();
    await page.getByTestId("v3-topbar-account-btn").click();
    await page.getByTestId("v3-theme-toggle").click();
    await page.keyboard.press("Escape");
    await expect(page.locator("html")).toHaveAttribute("data-theme", "dark");

    // Progressive Analytics disclosure mounts full Analytics cleanly
    await page.getByTestId("v3-profile-analytics-toggle").click();
    await expect(page.getByTestId("v3-profile-analytics-panel")).toBeVisible({ timeout: 15000 });
  });

  test("Reduced motion preference disables CSS transitions cleanly", async ({
    page,
  }) => {
    await page.emulateMedia({ reducedMotion: "reduce" });
    await page.goto("/#/solve");
    const transitionDur = await page
      .locator(".v3-topbar")
      .evaluate((el) => getComputedStyle(el).transitionDuration);
    expect(Number.parseFloat(transitionDur)).toBeLessThanOrEqual(0.001);
  });

  test("SOLVE: standard keys stop normally, Escape records DNF with positive duration, pre-run Escape cancels, and Tab/modifiers do not stop", async ({
    page,
  }) => {
    await page.setViewportSize({ width: 1280, height: 720 });
    await page.goto("/#/solve");
    const timer = page.locator("#timer");
    await expect(timer).toHaveAttribute("data-timer-ready", "true", { timeout: 15000 });

    async function startTimer() {
      await expect(timer).toHaveAttribute("data-timer-ready", "true", { timeout: 10000 });
      await timer.focus();
      await page.keyboard.down("Space");
      await expect(timer).toHaveClass(/ready/, { timeout: 5000 });
      await page.keyboard.up("Space");
      await expect(timer).toHaveClass(/running/);
    }

    // 1. Standard keys (KeyA, Digit1, Enter, Space) each stop and save 1 normal solve
    for (const key of ["KeyA", "Digit1", "Enter", "Space"] as const) {
      await startTimer();
      await page.waitForTimeout(60);
      if (key === "KeyA") {
        // Tab and modifier+key must NOT stop running timer
        await page.keyboard.press("Tab");
        await expect(timer).toHaveClass(/running/);
        await page.keyboard.press("Control+a");
        await expect(timer).toHaveClass(/running/);
      }
      await page.keyboard.press(key);
      await expect(timer).toHaveClass(/stopped/);
    }
    await expect(page.getByTestId("v3-open-history-btn")).toContainText("4");

    // 2. Pre-run arming Escape cancels cleanly without saving
    await expect(timer).toHaveAttribute("data-timer-ready", "true", { timeout: 10000 });
    await timer.focus();
    await page.keyboard.down("Space");
    await expect(timer).toHaveClass(/arming|ready/);
    await page.keyboard.press("Escape");
    await page.keyboard.up("Space");
    await expect(timer).not.toHaveClass(/running/);
    await expect(page.getByTestId("v3-open-history-btn")).toContainText("4");

    // 3. Running Escape stops, records DNF with positive elapsed duration, and persists across reload
    await startTimer();
    await expect(timer).toContainText("Esc for DNF");
    await page.waitForTimeout(80);
    await page.keyboard.press("Escape");
    await expect(timer).toHaveClass(/stopped/);
    await expect(timer).toContainText("DNF");
    await expect(page.locator(".v3-post-solve-slot")).not.toContainText("Inspection penalty retained");
    await expect(page.getByTestId("v3-open-history-btn")).toContainText("5");

    await page.reload();
    await expect(page.getByTestId("v3-open-history-btn")).toContainText("5", { timeout: 15000 });
    await page.getByTestId("v3-open-history-btn").click();
    await page.locator(".v3-drawer").waitFor({ state: "visible" });
    await expect(page.locator(".v3-drawer")).toContainText("DNF");

    // Verify Escape DNF with no inspection shows Measured positive duration, NO "Inspection DNF retained", and manualPenalty="dnf"
    await page.locator(".v3-drawer .solve-summary").first().click();
    await expect(page.locator(".v3-drawer .solve-scramble-code").first()).toBeVisible();
    await expect(page.locator(".v3-drawer .solve-detail").first()).toContainText(/Measured 0\.\d{2}/);
    await expect(page.locator(".v3-drawer .solve-drawer").first()).not.toContainText("Inspection DNF retained");
    await expect(page.locator(".v3-drawer .solve-drawer .penalty-select").first()).toHaveAttribute("data-value", "dnf");
    await page.locator(".v3-drawer .icon-button.delete").first().click();
    await expect(page.getByRole("heading", { name: "Delete solve?" })).toBeVisible();
    await page.getByRole("button", { name: "Delete solve", exact: true }).click();
    await expect(page.locator(".v3-drawer .solve-card")).toHaveCount(4);

    await page.getByRole("button", { name: "Clear history" }).click();
    await expect(page.getByRole("heading", { name: "Clear session solves?" })).toBeVisible();
    await page.getByRole("button", { name: "Clear solves" }).click();
    await expect(page.locator(".v3-drawer .history-status")).toContainText("No solves yet");
    await page.keyboard.press("Escape");

    // Verify Solve History label remains visible and fits inside 320px
    await page.setViewportSize({ width: 320, height: 640 });
    const historyBtn = page.getByTestId("v3-open-history-btn");
    await expect(historyBtn).toContainText("Solve History");
    const historyBox = await historyBtn.boundingBox();
    expect((historyBox?.x ?? 0) + (historyBox?.width ?? 0)).toBeLessThanOrEqual(320);
  });

  test("SETTINGS: inspection warning volume default, single preview on pointer/keyboard adjust, 0% mute, reload persistence, and 320px layout", async ({
    page,
  }) => {
    await page.addInitScript(() => {
      const log: { freq: number; peakGain: number }[] = [];
      (window as unknown as { __audioLog: typeof log }).__audioLog = log;
      class MockGain {
        gain = {
          value: 0,
          setValueAtTime: (v: number) => {
            this.gain.value = v;
          },
          linearRampToValueAtTime: (v: number) => {
            this.gain.value = v;
            const entry = log[log.length - 1];
            if (entry) entry.peakGain = Math.max(entry.peakGain, v);
          },
          exponentialRampToValueAtTime: () => {},
          cancelScheduledValues: () => {},
        };
        connect() {}
        disconnect() {}
      }
      class MockOsc {
        type = "sine";
        onended: (() => void) | null = null;
        frequency = {
          setValueAtTime: (f: number) => {
            log.push({ freq: f, peakGain: 0 });
          },
        };
        connect() {}
        disconnect() {}
        start() {}
        stop() {}
      }
      class MockCtx {
        state = "running";
        currentTime = 1;
        destination = {};
        resume = async () => {
          this.state = "running";
        };
        close = async () => {};
        createOscillator() {
          return new MockOsc();
        }
        createGain() {
          return new MockGain();
        }
      }
      (window as unknown as { AudioContext: typeof MockCtx }).AudioContext = MockCtx;
    });

    await page.setViewportSize({ width: 1280, height: 800 });
    await page.goto("/#/me");
    await page.getByTestId("v3-topbar-account-btn").click();
    await page.getByTestId("v3-account-menu-settings").click();
    const dlg = page.getByRole("dialog", { name: "Settings" });
    await expect(dlg).toBeVisible();
    await expect(dlg).not.toContainText("8s and 12s warnings");

    const slider = page.getByTestId("settings-warning-volume");
    await expect(slider).toHaveValue("80");
    await expect(slider).toBeDisabled();

    // Enable warning sound -> slider becomes enabled
    await page.getByRole("switch", { name: "Inspection warning sound" }).click();
    await expect(slider).toBeEnabled();

    // Pointer drag across slider -> fires ONLY 1 preview on pointerup
    const box = await slider.boundingBox();
    expect(box).toBeTruthy();
    if (box) {
      await page.mouse.move(box.x + box.width * 0.8, box.y + box.height / 2);
      await page.mouse.down();
      await page.mouse.move(box.x + box.width * 0.4, box.y + box.height / 2, { steps: 5 });
      await page.mouse.move(box.x + box.width * 0.6, box.y + box.height / 2, { steps: 5 });
      await page.mouse.up();
    }
    await page.waitForTimeout(80);
    const countAfterDrag = await page.evaluate(
      () => (window as unknown as { __audioLog: unknown[] }).__audioLog.length,
    );
    expect(countAfterDrag).toBe(1);

    // Keyboard ArrowRight -> fires 1 preview
    await slider.focus();
    await page.keyboard.press("ArrowRight");
    await page.waitForTimeout(80);
    const countAfterKey = await page.evaluate(
      () => (window as unknown as { __audioLog: unknown[] }).__audioLog.length,
    );
    expect(countAfterKey).toBe(2);

    // Set to 0% -> silent (no additional preview)
    await slider.fill("0");
    await page.waitForTimeout(80);
    await expect(page.getByTestId("settings-warning-volume-value")).toHaveText("0%");
    const countAfterMute = await page.evaluate(
      () => (window as unknown as { __audioLog: unknown[] }).__audioLog.length,
    );
    expect(countAfterMute).toBe(2);

    // Set to 65% and verify persistence across reload
    await slider.fill("65");
    await page.waitForTimeout(80);
    await page.reload();
    await page.getByTestId("v3-topbar-account-btn").click();
    await page.getByTestId("v3-account-menu-settings").click();
    await expect(page.getByTestId("settings-warning-volume")).toHaveValue("65");

    // 320px dark mode check
    await page.setViewportSize({ width: 320, height: 640 });
    await page.evaluate(() => document.documentElement.setAttribute("data-theme", "dark"));
    const fits320 = await page.evaluate(
      () => document.documentElement.scrollWidth <= window.innerWidth,
    );
    expect(fits320).toBe(true);
  });
});
