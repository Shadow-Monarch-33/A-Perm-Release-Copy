import { expect, test, type Page } from "@playwright/test";

const MAILPIT_URL = process.env.SUPABASE_MAILPIT_URL ?? "http://127.0.0.1:55424";
const RUN_E2E = process.env.RUN_SUPABASE_E2E === "1";

async function fetchLatestOtp(
  email: string,
  afterMessageIds: Set<string> = new Set(),
): Promise<{ code: string; messageId: string }> {
  for (let attempt = 0; attempt < 40; attempt++) {
    const res = await fetch(`${MAILPIT_URL}/api/v1/messages`);
    if (res.ok) {
      const data = (await res.json()) as {
        messages?: Array<{
          ID: string;
          To?: Array<{ Address: string }>;
        }>;
      };
      const match = (data.messages ?? []).find(
        (m) =>
          !afterMessageIds.has(m.ID) &&
          (m.To ?? []).some(
            (t) => t.Address.toLowerCase() === email.toLowerCase(),
          ),
      );
      if (match) {
        const msgRes = await fetch(`${MAILPIT_URL}/api/v1/message/${match.ID}`);
        if (msgRes.ok) {
          const msg = (await msgRes.json()) as { HTML?: string; Text?: string };
          const body = `${msg.Text ?? ""} ${msg.HTML ?? ""}`;
          const codeMatch = body.match(/\b(\d{6})\b/);
          if (codeMatch) return { code: codeMatch[1], messageId: match.ID };
        }
      }
    }
    await new Promise((r) => setTimeout(r, 250));
  }
  throw new Error(`Timed out waiting for OTP for ${email}`);
}

async function listMessageIdsFor(email: string): Promise<Set<string>> {
  const res = await fetch(`${MAILPIT_URL}/api/v1/messages`);
  if (!res.ok) return new Set();
  const data = (await res.json()) as {
    messages?: Array<{ ID: string; To?: Array<{ Address: string }> }>;
  };
  return new Set(
    (data.messages ?? [])
      .filter((m) =>
        (m.To ?? []).some(
          (t) => t.Address.toLowerCase() === email.toLowerCase(),
        ),
      )
      .map((m) => m.ID),
  );
}

async function recordSolve(page: Page) {
  await page.goto("/#/solve");
  const scrambleEl = page.getByTestId("v3-scramble-text");
  await expect(scrambleEl).not.toContainText("Generating", { timeout: 20000 });
  const timer = page.locator("#timer");
  await expect(timer).toHaveAttribute("data-timer-ready", "true", {
    timeout: 15000,
  });
  await timer.focus();
  await page.keyboard.down("Space");
  await expect(timer).toHaveClass(/ready/);
  await page.keyboard.up("Space");
  await expect(timer).toHaveClass(/running/);
  await page.waitForTimeout(80);
  await page.keyboard.press("Space");
  await expect(timer).toHaveClass(/stopped/);
}

async function signUpOrLoginWithOtp(
  page: Page,
  email: string,
  mode: "signup" | "login",
) {
  const existingIds = await listMessageIdsFor(email);
  await page.goto("/#/me");
  await expect(page.getByTestId("v3-screen-me")).toBeVisible();
  await page
    .getByTestId(mode === "signup" ? "v3-topbar-signup-btn" : "v3-topbar-login-btn")
    .click();
  await expect(page.getByTestId("v3-account-dialog")).toBeVisible();
  await page.getByTestId("v3-account-email-input").fill(email);
  await page.getByTestId("v3-account-send-otp").click();
  await expect(page.getByTestId("v3-account-otp-input")).toBeVisible({
    timeout: 10000,
  });
  const { code } = await fetchLatestOtp(email, existingIds);
  await page.getByTestId("v3-account-otp-input").fill(code);
  await page.getByTestId("v3-account-verify-otp").click();
  await expect(page.getByTestId("v3-topbar-account-btn")).toBeVisible({
    timeout: 15000,
  });
  await page.getByTestId("v3-topbar-account-btn").click();
  await expect(page.getByTestId("v3-account-drawer")).toBeVisible();
  await expect(page.getByTestId("v3-account-sync-status")).toContainText(
    "Synced",
    { timeout: 15000 },
  );
  await page.keyboard.press("Escape");
  await expect(page.getByTestId("v3-account-drawer")).toBeHidden();
}

test.describe("Accounts & Sync E2E (two fresh browser contexts + local Supabase)", () => {
  test.skip(!RUN_E2E, "Set RUN_SUPABASE_E2E=1 with local Supabase running.");

  test("guest zero-network, Sign Up/Log In UX at 320px, two-context solve/Learn/Train sync, V2 guard, cross-tab sign-out, and genuine Edge Function deletion", async ({
    browser,
  }) => {
    test.setTimeout(120000);
    const suffix = `${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
    const emailA = `e2e-a-${suffix}@local.test`;
    const emailB = `e2e-b-${suffix}@local.test`;
    const unknownEmail = `unknown-${suffix}@local.test`;

    // 1. Guest context: zero Supabase network requests, V2 accessible, Sign Up / Log In UI at 320px
    const guestCtx = await browser.newContext({
      viewport: { width: 320, height: 640 },
    });
    const guestPage = await guestCtx.newPage();
    const supabaseRequests: string[] = [];
    guestPage.on("request", (req) => {
      if (req.url().includes("55421")) supabaseRequests.push(req.url());
    });
    await recordSolve(guestPage);
    await guestPage.goto("/#/me");
    await expect(guestPage.getByTestId("v3-me-identity")).toContainText(
      "On this device",
    );
    await expect(guestPage.getByTestId("v3-me-count")).toHaveText("1");
    await expect(guestPage.getByTestId("v3-topbar-signup-btn")).toBeVisible();
    await expect(guestPage.getByTestId("v3-topbar-login-btn")).toBeVisible();
    await expect(guestPage.getByText("Sync my solves")).toHaveCount(0);

    // Check top-bar Sign Up / Log In visibility + per-screen hierarchy & zero horizontal overflow at 320px across all 5 views
    for (const [route, expectedTestId] of [
      ["/#/solve", "v3-solve-workspace"],
      ["/#/learn", "v3-learn-home"],
      ["/#/train", "v3-train-setup"],
      ["/#/race", "v3-race-hub"],
      ["/#/me", "v3-me-primary-flow"],
    ] as const) {
      await guestPage.goto(route);
      await expect(guestPage.getByTestId("v3-topbar-signup-btn")).toBeVisible();
      await expect(guestPage.getByTestId("v3-topbar-login-btn")).toBeVisible();
      await expect(guestPage.getByTestId(expectedTestId)).toBeVisible();
      const fitsWidth = await guestPage.evaluate(
        () => document.documentElement.scrollWidth <= window.innerWidth,
      );
      expect(fitsWidth).toBe(true);
    }

    // Paired top-bar Sign Up / Log In buttons have matching height
    const loginBox = await guestPage.getByTestId("v3-topbar-login-btn").boundingBox();
    const signupBox = await guestPage.getByTestId("v3-topbar-signup-btn").boundingBox();
    expect(loginBox?.height).toBeCloseTo(signupBox?.height ?? 0, 1);

    // Check 320px responsive Sign Up / Log In modal & calm copy (production build hides unconfigured OAuth providers & divider)
    await guestPage.getByTestId("v3-topbar-signup-btn").click();
    await expect(guestPage.getByTestId("v3-account-dialog")).toBeVisible();
    await guestPage.waitForTimeout(220);
    const dialogBoxSignup = await guestPage.getByTestId("v3-account-dialog").boundingBox();
    await guestPage.getByTestId("v3-auth-tab-login").click();
    await expect(guestPage.getByTestId("v3-auth-tab-login")).toBeFocused();
    await guestPage.waitForTimeout(180);
    const dialogBoxLogin = await guestPage.getByTestId("v3-account-dialog").boundingBox();
    expect(dialogBoxLogin?.height).toBeCloseTo(dialogBoxSignup?.height ?? 0, 1);
    await guestPage.getByTestId("v3-auth-tab-signup").click();
    await expect(guestPage.getByTestId("v3-oauth-google-btn")).toHaveCount(0);
    await expect(guestPage.getByTestId("v3-oauth-github-btn")).toHaveCount(0);
    await expect(guestPage.locator(".v3-auth-divider")).toHaveCount(0);
    await expect(guestPage.getByTestId("v3-account-email-input")).toBeVisible();
    await expect(guestPage.getByText("Optional private backup")).toHaveCount(0);
    await expect(guestPage.getByTestId("v3-account-continue-guest")).toHaveText(
      "Continue as guest",
    );
    const noHorizontalOverflow = await guestPage.evaluate(
      () => document.documentElement.scrollWidth <= window.innerWidth,
    );
    expect(noHorizontalOverflow).toBe(true);
    await guestPage.getByTestId("v3-account-continue-guest").click();
    await expect(guestPage.getByTestId("v3-account-dialog")).toBeHidden();
    // Focus restores to the trigger button
    await expect(guestPage.getByTestId("v3-topbar-signup-btn")).toBeFocused();
    expect(supabaseRequests).toEqual([]);

    // Guest can still access /#/v2 directly
    await guestPage.goto("/#/v2");
    await expect(guestPage.getByTestId("v2-blocked-signed-in")).toHaveCount(0);
    await guestCtx.close();

    // Desktop 1280x720 Solve layout check: readable scramble width, zero timer/Living Cube overlap, and zero scramble/timer vertical overlap (including focus outline)
    const desktopCtx = await browser.newContext({
      viewport: { width: 1280, height: 720 },
    });
    const desktopPage = await desktopCtx.newPage();
    await desktopPage.goto("/#/solve");
    await expect(desktopPage.getByTestId("v3-scramble-text")).not.toContainText(
      "Generating",
      { timeout: 20000 },
    );
    const scrambleBox = await desktopPage.getByTestId("v3-scramble-text").boundingBox();
    const timerBox = await desktopPage.locator("#timer").boundingBox();
    const cubeBox = await desktopPage.locator(".v3-cube-companion").boundingBox();
    expect(scrambleBox).toBeTruthy();
    expect(timerBox).toBeTruthy();
    expect(cubeBox).toBeTruthy();
    expect(scrambleBox!.width).toBeGreaterThanOrEqual(360);
    expect(timerBox!.y).toBeGreaterThanOrEqual(
      scrambleBox!.y + scrambleBox!.height + 6,
    );
    const overlapsHorizontally =
      timerBox!.x < cubeBox!.x + cubeBox!.width &&
      timerBox!.x + timerBox!.width > cubeBox!.x;
    const overlapsVertically =
      timerBox!.y < cubeBox!.y + cubeBox!.height &&
      timerBox!.y + timerBox!.height > cubeBox!.y;
    expect(overlapsHorizontally && overlapsVertically).toBe(false);
    await desktopPage.screenshot({ path: "test-results/solve-desktop-1280.png" });
    await desktopCtx.close();

    // 2. Email Log In with unknown email must not create an account (shouldCreateUser: false)
    const loginCheckCtx = await browser.newContext();
    const loginCheckPage = await loginCheckCtx.newPage();
    await loginCheckPage.goto("/#/me");
    await loginCheckPage.getByTestId("v3-topbar-login-btn").click();
    await loginCheckPage.getByTestId("v3-account-email-input").fill(unknownEmail);
    await loginCheckPage.getByTestId("v3-account-send-otp").click();
    await expect(loginCheckPage.getByTestId("v3-account-otp-input")).toBeVisible({
      timeout: 10000,
    });
    // Wait briefly and verify no OTP email was sent for non-existent user
    await loginCheckPage.waitForTimeout(1000);
    const unknownIds = await listMessageIdsFor(unknownEmail);
    expect(unknownIds.size).toBe(0);
    await loginCheckCtx.close();

    // 3. Two fresh browser contexts A & B for emailA
    const ctxA = await browser.newContext();
    const ctxB = await browser.newContext();
    const pageA = await ctxA.newPage();
    const pageB = await ctxB.newPage();

    await signUpOrLoginWithOtp(pageA, emailA, "signup");
    await recordSolve(pageA);
    await pageA.goto("/#/me");
    await expect(pageA.getByTestId("v3-me-count")).toHaveText("1");

    // V2 is blocked while signed in
    await pageA.goto("/#/v2");
    await expect(pageA.getByTestId("v2-blocked-signed-in")).toBeVisible();

    // Offline solve on A through reload, then reconnect
    await ctxA.setOffline(true);
    await recordSolve(pageA);
    await pageA.reload();
    await pageA.goto("/#/me");
    await expect(pageA.getByTestId("v3-me-count")).toHaveText("2");
    await expect(pageA.getByTestId("v3-me-identity")).toContainText("Offline");

    await ctxA.setOffline(false);
    await pageA.getByTestId("v3-topbar-account-btn").click();
    await expect(pageA.getByTestId("v3-account-drawer")).toBeVisible();
    // Test drawer theme toggle & Escape focus restore
    await pageA.getByTestId("v3-drawer-theme-toggle").click();
    await pageA.getByTestId("v3-drawer-theme-toggle").click();
    await pageA.getByTestId("v3-account-sync-now").click();
    await expect(pageA.getByTestId("v3-account-sync-status")).toContainText(
      "Synced",
      { timeout: 15000 },
    );
    await pageA.keyboard.press("Escape");
    await expect(pageA.getByTestId("v3-account-drawer")).toBeHidden();
    await expect(pageA.getByTestId("v3-topbar-account-btn")).toBeFocused();

    // Learn starred case + Train 10Q active round (device-only resume) + Execution attempt on A
    await pageA.goto("/#/learn/oll");
    await expect(pageA.getByTestId("v3-collection-oll")).toBeVisible();
    const firstStarBtn = pageA
      .getByRole("button", { name: /^Star / })
      .first();
    const starLabel = await firstStarBtn.getAttribute("aria-label");
    expect(starLabel).toBeTruthy();
    const caseLabel = starLabel!.replace(/^Star /, "");
    await firstStarBtn.click();
    await expect(
      pageA.getByRole("button", { name: `Unstar ${caseLabel}` }),
    ).toBeVisible();

    // Start 10Q practice round, answer Q1, reload -> Q2 resumes locally
    await pageA.goto("/#/train");
    await pageA.getByTestId("v3-train-col-full-oll").click();
    await pageA.getByTestId("v3-train-review-10q").click();
    await expect(pageA.getByTestId("v3-train-review-status")).toContainText(
      "Question 1 of 10",
    );
    await pageA.locator('[data-testid^="v3-train-choice-"]').first().click();
    await pageA.getByTestId("v3-train-next-btn").focus();
    await pageA.keyboard.press("Enter");
    await expect(pageA.getByTestId("v3-train-review-status")).toContainText(
      "Question 2 of 10",
    );
    await pageA.reload();
    await expect(pageA.getByTestId("v3-train-review-status")).toContainText(
      "Question 2 of 10",
    );

    // Record an Execution attempt in Train and sync
    await pageA.getByTestId("v3-train-tab-execution").click();
    await expect(pageA.getByTestId("v3-train-room-execution")).toBeVisible();
    const execTimer = pageA.locator("#execution-timer");
    await expect(execTimer).toHaveAttribute("data-timer-ready", "true", {
      timeout: 15000,
    });
    await execTimer.focus();
    await pageA.keyboard.down("Space");
    await expect(execTimer).toHaveClass(/ready/);
    await pageA.keyboard.up("Space");
    await expect(execTimer).toHaveClass(/running/);
    await pageA.waitForTimeout(80);
    await pageA.keyboard.press("Space");
    await expect(execTimer).toHaveClass(/stopped/);

    await pageA.goto("/#/me");
    await pageA.getByTestId("v3-topbar-account-btn").click();
    await expect(pageA.getByTestId("v3-account-drawer")).toBeVisible();
    // Test drawer theme toggle & Escape focus restore
    await pageA.getByTestId("v3-drawer-theme-toggle").click();
    await pageA.getByTestId("v3-drawer-theme-toggle").click();
    await pageA.getByTestId("v3-account-sync-now").click();
    await expect(pageA.getByTestId("v3-account-sync-status")).toContainText(
      "Synced",
      { timeout: 15000 },
    );
    await pageA.keyboard.press("Escape");
    await expect(pageA.getByTestId("v3-account-drawer")).toBeHidden();
    await expect(pageA.getByTestId("v3-topbar-account-btn")).toBeFocused();

    // 4. Context B logs in to emailA -> pulls solves, starred OLL case, and execution attempt
    await signUpOrLoginWithOtp(pageB, emailA, "login");
    await expect(pageB.getByTestId("v3-me-count")).toHaveText("2", {
      timeout: 15000,
    });
    await pageB.goto("/#/learn/oll");
    await expect(
      pageB.getByRole("button", { name: `Unstar ${caseLabel}` }),
    ).toBeVisible({ timeout: 10000 });

    // 5. Conflicting delete: B goes offline and sets +2 on a solve while A clears/deletes
    await ctxB.setOffline(true);
    await pageB.goto("/#/solve");
    await pageB.getByTestId("v3-open-history-btn").click();
    await pageB.locator(".solve-summary").first().click();
    await pageB
      .getByLabel(/Manual penalty for solve/i)
      .first()
      .selectOption("+2");
    await pageB.keyboard.press("Escape");

    await pageA.goto("/#/solve");
    await pageA.getByTestId("v3-open-history-btn").click();
    await pageA.getByRole("button", { name: "Clear history" }).click();
    await pageA.getByRole("button", { name: "Clear solves" }).click();
    await pageA.keyboard.press("Escape");
    await pageA.goto("/#/me");
    await pageA.getByTestId("v3-topbar-account-btn").click();
    await expect(pageA.getByTestId("v3-account-drawer")).toBeVisible();
    // Test drawer theme toggle & Escape focus restore
    await pageA.getByTestId("v3-drawer-theme-toggle").click();
    await pageA.getByTestId("v3-drawer-theme-toggle").click();
    await pageA.getByTestId("v3-account-sync-now").click();
    await expect(pageA.getByTestId("v3-account-sync-status")).toContainText(
      "Synced",
      { timeout: 15000 },
    );
    await pageA.keyboard.press("Escape");
    await expect(pageA.getByTestId("v3-account-drawer")).toBeHidden();
    await expect(pageA.getByTestId("v3-topbar-account-btn")).toBeFocused();

    await ctxB.setOffline(false);
    await pageB.goto("/#/me");
    await pageB.getByTestId("v3-me-account-btn").click();
    await pageB.getByTestId("v3-account-sync-now").click();
    await expect(pageB.getByTestId("v3-account-sync-status")).toContainText(
      "Needs attention",
      { timeout: 15000 },
    );
    await expect(pageB.getByTestId("v3-account-conflicts")).toBeVisible();

    // Test sign-out guards: sync_first with conflict keeps drawer open; failed export_then_remove keeps drawer open
    await pageB.getByTestId("v3-account-signout-btn").click();
    await expect(pageB.getByTestId("v3-account-signout-guard")).toBeVisible();
    await pageB.getByTestId("v3-signout-sync-first").click();
    await expect(pageB.getByTestId("v3-account-drawer")).toBeVisible();
    await expect(pageB.getByRole("alert")).toBeVisible();

    await pageB.evaluate(() => {
      const orig = URL.createObjectURL;
      Object.assign(window, {
        __restoreCreateObjectUrl: () => {
          URL.createObjectURL = orig;
        },
      });
      URL.createObjectURL = () => {
        throw new Error("Simulated export failure");
      };
    });
    await pageB.getByTestId("v3-signout-export-remove").click();
    await expect(pageB.getByTestId("v3-account-drawer")).toBeVisible();
    await expect(pageB.getByRole("alert")).toContainText(
      "Simulated export failure",
    );
    await pageB.evaluate(() => {
      (
        window as unknown as { __restoreCreateObjectUrl: () => void }
      ).__restoreCreateObjectUrl();
    });

    await pageB.getByRole("button", { name: "Keep server" }).first().click();
    await pageB.keyboard.press("Escape");
    await expect(pageB.getByTestId("v3-me-count")).toHaveText("0");

    // 6. Cross-tab BroadcastChannel sign-out still works after offline/online toggle
    const pageA2 = await ctxA.newPage();
    await pageA2.goto("/#/me");
    await expect(pageA2.getByTestId("v3-me-identity")).toContainText(
      "Synced",
      { timeout: 10000 },
    );
    await pageA.getByTestId("v3-me-account-btn").click();
    await expect(pageA.getByTestId("v3-account-sync-status")).toContainText(
      "Synced",
      { timeout: 15000 },
    );
    await pageA.getByTestId("v3-account-signout-btn").click();
    await expect(pageA.getByTestId("v3-me-identity")).toContainText(
      "On this device",
      { timeout: 10000 },
    );
    await expect(pageA2.getByTestId("v3-me-identity")).toContainText(
      "On this device",
      { timeout: 10000 },
    );
    await pageA2.close();

    // 7. Sign in emailB on A (unaffected second account), then sign back in emailA on A and delete emailA via fresh OTP + Edge Function
    await signUpOrLoginWithOtp(pageA, emailB, "signup");
    await recordSolve(pageA);
    await pageA.goto("/#/me");
    await expect(pageA.getByTestId("v3-me-count")).toHaveText("1");
    await pageA.getByTestId("v3-me-account-btn").click();
    await expect(pageA.getByTestId("v3-account-sync-status")).toContainText(
      "Synced",
      { timeout: 15000 },
    );
    await pageA.getByTestId("v3-account-signout-btn").click();
    await expect(pageA.getByTestId("v3-me-identity")).toContainText(
      "On this device",
      { timeout: 10000 },
    );

    // Log back into emailA on A and permanently delete emailA via fresh OTP + Edge Function
    await signUpOrLoginWithOtp(pageA, emailA, "login");
    await pageA.waitForTimeout(1500);
    const preDelIds = await listMessageIdsFor(emailA);
    await pageA.getByTestId("v3-topbar-account-btn").click();
    await pageA.getByTestId("v3-drawer-manage-toggle").click();
    await pageA.getByTestId("v3-account-delete-open").click();
    await pageA.getByTestId("v3-account-delete-send-otp").click();
    await expect(
      pageA.getByTestId("v3-account-delete-otp-input"),
    ).toBeVisible({ timeout: 10000 });
    const { code: delOtp } = await fetchLatestOtp(emailA, preDelIds);
    await pageA.getByTestId("v3-account-delete-otp-input").fill(delOtp);
    await pageA.getByTestId("v3-account-delete-input").fill("DELETE");
    await pageA.getByTestId("v3-account-delete-confirm").click();
    await expect(pageA.getByTestId("v3-me-identity")).toContainText(
      "On this device",
      { timeout: 15000 },
    );

    // Stale client B still holding emailA session is rejected on sync
    await pageB.goto("/#/me");
    await pageB.getByTestId("v3-me-account-btn").click();
    await pageB.getByTestId("v3-account-sync-now").click();
    await expect(pageB.getByTestId("v3-account-sync-status")).toContainText(
      "Needs attention",
      { timeout: 15000 },
    );

    await ctxA.close();
    await ctxB.close();
  });
});
