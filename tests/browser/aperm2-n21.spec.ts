import { expect, test, type Page } from "@playwright/test";

async function waitTimerReady(page: Page) {
  await expect(page.locator('[data-screen="timer"] #timer')).toHaveAttribute(
    "aria-disabled",
    "false",
    { timeout: 20000 },
  );
}

async function assertFullViewportOpaqueImmersive(page: Page) {
  const timer = page.locator('[data-screen="timer"] #timer');
  await expect(timer).toHaveAttribute("data-immersive", "true");
  await expect(timer).toHaveClass(/\bimmersive-timer\b/);

  const probe = await timer.evaluate((el) => {
    const r = el.getBoundingClientRect();
    const cs = getComputedStyle(el);
    const bg = cs.backgroundColor;
    // Extract alpha from rgb(...) or rgba(...)
    const m = bg.match(/rgba?\(([^)]+)\)/);
    let alpha = 0;
    if (m) {
      const parts = m[1].split(",").map((p) => p.trim());
      alpha = parts.length === 4 ? Number(parts[3]) : 1;
    }
    const vh = window.innerHeight;
    const vw = window.innerWidth;
    // Point probes over sidebar (60, 200), scramble bar (vw/2, 40), bottom-right preview dock (vw-60, vh-60)
    const hitSidebar = el.contains(document.elementFromPoint(60, 200));
    const hitScramble = el.contains(document.elementFromPoint(vw / 2, 40));
    const hitDock = el.contains(document.elementFromPoint(vw - 60, vh - 60));
    return {
      left: Math.round(r.left),
      top: Math.round(r.top),
      width: Math.round(r.width),
      height: Math.round(r.height),
      vw,
      vh,
      bg,
      alpha,
      hitSidebar,
      hitScramble,
      hitDock,
    };
  });

  expect(probe.left).toBe(0);
  expect(probe.top).toBe(0);
  expect(probe.width).toBeGreaterThanOrEqual(probe.vw - 1);
  expect(probe.height).toBeGreaterThanOrEqual(probe.vh - 1);
  expect(probe.alpha).toBe(1);
  expect(probe.hitSidebar).toBe(true);
  expect(probe.hitScramble).toBe(true);
  expect(probe.hitDock).toBe(true);
}

test.describe("N21 — Bugs 1 & 2 + Event-Specific Community Ghost Eligibility", () => {
  test("BUG 1: inspection consistently enters opaque full-screen immersive overlay across menus, Space, pointer clicks, puzzle switches, and restarts", async ({
    page,
  }) => {
    test.setTimeout(60000);
    await page.setViewportSize({ width: 1280, height: 800 });
    await page.goto("/#/v2/timer");
    await waitTimerReady(page);

    // Enable inspection in Settings
    await page
      .locator(".sidebar-footer")
      .getByRole("button", { name: "Settings", exact: true })
      .click();
    await page.getByRole("switch", { name: "Inspection enabled" }).click();
    await page.getByRole("button", { name: "Close settings" }).click();
    await waitTimerReady(page);

    // 1. Start inspection right after interacting with sidebar menu via Spacebar (while focus might be elsewhere / body)
    await page.evaluate(() => {
      if (document.activeElement instanceof HTMLElement) {
        document.activeElement.blur();
      }
    });
    await page.keyboard.press("Space");
    await assertFullViewportOpaqueImmersive(page);

    // 2. Escape cancels silently with zero cancellation toast and restores inline timer
    await page.keyboard.press("Escape");
    const timer = page.locator('[data-screen="timer"] #timer');
    await expect(timer).toHaveAttribute("data-immersive", "false");
    await expect(timer.locator(".interruption")).toHaveText("");

    // 3. Pointer click on #timer (no :focus-visible!) -> must STILL be opaque full-screen immersive!
    await timer.click();
    await assertFullViewportOpaqueImmersive(page);
    // Hold Space to arm -> ready -> release -> running -> stop -> stopped
    await page.keyboard.down("Space");
    await expect(timer).toHaveClass(/arming|ready/);
    await assertFullViewportOpaqueImmersive(page);
    await expect(timer).toHaveClass(/ready/, { timeout: 2000 });
    await assertFullViewportOpaqueImmersive(page);
    await page.keyboard.up("Space");
    await expect(timer).toHaveClass(/running/);
    await assertFullViewportOpaqueImmersive(page);
    await page.waitForTimeout(50);
    await page.keyboard.press("Space");
    await expect(timer).toHaveClass(/stopped/);
    await expect(timer).toHaveAttribute("data-immersive", "false");

    // 4. Switch puzzle via PuzzleSelector -> start inspection immediately in both light and dark mode
    await page.getByRole("button", { name: /Select puzzle/i }).click();
    await page.getByRole("option", { name: /2×2×2/ }).click();
    await waitTimerReady(page);

    await page.locator(".theme-toggle").click();
    await page.evaluate(() => (document.activeElement as HTMLElement | null)?.blur());
    await waitTimerReady(page);
    await page.waitForTimeout(320);
    await page.keyboard.press("Space");
    await assertFullViewportOpaqueImmersive(page);
    await page.keyboard.press("Escape");
    await expect(timer.locator(".interruption")).toHaveText("");

    // 5. Rapid repeated starts (5 cycles) never render inline
    for (let i = 0; i < 5; i++) {
      await waitTimerReady(page);
      await page.keyboard.press("Space");
      await assertFullViewportOpaqueImmersive(page);
      await page.keyboard.press("Escape");
      await expect(timer).toHaveAttribute("data-immersive", "false");
      await expect(timer.locator(".interruption")).toHaveText("");
    }
  });

  test("BUG 2: clears stale Community success notices, prevents delayed stale rewrites, keeps silent Escape, and preserves real errors", async ({
    page,
  }) => {
    test.setTimeout(60000);
    let postCall = 0;
    await page.route("**/api/community/solves", async (route) => {
      if (route.request().method() === "POST") {
        postCall += 1;
        const body = route.request().postDataJSON() as Record<string, unknown>;
        if (postCall === 2) {
          // Delay 2nd publish so Attempt 3 + Escape happens BEFORE HTTP finishes
          await new Promise((r) => setTimeout(r, 450));
        }
        if (postCall === 3) {
          await route.fulfill({ status: 503, body: "Upstream error" });
          return;
        }
        await route.fulfill({
          json: {
            ok: true,
            deleteToken: `tok-${postCall}`,
            solve: {
              id: `pub-${postCall}`,
              displayName: body.displayName ?? "Tester",
              eventId: body.eventId ?? "333",
              scramble: body.scramble ?? "R U R' U'",
              durationMs: body.durationMs ?? 100,
              inspectionPenalty: "none",
              manualPenalty: "none",
              effectiveMs: body.durationMs ?? 100,
              highlightType: body.highlightType ?? "pb",
              isFastSolve: true,
              sourceMode: "timer",
              publishedAt: Date.now(),
            },
          },
        });
        return;
      }
      await route.fulfill({ json: { ok: true, nextCursor: null, solves: [] } });
    });

    await page.setViewportSize({ width: 1280, height: 800 });
    await page.goto("/#/v2/timer");
    await waitTimerReady(page);
    const timer = page.locator('[data-screen="timer"] #timer');

    // Enable Community sharing
    await page
      .locator(".sidebar-footer")
      .getByRole("button", { name: "Settings", exact: true })
      .click();
    await expect(page.getByText(/Time limits vary by puzzle/i)).toBeVisible();
    await page.getByRole("switch", { name: "Share qualifying solves publicly" }).click();
    await page.getByRole("button", { name: "Close settings" }).click();
    await waitTimerReady(page);

    // Solve 1 -> confirm -> Community success appears
    await timer.focus();
    await page.keyboard.down("Space");
    await expect(timer).toHaveClass(/ready/);
    await page.keyboard.up("Space");
    await page.waitForTimeout(50);
    await page.keyboard.press("Space");
    await page.getByRole("button", { name: "OK", exact: true }).click();
    await expect(page.getByTestId("publication-status")).toContainText(
      "Shared to Community Highlights.",
    );

    // Start Solve 2 -> old Community success message MUST clear immediately!
    // Complete Solve 2 unconfirmed, start Solve 3 (triggers delayed POST #2), press Escape -> NO cancellation toast & delayed POST #2 must NOT show stale banner!
    await waitTimerReady(page);
    await page.waitForTimeout(320);
    await timer.focus();
    await page.keyboard.down("Space");
    await expect(timer).toHaveClass(/ready/);
    await expect(page.getByTestId("publication-status")).toHaveCount(0);
    await page.keyboard.up("Space");
    await page.waitForTimeout(45);
    await page.keyboard.press("Space");

    // Start Attempt 3 immediately after post-stop cooldown & scramble ready (flushes Solve 2 in background with 450ms delay) & cancel with Escape
    await waitTimerReady(page);
    await page.waitForTimeout(320);
    await timer.focus();
    await page.keyboard.down("Space");
    await expect(timer).toHaveClass(/ready/);
    await page.keyboard.press("Escape");
    await page.keyboard.up("Space");
    await expect(timer).toHaveClass(/idle/);
    await expect(timer.locator(".interruption")).toHaveText("");

    // Wait longer than 450ms delayed POST #2 -> background request completed, stale banner stays hidden!
    await page.waitForTimeout(600);
    expect(postCall).toBe(2);
    await expect(page.getByTestId("publication-status")).toHaveCount(0);
    await expect(timer.locator(".interruption")).toHaveText("");

    // Solve 3 fails with HTTP 503 -> real error feedback remains visible & retry works
    await waitTimerReady(page);
    await timer.focus();
    await page.keyboard.down("Space");
    await expect(timer).toHaveClass(/ready/);
    await page.keyboard.up("Space");
    await page.waitForTimeout(40);
    await page.keyboard.press("Space");
    await page.getByRole("button", { name: "OK", exact: true }).click();
    await expect(page.getByTestId("publication-status")).toContainText("HTTP 503");
    await expect(page.getByRole("button", { name: "Retry publish" })).toBeVisible();
  });

  test("N21 UI: publishes non-3x3 event preserving exact event/scramble for Ghost Race and safely disables broken actions on unsupported events", async ({
    page,
  }) => {
    const publishedPayloads: Record<string, unknown>[] = [];
    const storedPublicSolves: Record<string, unknown>[] = [
      {
        id: "legacy-unsupported-1",
        eventId: "333fm",
        scramble: "R U F",
        durationMs: 28,
        inspectionPenalty: "none",
        manualPenalty: "none",
        effectiveMs: 28,
        displayName: "ArchiveFMC",
        highlightType: "pb",
        isFastSolve: false,
        sourceMode: "timer",
        publishedAt: Date.now() - 10_000,
      },
    ];

    await page.route("**/api/community/solves*", async (route) => {
      if (route.request().method() === "POST") {
        const body = route.request().postDataJSON() as Record<string, unknown>;
        publishedPayloads.push(body);
        const created = {
          id: `pub-222-${publishedPayloads.length}`,
          eventId: body.eventId,
          scramble: body.scramble,
          durationMs: body.durationMs,
          inspectionPenalty: body.inspectionPenalty,
          manualPenalty: body.manualPenalty,
          effectiveMs: body.durationMs,
          displayName: body.displayName,
          highlightType: body.highlightType,
          isFastSolve: true,
          sourceMode: "timer",
          publishedAt: Date.now(),
        };
        storedPublicSolves.unshift(created);
        await route.fulfill({
          json: { ok: true, deleteToken: "tok-222", solve: created },
        });
        return;
      }
      await route.fulfill({
        json: { ok: true, nextCursor: null, solves: storedPublicSolves },
      });
    });

    await page.setViewportSize({ width: 1280, height: 800 });
    await page.goto("/#/v2/timer");
    await waitTimerReady(page);

    // Enable Community sharing
    await page
      .locator(".sidebar-footer")
      .getByRole("button", { name: "Settings", exact: true })
      .click();
    await page.getByRole("switch", { name: "Share qualifying solves publicly" }).click();
    await page.getByRole("button", { name: "Close settings" }).click();

    // Switch to 2x2x2 and record sub-8s PB
    await page.getByRole("button", { name: /Select puzzle/i }).click();
    await page.getByRole("option", { name: /2×2×2/ }).click();
    await waitTimerReady(page);
    const active222Scramble = (await page.locator(".scramble-text").textContent())!.trim();

    const timer = page.locator('[data-screen="timer"] #timer');
    await timer.focus();
    await page.keyboard.down("Space");
    await expect(timer).toHaveClass(/ready/);
    await page.keyboard.up("Space");
    await page.waitForTimeout(50);
    await page.keyboard.press("Space");
    await page.getByRole("button", { name: "OK", exact: true }).click();
    await expect(page.getByTestId("publication-status")).toContainText(
      "Shared to Community Highlights.",
    );

    expect(publishedPayloads).toHaveLength(1);
    expect(publishedPayloads[0].eventId).toBe("222");
    expect(publishedPayloads[0].scramble).toBe(active222Scramble);

    // Navigate to Community -> verify 2x2x2 event pill + unsupported event safe fallback + Race Ghost launches exact 2x2x2 scramble
    await page
      .locator(".sidebar-nav")
      .getByRole("button", { name: "Compete", exact: true })
      .click();
    await page
      .getByLabel("Compete sections")
      .getByRole("button", { name: "Community", exact: true })
      .click();

    const cards = page.getByTestId("community-solve-card");
    await expect(cards).toHaveCount(2);
    await expect(cards.first()).toContainText("2×2×2");
    await expect(cards.nth(1)).toContainText("Unavailable for Ghost Race");

    await cards.first().getByRole("button", { name: "Race Ghost" }).click();
    await expect(page).toHaveURL(/#\/v2\/compete\/ghost/);
    await expect(page.locator(".challenge-arena")).toContainText("2×2×2");
    await expect(page.locator(".challenge-arena")).toContainText(active222Scramble);
  });
});
