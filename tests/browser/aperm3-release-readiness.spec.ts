import { expect, test } from "@playwright/test";
import { startLocalMultiplayerServer } from "../../worker/src/localDevServer";

test.describe("V3 Release-Readiness: Real Local Battle & Community", () => {
  let server: Awaited<ReturnType<typeof startLocalMultiplayerServer>> | null = null;

  test.beforeAll(async () => {
    // The release gate already starts the server at its isolated MP_PORT.
    if (!process.env.MP_PORT) server = await startLocalMultiplayerServer(6003);
  });

  test.afterAll(async () => {
    await server?.close();
    server = null;
  });

  test("V3 #/race/battle: two browser contexts create, join via invite route, race, and sync result", async ({
    browser,
  }) => {
    const ctxA = await browser.newContext({ viewport: { width: 320, height: 720 }, colorScheme: "dark" });
    const ctxB = await browser.newContext({ viewport: { width: 1280, height: 800 }, colorScheme: "light" });
    const pageA = await ctxA.newPage();
    const pageB = await ctxB.newPage();

    await pageA.goto("/#/race/battle");
    await pageA.getByTestId("mp-create-btn").click();
    await expect(pageA.getByTestId("mp-room-code")).toBeVisible({ timeout: 10000 });
    const rawRoomText = (await pageA.getByTestId("mp-room-code").innerText()).trim();
    const roomMatch = /([A-Z0-9]{6})$/.exec(rawRoomText);
    expect(roomMatch).not.toBeNull();
    const roomCode = roomMatch![1];

    // Player B joins via V3 invite route /#/race/battle/:roomCode
    await pageB.goto(`/#/race/battle/${roomCode}`);
    await pageB.getByTestId("mp-join-btn").click();
    await expect(pageB.getByTestId("mp-room-code")).toContainText(roomCode, { timeout: 10000 });
    await expect(pageA.getByTestId("mp-start-match-btn")).toBeEnabled({ timeout: 10000 });

    await pageA.getByTestId("mp-start-match-btn").click();

    await expect(pageA.getByTestId("mp-solving-stage")).toBeVisible({ timeout: 15000 });
    await expect(pageB.getByTestId("mp-solving-stage")).toBeVisible({ timeout: 15000 });

    // The phone view must show the clock before racing, without a manual scroll.
    const phoneClock = pageA.getByTestId("mp-solving-stage").locator(".timer-digits");
    await expect(phoneClock).toBeVisible();
    await expect.poll(async () => {
      const box = await phoneClock.boundingBox();
      return box !== null && box.y >= 0 && box.y + box.height <= 721;
    }, { message: "Show the Battle clock above the fold at 320×720" }).toBe(true);
    expect(await pageA.evaluate(() => document.documentElement.scrollWidth)).toBe(320);


    const scramble = pageA.getByTestId("mp-scramble-text");
    await expect(scramble).toBeVisible();
    await expect(pageB.getByTestId("mp-scramble-text")).toHaveText(await scramble.innerText());

    async function completeBattleSolve(page: typeof pageA, durationMs: number) {
      await expect(page.getByTestId("mp-scramble-text")).toBeVisible({ timeout: 10000 });
      const timer = page.getByTestId("mp-solving-stage").locator("#timer");
      await page.keyboard.down("Space");
      await page.waitForTimeout(380);
      await page.keyboard.up("Space");
      await expect(timer).toHaveClass(/running/, { timeout: 5000 });
      await page.waitForTimeout(durationMs);
      await page.keyboard.press("Space");
      await expect(page.getByTestId("mp-result-ok")).toBeVisible({ timeout: 5000 });
      await page.getByTestId("mp-result-ok").click();
    }

    // Equal times legitimately tie. Separate the attempts and verify both
    // clients agree on the winner, not just the sum of the two scores.
    await completeBattleSolve(pageA, 100);
    await completeBattleSolve(pageB, 600);
    await expect(pageA.getByTestId("mp-your-wins")).toHaveText("1", { timeout: 10000 });
    await expect(pageA.getByTestId("mp-opponent-wins")).toHaveText("0");
    await expect(pageB.getByTestId("mp-your-wins")).toHaveText("0");
    await expect(pageB.getByTestId("mp-opponent-wins")).toHaveText("1", { timeout: 10000 });

    await ctxA.close();
    await ctxB.close();
  });

  test("V3 Community: real local publish, list, filter, Ghost Race launch, and guarded own-delete", async ({
    browser,
  }) => {
    const ctx = await browser.newContext({ viewport: { width: 1280, height: 800 } });
    const page = await ctx.newPage();

    await page.goto("/#/solve");
    await page.getByTestId("v3-topbar-account-btn").click();
    await page.getByTestId("v3-account-menu-settings").click();
    await page.getByRole("switch", { name: "Share qualifying solves publicly" }).click();
    await page.keyboard.press("Escape");

    // Complete an eligible sub-25s 3x3x3 solve (New PB)
    const timer = page.locator("#timer");
    await expect(timer).toHaveAttribute("data-timer-ready", "true", { timeout: 15000 });
    await timer.focus();
    await page.keyboard.down("Space");
    await expect(timer).toHaveClass(/ready/, { timeout: 5000 });
    await page.keyboard.up("Space");
    await expect(timer).toHaveClass(/running/);
    await page.waitForTimeout(80);
    await page.keyboard.press("Space");
    await expect(timer).toHaveClass(/stopped/);

    // Navigate via topbar Race button to flush staged Community publication, then open Community
    const publishResponsePromise = page.waitForResponse(
      (res) => res.url().includes("/api/community/solves") && res.request().method() === "POST",
      { timeout: 15000 },
    );
    await page.getByRole("button", { name: "Race battles, ghosts, challenges, and community" }).click();
    const publishRes = await publishResponsePromise;
    expect(publishRes.ok()).toBe(true);

    await page.getByRole("button", { name: "Community Highlights", exact: true }).click();
    await expect(page).toHaveURL(/#\/race\/community$/);
    // Other tests use the same real local feed. Scope actions to this browser's publication.
    const remove = page.getByRole("button", { name: /Delete published solve by/ });
    const ownCard = page.getByTestId("community-solve-card").filter({ has: remove });
    await expect(ownCard).toHaveCount(1, { timeout: 15000 });
    await expect(ownCard.getByTestId("highlight-badge")).toHaveText("New PB");

    // Filter Personal Bests
    await page.getByRole("button", { name: "Personal Bests" }).click();
    await expect(ownCard).toHaveCount(1);

    // Launch Ghost Race from real published solve
    await ownCard.getByRole("button", { name: "Race Ghost" }).click();
    await expect(page).toHaveURL(/#\/race\/ghost/);

    // Return to Community and delete own solve via guarded 2-step confirmation
    await page.getByTestId("v3-race-back-hub").click();
    await page.getByRole("button", { name: "Community Highlights", exact: true }).click();
    await expect(ownCard).toHaveCount(1);
    await ownCard.getByRole("button", { name: /Delete published solve by/ }).click();
    await page.getByTestId("community-confirm-delete-btn").click();
    await expect(ownCard).toHaveCount(0, { timeout: 10000 });

    await ctx.close();
  });
});

test.describe("V3 Release-Readiness: Real Local Supabase & Mailpit Auth + Sync", () => {
  const runSupabase = process.env.RUN_SUPABASE_E2E === "1";
  const mailpitUrl = process.env.SUPABASE_MAILPIT_URL ?? "http://127.0.0.1:55424";
  test.skip(!runSupabase, "Set RUN_SUPABASE_E2E=1 with local Supabase + Mailpit running.");

  async function fetchMailpitOtp(email: string, excludeIds: Set<string>): Promise<string> {
    for (let i = 0; i < 40; i++) {
      const res = await fetch(`${mailpitUrl}/api/v1/messages`);
      if (res.ok) {
        const data = (await res.json()) as {
          messages?: Array<{ ID: string; To?: Array<{ Address: string }> }>;
        };
        const msg = (data.messages ?? []).find(
          (m) =>
            !excludeIds.has(m.ID) &&
            (m.To ?? []).some((t) => t.Address.toLowerCase() === email.toLowerCase()),
        );
        if (msg) {
          const detail = await fetch(`${mailpitUrl}/api/v1/message/${msg.ID}`);
          if (detail.ok) {
            const payload = (await detail.json()) as { Text?: string; HTML?: string };
            const match = `${payload.Text ?? ""} ${payload.HTML ?? ""}`.match(/\b(\d{6})\b/);
            if (match) return match[1];
          }
        }
      }
      await new Promise((r) => setTimeout(r, 250));
    }
    throw new Error(`Timed out waiting for OTP for ${email}`);
  }

  async function listMailpitIds(email: string): Promise<Set<string>> {
    const res = await fetch(`${mailpitUrl}/api/v1/messages`);
    if (!res.ok) return new Set();
    const data = (await res.json()) as {
      messages?: Array<{ ID: string; To?: Array<{ Address: string }> }>;
    };
    return new Set(
      (data.messages ?? [])
        .filter((m) => (m.To ?? []).some((t) => t.Address.toLowerCase() === email.toLowerCase()))
        .map((m) => m.ID),
    );
  }

  test("Real local Supabase/Mailpit password signup + OTP code, solve sync, password reset, and login", async ({
    browser,
  }) => {
    const email = `release-${Date.now()}@example.test`;
    const pass1 = "CubingRelease123!";
    const pass2 = "CubingRelease456!";

    const ctxA = await browser.newContext({ viewport: { width: 1280, height: 800 } });
    const pageA = await ctxA.newPage();

    // 1. Signup + 6-digit Mailpit OTP confirmation
    const beforeSignupIds = await listMailpitIds(email);
    await pageA.goto("/#/me");
    await pageA.getByTestId("v3-topbar-signup-btn").click();
    await pageA.getByTestId("v3-account-username-input").fill("test_" + crypto.randomUUID().replaceAll("-", "").slice(0, 16));
    await pageA.getByTestId("v3-account-display-name-input").fill("Test Cuber");
    await pageA.getByTestId("v3-account-email-input").fill(email);
    await pageA.getByTestId("v3-account-password-input").fill(pass1);
    await pageA.getByTestId("v3-account-confirm-password-input").fill(pass1);
    await pageA.getByTestId("v3-account-signup-submit").click();
    await expect(pageA.getByTestId("v3-account-otp-input")).toBeVisible({ timeout: 10000 });
    const signupCode = await fetchMailpitOtp(email, beforeSignupIds);
    await pageA.getByTestId("v3-account-otp-input").fill(signupCode);
    await pageA.getByTestId("v3-account-verify-otp").click();
    await expect(pageA.getByTestId("v3-topbar-auth")).toHaveCount(0, { timeout: 15000 });

    // 2. Record a solve and sync to local Supabase
    await pageA.goto("/#/solve");
    const timer = pageA.locator("#timer");
    await expect(timer).toHaveAttribute("data-timer-ready", "true", { timeout: 15000 });
    await timer.focus();
    await pageA.keyboard.down("Space");
    await expect(timer).toHaveClass(/ready/, { timeout: 5000 });
    await pageA.keyboard.up("Space");
    await expect(timer).toHaveClass(/running/);
    await pageA.waitForTimeout(80);
    await pageA.keyboard.press("Space");
    await expect(timer).toHaveClass(/stopped/);

    await pageA.getByTestId("v3-topbar-account-btn").click();
    await pageA.getByTestId("v3-account-menu-manage").click();
    await expect(pageA.getByTestId("v3-account-sync-retry")).toHaveCount(0);
    await expect(pageA.getByTestId("v3-account-sync-status")).toContainText("Synced", {
      timeout: 15000,
    });
    await pageA.getByTestId("v3-account-signout-btn").click();
    await expect(pageA.getByTestId("v3-topbar-login-btn")).toBeVisible({ timeout: 10000 });

    // 3. Password reset via Forgot password + Mailpit recovery OTP
    const beforeResetIds = await listMailpitIds(email);
    await pageA.getByTestId("v3-topbar-login-btn").click();
    await pageA.getByTestId("v3-auth-forgot-btn").click();
    await pageA.getByTestId("v3-account-reset-email-input").fill(email);
    await pageA.getByTestId("v3-account-reset-send").click();
    await expect(pageA.getByTestId("v3-account-reset-code-input")).toBeVisible({ timeout: 10000 });
    const resetCode = await fetchMailpitOtp(email, beforeResetIds);
    await pageA.getByTestId("v3-account-reset-code-input").fill(resetCode);
    await pageA.getByTestId("v3-account-reset-password-input").fill(pass2);
    await pageA.getByTestId("v3-account-reset-confirm-input").fill(pass2);
    await pageA.getByTestId("v3-account-reset-submit").click();
    await expect(pageA.getByTestId("v3-account-dialog")).toContainText(
      "Password updated. Log in with your email and new password.",
      { timeout: 15000 },
    );
    await ctxA.close();

    // 4. Fresh browser context logs in with new password and pulls synced solve
    const ctxB = await browser.newContext({ viewport: { width: 1280, height: 800 } });
    const pageB = await ctxB.newPage();
    await pageB.goto("/#/me");
    await pageB.getByTestId("v3-topbar-login-btn").click();
    await pageB.getByTestId("v3-account-email-input").fill(email);
    await pageB.getByTestId("v3-account-password-input").fill(pass2);
    await pageB.getByTestId("v3-account-login-submit").click();
    await expect(pageB.getByTestId("v3-topbar-auth")).toHaveCount(0, { timeout: 15000 });
    await expect(pageB.getByTestId("v3-profile-kpi-count")).toHaveText("1", { timeout: 15000 });
    await ctxB.close();
  });
});
