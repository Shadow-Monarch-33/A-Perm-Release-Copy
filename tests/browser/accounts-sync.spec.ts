import { chooseOption } from "./chooseOption";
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
  await expect(timer).toHaveAttribute("data-timer-ready", "true", {
    timeout: 10000,
  });
}

async function openAccountDrawerFromTopbar(page: Page) {
  await page.getByTestId("v3-topbar-account-btn").click();
  await expect(page.getByTestId("v3-account-menu")).toBeVisible();
  await page.getByTestId("v3-account-menu-manage").click();
  await expect(page.getByTestId("v3-account-drawer")).toBeVisible();
}

async function signUpWithPasswordAndConfirm(
  page: Page,
  email: string,
  password: string,
) {
  const existingIds = await listMessageIdsFor(email);
  await page.goto("/#/me");
  await expect(page.getByTestId("v3-screen-profile")).toBeVisible();
  await page.getByTestId("v3-topbar-signup-btn").click();
  await expect(page.getByTestId("v3-account-dialog")).toBeVisible();
  await page.getByTestId("v3-account-username-input").fill("test_" + crypto.randomUUID().replaceAll("-", "").slice(0, 16));
  await page.getByTestId("v3-account-display-name-input").fill("Test Cuber");
  await page.getByTestId("v3-account-email-input").fill(email);
  await page.getByTestId("v3-account-password-input").fill(password);
  await page.getByTestId("v3-account-confirm-password-input").fill(password);
  await page.getByTestId("v3-account-signup-submit").click();
  await expect(page.getByTestId("v3-account-otp-input")).toBeVisible({
    timeout: 10000,
  });
  // Must NOT enter signed-in app scope before email confirmation
  await expect(page.getByTestId("v3-topbar-auth")).toBeVisible();
  await expect(page.getByTestId("v3-topbar-account-btn")).toContainText("Account");

  const { code } = await fetchLatestOtp(email, existingIds);
  await page.getByTestId("v3-account-otp-input").fill(code);
  await page.getByTestId("v3-account-verify-otp").click();
  await expect(page.getByTestId("v3-topbar-auth")).toHaveCount(0, {
    timeout: 15000,
  });
  await openAccountDrawerFromTopbar(page);
  await expect(page.getByTestId("v3-account-sync-status")).toContainText(
    "Synced",
    { timeout: 15000 },
  );
  await page.keyboard.press("Escape");
  await expect(page.getByTestId("v3-account-drawer")).toBeHidden();
}

async function loginWithPassword(
  page: Page,
  email: string,
  password: string,
) {
  await page.goto("/#/me");
  await expect(page.getByTestId("v3-screen-profile")).toBeVisible();
  await page.getByTestId("v3-topbar-login-btn").click();
  await expect(page.getByTestId("v3-account-dialog")).toBeVisible();
  await page.getByTestId("v3-account-email-input").fill(email);
  await page.getByTestId("v3-account-password-input").fill(password);
  await page.getByTestId("v3-account-login-submit").click();
  await expect(page.getByTestId("v3-topbar-auth")).toHaveCount(0, {
    timeout: 15000,
  });
  await openAccountDrawerFromTopbar(page);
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
    const passwordA = `CubePass!${suffix}`;
    const newPasswordA = `CubeNewPass!${suffix}`;
    const passwordB = `CubePassB!${suffix}`;

    // 1. Guest context: zero Supabase network requests, V2 accessible, Sign Up / Log In UI at 320px
    const guestCtx = await browser.newContext({
      viewport: { width: 320, height: 640 },
    });
    const guestPage = await guestCtx.newPage();
    const supabaseRequests: string[] = [];
    guestPage.on("request", (req) => {
      if (new URL(req.url()).origin === (process.env.SUPABASE_TEST_API_URL ?? "http://127.0.0.1:55421")) {
        supabaseRequests.push(req.url());
      }
    });
    await recordSolve(guestPage);
    await guestPage.goto("/#/me");
    await expect(guestPage.getByTestId("v3-profile-email")).toContainText(
      "On this device",
    );
    await expect(guestPage.getByTestId("v3-profile-kpi-count")).toHaveText("1");
    await expect(guestPage.getByTestId("v3-topbar-signup-btn")).toBeVisible();
    await expect(guestPage.getByTestId("v3-topbar-login-btn")).toBeVisible();
    await expect(guestPage.getByTestId("v3-topbar-account-btn")).toContainText("Account");
    await expect(guestPage.locator('.v3-topbar button[aria-label="Settings"]')).toHaveCount(0);
    await expect(guestPage.getByText("Sync my solves")).toHaveCount(0);

    // Guest Account dropdown -> compact menu (Profile, Settings, Theme), Settings closes dropdown & restores focus on Escape; Profile route reachable
    await guestPage.getByTestId("v3-topbar-account-btn").click();
    const guestMenu = guestPage.getByTestId("v3-account-menu");
    await expect(guestMenu).toBeVisible();
    await expect(guestMenu.getByRole("menuitem")).toHaveCount(3);
    const guestMenuBox = await guestMenu.boundingBox();
    expect(guestMenuBox?.width ?? 0).toBeGreaterThanOrEqual(170);
    expect(guestMenuBox?.width ?? 0).toBeLessThanOrEqual(195);
    const guestRowBoxes = await guestMenu.locator('[role="menuitem"]').evaluateAll((els) =>
      els.map((el) => {
        const icon = el.querySelector("svg")?.getBoundingClientRect();
        const label = el.querySelector("span")?.getBoundingClientRect();
        return {
          justifyContent: getComputedStyle(el).justifyContent,
          iconX: icon?.x ?? -1,
          labelX: label?.x ?? -1,
        };
      }),
    );
    expect(guestRowBoxes[0].justifyContent).toBe("start");
    expect(Math.abs(guestRowBoxes[0].iconX - guestRowBoxes[1].iconX)).toBeLessThanOrEqual(1);
    expect(Math.abs(guestRowBoxes[0].labelX - guestRowBoxes[1].labelX)).toBeLessThanOrEqual(1);
    await guestPage.getByTestId("v3-account-menu-settings").click();
    await expect(guestPage.getByTestId("v3-account-menu")).toHaveCount(0);
    await expect(guestPage.getByRole("dialog", { name: "Settings" })).toBeVisible();
    await guestPage.keyboard.press("Escape");
    await expect(guestPage.getByRole("dialog", { name: "Settings" })).toBeHidden();
    await expect(guestPage.getByTestId("v3-topbar-account-btn")).toBeFocused();

    await guestPage.getByTestId("v3-topbar-account-btn").click();
    await guestPage.getByTestId("v3-account-menu-profile").click();
    await expect(guestPage.getByTestId("v3-screen-profile")).toBeVisible();
    await expect(guestPage.getByTestId("v3-profile-heading-name")).toHaveText("Guest");
    await guestPage.reload();
    await expect(guestPage.getByTestId("v3-screen-profile")).toBeVisible();
    await expect(guestPage.getByTestId("v3-profile-heading-name")).toHaveText("Guest");
    await guestPage.goto("/#/me");

    // Check top-bar Sign Up / Log In visibility + per-screen hierarchy & zero horizontal overflow at 320px across all 5 views
    for (const [route, expectedTestId] of [
      ["/#/solve", "v3-solve-workspace"],
      ["/#/learn", "v3-screen-learn"],
      ["/#/train", "v3-train-home"],
      ["/#/race", "v3-race-hub"],
      ["/#/me", "v3-screen-profile"],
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

    // Paired top-bar Sign Up / Log In buttons have matching height and visible rest borders/surfaces
    const loginBox = await guestPage.getByTestId("v3-topbar-login-btn").boundingBox();
    const signupBox = await guestPage.getByTestId("v3-topbar-signup-btn").boundingBox();
    expect(loginBox?.height).toBeCloseTo(signupBox?.height ?? 0, 1);
    const topbarBorders = await guestPage.evaluate(() =>
      ["v3-topbar-login-btn", "v3-topbar-signup-btn", "v3-topbar-account-btn"].map((id) => {
        const el = document.querySelector(`[data-testid="${id}"]`);
        const cs = el ? getComputedStyle(el) : null;
        return cs ? parseFloat(cs.borderTopWidth) > 0 && cs.borderTopColor !== "rgba(0, 0, 0, 0)" : false;
      }),
    );
    expect(topbarBorders).toEqual([true, true, true]);

    // Check 320px responsive Sign Up / Log In modal & cross-link mode switch + mismatch validation
    await guestPage.getByTestId("v3-topbar-signup-btn").click();
    await expect(guestPage.getByTestId("v3-account-dialog")).toBeVisible();
    await expect(guestPage.getByTestId("v3-account-dialog")).toContainText(
      "Create account",
    );
    await expect(guestPage.getByTestId("v3-account-email-input")).toHaveAttribute(
      "placeholder",
      "Email",
    );
    await expect(
      guestPage.getByTestId("v3-account-password-input"),
    ).toHaveAttribute("placeholder", "Password");
    await expect(
      guestPage.getByTestId("v3-account-confirm-password-input"),
    ).toHaveAttribute("placeholder", "Confirm Password");
    await guestPage.getByTestId("v3-account-username-input").fill("test_" + crypto.randomUUID().replaceAll("-", "").slice(0, 16));
    await guestPage.getByTestId("v3-account-display-name-input").fill("Test Cuber");
    await guestPage.getByTestId("v3-account-email-input").fill(unknownEmail);
    await guestPage.getByTestId("v3-account-password-input").fill("ValidPass123!");
    await guestPage
      .getByTestId("v3-account-confirm-password-input")
      .fill("DifferentPass123!");
    await guestPage.getByTestId("v3-account-signup-submit").click();
    await expect(guestPage.getByRole("alert")).toContainText(
      "Passwords do not match.",
    );

    await guestPage.getByTestId("v3-auth-switch-login").click();
    await expect(guestPage.getByTestId("v3-account-dialog")).toContainText(
      "Log in",
    );
    await expect(guestPage.getByTestId("v3-auth-forgot-btn")).toBeVisible();
    const previewOAuthCount = await guestPage.getByTestId("v3-oauth-google-btn").count();
    if (previewOAuthCount > 0) {
      await expect(guestPage.getByTestId("v3-oauth-google-btn")).toBeVisible();
      await expect(guestPage.getByTestId("v3-oauth-google-btn")).toBeDisabled();
      await expect(guestPage.getByTestId("v3-oauth-github-btn")).toBeVisible();
      await expect(guestPage.getByTestId("v3-oauth-github-btn")).toBeDisabled();
    } else {
      await expect(guestPage.getByTestId("v3-oauth-google-btn")).toHaveCount(0);
      await expect(guestPage.getByTestId("v3-oauth-github-btn")).toHaveCount(0);
      await expect(guestPage.locator(".v3-auth-divider")).toHaveCount(0);
    }

    // Forgot password hides OAuth and allows returning to Log in
    await guestPage.getByTestId("v3-auth-forgot-btn").click();
    await expect(guestPage.getByTestId("v3-account-reset-email-input")).toBeVisible();
    await expect(guestPage.getByTestId("v3-account-reset-send")).toBeVisible();
    await expect(guestPage.getByTestId("v3-oauth-google-btn")).toHaveCount(0);
    await expect(guestPage.getByTestId("v3-oauth-github-btn")).toHaveCount(0);
    await guestPage.getByTestId("v3-auth-back-login").click();
    await expect(guestPage.getByTestId("v3-account-dialog")).toContainText("Log in");

    // Sign Up mirrors Log In OAuth visibility & disabled state
    await guestPage.getByTestId("v3-auth-switch-signup").click();
    if (previewOAuthCount > 0) {
      await expect(guestPage.getByTestId("v3-oauth-google-btn")).toBeVisible();
      await expect(guestPage.getByTestId("v3-oauth-google-btn")).toBeDisabled();
      await expect(guestPage.getByTestId("v3-oauth-github-btn")).toBeVisible();
      await expect(guestPage.getByTestId("v3-oauth-github-btn")).toBeDisabled();
      await expect(guestPage.locator(".v3-auth-divider")).toBeVisible();
    } else {
      await expect(guestPage.getByTestId("v3-oauth-google-btn")).toHaveCount(0);
      await expect(guestPage.getByTestId("v3-oauth-github-btn")).toHaveCount(0);
      await expect(guestPage.locator(".v3-auth-divider")).toHaveCount(0);
    }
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
    const digitsBox = await desktopPage.getByTestId("timer-digits").boundingBox();
    expect(scrambleBox).toBeTruthy();
    expect(timerBox).toBeTruthy();
    expect(cubeBox).toBeTruthy();
    expect(digitsBox).toBeTruthy();
    expect(scrambleBox!.width).toBeGreaterThanOrEqual(360);
    expect(timerBox!.y).toBeGreaterThanOrEqual(
      scrambleBox!.y + scrambleBox!.height + 6,
    );
    const overlapsHorizontally =
      digitsBox!.x < cubeBox!.x + cubeBox!.width &&
      digitsBox!.x + digitsBox!.width > cubeBox!.x;
    const overlapsVertically =
      digitsBox!.y < cubeBox!.y + cubeBox!.height &&
      digitsBox!.y + digitsBox!.height > cubeBox!.y;
    expect(overlapsHorizontally && overlapsVertically).toBe(false);
    await desktopPage.screenshot({ path: "test-results/solve-desktop-1280.png" });
    await desktopCtx.close();

    // 2. Non-enumerating password reset & wrong-password login check
    const loginCheckCtx = await browser.newContext();
    const loginCheckPage = await loginCheckCtx.newPage();
    await loginCheckPage.goto("/#/me");
    await loginCheckPage.getByTestId("v3-topbar-login-btn").click();
    await loginCheckPage.getByTestId("v3-auth-forgot-btn").click();
    await loginCheckPage.getByTestId("v3-account-reset-email-input").fill(unknownEmail);
    await loginCheckPage.getByTestId("v3-account-reset-send").click();
    await expect(loginCheckPage.getByTestId("v3-account-reset-code-input")).toBeVisible({
      timeout: 10000,
    });
    await loginCheckPage.waitForTimeout(800);
    const unknownIds = await listMessageIdsFor(unknownEmail);
    expect(unknownIds.size).toBe(0);
    await loginCheckCtx.close();

    // 3. Two fresh browser contexts A & B for emailA (Sign up with password + confirm)
    const ctxA = await browser.newContext();
    const ctxB = await browser.newContext();
    const pageA = await ctxA.newPage();
    const pageB = await ctxB.newPage();

    await recordSolve(pageA);
    await pageA.goto("/#/me");
    await expect(pageA.getByTestId("v3-profile-kpi-count")).toHaveText("1");
    await signUpWithPasswordAndConfirm(pageA, emailA, passwordA);
    await expect(pageA.getByTestId("v3-profile-kpi-count")).toHaveText("0");
    await openAccountDrawerFromTopbar(pageA);
    await expect(pageA.getByTestId("v3-account-import-box")).toHaveCount(0);
    await expect(pageA.getByRole("button", { name: "Import selected" })).toHaveCount(0);
    await pageA.keyboard.press("Escape");
    await recordSolve(pageA);
    await pageA.goto("/#/me");
    await expect(pageA.getByTestId("v3-profile-kpi-count")).toHaveText("1");

    // V2 is blocked while signed in
    await pageA.goto("/#/v2");
    await expect(pageA.getByTestId("v2-blocked-signed-in")).toBeVisible();

    // Offline solve on A through reload, then reconnect
    await pageA.waitForFunction(async () => (await navigator.serviceWorker.ready).active?.state === "activated", { timeout: 15000 });
    if (!(await pageA.evaluate(() => Boolean(navigator.serviceWorker.controller)))) {
      await pageA.reload();
    }
    await pageA.waitForFunction(() => Boolean(navigator.serviceWorker.controller));
    await ctxA.setOffline(true);
    await recordSolve(pageA);
    await pageA.reload();
    await pageA.goto("/#/me");
    await expect(pageA.getByTestId("v3-profile-kpi-count")).toHaveText("2");
    await expect(pageA.getByTestId("v3-profile-sync-link")).toHaveAttribute("data-sync-state", "offline");

    await ctxA.setOffline(false);
    await openAccountDrawerFromTopbar(pageA);
    // Test drawer theme toggle & Escape focus restore
    await pageA.getByTestId("v3-drawer-theme-toggle").click();
    await pageA.getByTestId("v3-drawer-theme-toggle").click();
    await expect(pageA.getByTestId("v3-account-sync-retry")).toHaveCount(0);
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
    await pageA.getByTestId("v3-train-start-recognition").click();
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
    await openAccountDrawerFromTopbar(pageA);
    // Test drawer theme toggle & Escape focus restore
    await pageA.getByTestId("v3-drawer-theme-toggle").click();
    await pageA.getByTestId("v3-drawer-theme-toggle").click();
    await expect(pageA.getByTestId("v3-account-sync-retry")).toHaveCount(0);
    await expect(pageA.getByTestId("v3-account-sync-status")).toContainText(
      "Synced",
      { timeout: 15000 },
    );
    await pageA.keyboard.press("Escape");
    await expect(pageA.getByTestId("v3-account-drawer")).toBeHidden();
    await expect(pageA.getByTestId("v3-topbar-account-btn")).toBeFocused();

    // 4. Context B logs in to emailA with wrong password first (fails), then right password -> pulls solves, starred OLL case, and execution attempt
    await recordSolve(pageB);
    await pageB.goto("/#/me");
    await expect(pageB.getByTestId("v3-profile-kpi-count")).toHaveText("1");
    await pageB.getByTestId("v3-topbar-login-btn").click();
    await pageB.getByTestId("v3-account-email-input").fill(emailA);
    await pageB.getByTestId("v3-account-password-input").fill("WrongPassword!999");
    await pageB.getByTestId("v3-account-login-submit").click();
    await expect(pageB.getByRole("alert")).toContainText("Invalid email or password.");
    await pageB.getByRole("button", { name: "Close account dialog" }).click();

    await loginWithPassword(pageB, emailA, passwordA);
    await expect(pageB.getByTestId("v3-profile-kpi-count")).toHaveText("2", {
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
    await chooseOption(pageB
      .getByLabel(/Manual penalty for solve/i)
      .first(), "+2");
    await pageB.keyboard.press("Escape");

    await pageA.goto("/#/solve");
    await pageA.getByTestId("v3-open-history-btn").click();
    await pageA.getByRole("button", { name: "Clear history" }).click();
    await pageA.getByRole("button", { name: "Clear solves" }).click();
    await pageA.keyboard.press("Escape");
    await pageA.goto("/#/me");
    await openAccountDrawerFromTopbar(pageA);
    // Test drawer theme toggle & Escape focus restore
    await pageA.getByTestId("v3-drawer-theme-toggle").click();
    await pageA.getByTestId("v3-drawer-theme-toggle").click();
    await expect(pageA.getByTestId("v3-account-sync-retry")).toHaveCount(0);
    await expect(pageA.getByTestId("v3-account-sync-status")).toContainText(
      "Synced",
      { timeout: 15000 },
    );
    await pageA.keyboard.press("Escape");
    await expect(pageA.getByTestId("v3-account-drawer")).toBeHidden();
    await expect(pageA.getByTestId("v3-topbar-account-btn")).toBeFocused();

    await ctxB.setOffline(false);
    await pageB.goto("/#/me");
    await pageB.getByTestId("v3-topbar-account-btn").click();
    await pageB.getByTestId("v3-account-menu-manage").click();
    await expect(pageB.getByTestId("v3-account-sync-retry")).toHaveCount(0);
    await expect(pageB.getByTestId("v3-account-sync-status")).toContainText(
      "Needs attention",
      { timeout: 15000 },
    );
    await expect(pageB.getByTestId("v3-account-conflicts")).toBeVisible();
    await expect(pageB.getByRole("button", { name: "Use saved version" }).first()).toBeEnabled();
    await expect(pageB.getByRole("button", { name: "Retry my change" }).first()).toBeEnabled();
    await pageB.keyboard.press("Escape");
    await pageB.getByTestId("v3-topbar-account-btn").click();
    await pageB.getByRole("menuitem", { name: "Log out" }).click();
    const safeLogout = pageB.getByRole("dialog", { name: "Log out?" });
    await expect(safeLogout.getByTestId("v3-account-signout-guard")).toBeVisible();
    await expect(safeLogout.getByRole("button", { name: "Log out", exact: true })).toHaveCount(0);
    await safeLogout.getByTestId("v3-signout-sync-first").click();
    await expect(safeLogout.getByRole("alert")).toBeVisible();
    await safeLogout.getByRole("button", { name: "Cancel logout" }).click();
    await pageB.getByTestId("v3-topbar-account-btn").click();
    await pageB.getByTestId("v3-account-menu-manage").click();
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

    await pageB.getByRole("button", { name: "Use saved version" }).first().click();
    await pageB.keyboard.press("Escape");
    await expect(pageB.getByTestId("v3-profile-empty")).toBeVisible();

    // 6. Cross-tab BroadcastChannel sign-out still works after offline/online toggle
    const pageA2 = await ctxA.newPage();
    await pageA2.goto("/#/me");
    await expect(pageA2.getByTestId("v3-profile-sync-link")).toContainText(
      "Synced",
      { timeout: 10000 },
    );
    await pageA.getByTestId("v3-topbar-account-btn").click();
    await pageA.getByTestId("v3-account-menu-manage").click();
    await expect(pageA.getByTestId("v3-account-sync-status")).toContainText(
      "Synced",
      { timeout: 15000 },
    );
    await pageA.getByTestId("v3-account-signout-btn").click();
    await expect(pageA.getByTestId("v3-profile-email")).toContainText(
      "On this device",
      { timeout: 10000 },
    );
    await expect(pageA2.getByTestId("v3-profile-email")).toContainText(
      "On this device",
      { timeout: 10000 },
    );
    await expect(pageA.getByTestId("v3-profile-kpi-count")).toHaveText("1");
    await pageA2.close();

    // 7. Sign in emailB on A (unaffected second account), then recover emailA password and log in with new password before deleting emailA
    await signUpWithPasswordAndConfirm(pageA, emailB, passwordB);
    await recordSolve(pageA);
    await pageA.goto("/#/me");
    await expect(pageA.getByTestId("v3-profile-kpi-count")).toHaveText("1");
    await pageA.getByTestId("v3-topbar-account-btn").click();
    await pageA.getByTestId("v3-account-menu-manage").click();
    await expect(pageA.getByTestId("v3-account-sync-status")).toContainText(
      "Synced",
      { timeout: 15000 },
    );
    await pageA.getByTestId("v3-account-signout-btn").click();
    await expect(pageA.getByTestId("v3-profile-email")).toContainText(
      "On this device",
      { timeout: 10000 },
    );

    // Password recovery for emailA -> must clean up temporary recovery session, reject old password, accept new password
    await pageA.waitForTimeout(1500);
    const preResetIds = await listMessageIdsFor(emailA);
    await pageA.getByTestId("v3-topbar-login-btn").click();
    await pageA.getByTestId("v3-auth-forgot-btn").click();
    await pageA.getByTestId("v3-account-reset-email-input").fill(emailA);
    await pageA.getByTestId("v3-account-reset-send").click();
    await expect(pageA.getByTestId("v3-account-reset-code-input")).toBeVisible({
      timeout: 10000,
    });
    const { code: resetCode } = await fetchLatestOtp(emailA, preResetIds);
    await pageA.getByTestId("v3-account-reset-code-input").fill(resetCode);
    await pageA.getByTestId("v3-account-reset-password-input").fill(newPasswordA);
    await pageA.getByTestId("v3-account-reset-confirm-input").fill(newPasswordA);
    await pageA.getByTestId("v3-account-reset-submit").click();
    await expect(pageA.getByTestId("v3-account-login-submit")).toBeVisible({
      timeout: 10000,
    });
    // Recovery alone must NOT render signed-in app or write to main persistent session storage
    await expect(pageA.getByTestId("v3-topbar-auth")).toBeVisible();
    await expect(pageA.getByTestId("v3-profile-email")).toContainText("On this device");
    const persistedMainSession = await pageA.evaluate(() =>
      localStorage.getItem("aperm-auth-session-v1"),
    );
    expect(persistedMainSession).toBeNull();
    // Old password fails, new password succeeds
    await pageA.getByTestId("v3-account-email-input").fill(emailA);
    await pageA.getByTestId("v3-account-password-input").fill(passwordA);
    await pageA.getByTestId("v3-account-login-submit").click();
    await expect(pageA.getByRole("alert")).toContainText("Invalid email or password.");
    await pageA.getByRole("button", { name: "Close account dialog" }).click();

    await loginWithPassword(pageA, emailA, newPasswordA);

    // Profile route + private display name + ellipsis at 320px + reload persistence + user-scope isolation + Settings focus recovery
    await expect(pageA.locator('.v3-topbar button[aria-label="Settings"]')).toHaveCount(0);
    const fallbackNameA = (await pageA.getByTestId("v3-profile-heading-name").innerText()).trim();
    expect(fallbackNameA).toBe("Test Cuber");
    await expect(pageA.getByTestId("v3-topbar-account-btn")).toHaveAttribute("title", fallbackNameA);
    await expect(pageA.getByTestId("v3-topbar-account-btn")).not.toContainText(emailA);

    await pageA.getByTestId("v3-topbar-account-btn").click();
    const signedInMenu = pageA.getByTestId("v3-account-menu");
    await expect(signedInMenu).toBeVisible();
    await expect(signedInMenu.getByRole("menuitem")).toHaveCount(5);
    await expect(signedInMenu.getByRole("menuitem", { name: "Log out" })).toBeVisible();
    const signedInMenuBox = await signedInMenu.boundingBox();
    expect(signedInMenuBox?.width ?? 0).toBeGreaterThanOrEqual(170);
    expect(signedInMenuBox?.width ?? 0).toBeLessThanOrEqual(195);
    const signedInRowBoxes = await signedInMenu.locator('[role="menuitem"]').evaluateAll((els) =>
      els.map((el) => ({
        iconX: el.querySelector("svg")?.getBoundingClientRect().x ?? -1,
        labelX: el.querySelector("span")?.getBoundingClientRect().x ?? -1,
      })),
    );
    for (let i = 1; i < signedInRowBoxes.length; i += 1) {
      expect(Math.abs(signedInRowBoxes[i].iconX - signedInRowBoxes[0].iconX)).toBeLessThanOrEqual(1);
      expect(Math.abs(signedInRowBoxes[i].labelX - signedInRowBoxes[0].labelX)).toBeLessThanOrEqual(1);
    }
    await pageA.getByTestId("v3-account-menu-settings").click();
    await expect(pageA.getByTestId("v3-account-menu")).toHaveCount(0);
    await expect(pageA.getByRole("dialog", { name: "Settings" })).toBeVisible();
    await pageA.keyboard.press("Escape");
    await expect(pageA.getByRole("dialog", { name: "Settings" })).toBeHidden();
    await expect(pageA.getByTestId("v3-topbar-account-btn")).toBeFocused();

    await pageA.getByTestId("v3-topbar-account-btn").click();
    await pageA.getByTestId("v3-account-menu-profile").click();
    await expect(pageA.getByTestId("v3-screen-profile")).toBeVisible();
    await expect(pageA).toHaveURL(/#\/profile/);
    const longName = "Alexander Maximilian Bartholomew-Cubing";
    await pageA.getByTestId("v3-profile-display-name-input").fill(longName);
    await pageA.getByTestId("v3-profile-save-name").click();
    await expect(pageA.getByTestId("v3-profile-save-notice")).toContainText("Display name saved", { timeout: 10000 });
    await expect(pageA.getByTestId("v3-topbar-account-btn")).toContainText(longName);
    await pageA.reload();
    await expect(pageA.getByTestId("v3-screen-profile")).toBeVisible({ timeout: 15000 });
    await expect(pageA.getByTestId("v3-profile-heading-name")).toHaveText(longName);
    await expect(pageA.getByTestId("v3-topbar-account-btn")).toContainText(longName, { timeout: 15000 });
    await pageA.setViewportSize({ width: 320, height: 640 });
    const fits320SignedIn = await pageA.evaluate(
      () => document.documentElement.scrollWidth <= window.innerWidth,
    );
    expect(fits320SignedIn).toBe(true);
    await pageA.setViewportSize({ width: 1280, height: 800 });

    await pageA.goto("/#/me");
    await pageA.waitForTimeout(1500);
    const preDelIds = await listMessageIdsFor(emailA);
    await openAccountDrawerFromTopbar(pageA);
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
    await expect(pageA.getByTestId("v3-profile-email")).toContainText(
      "On this device",
      { timeout: 15000 },
    );

    // Stale client B still holding emailA session is rejected on sync
    await pageB.goto("/#/me");
    await pageB.getByTestId("v3-topbar-account-btn").click();
    await pageB.getByTestId("v3-account-menu-manage").click();
    await expect(pageB.getByTestId("v3-account-sync-retry")).toHaveCount(0);
    await expect(pageB.getByTestId("v3-account-sync-status")).toContainText(
      "Needs attention",
      { timeout: 15000 },
    );

    // User-scope isolation: fresh context signed in as emailB does not inherit emailA's display name
    const ctxC = await browser.newContext();
    const pageC = await ctxC.newPage();
    await loginWithPassword(pageC, emailB, passwordB);
    await pageC.goto("/#/profile");
    const fallbackNameC = (await pageC.getByTestId("v3-profile-heading-name").innerText()).trim();
    expect(fallbackNameC).toBe("Test Cuber");
    await expect(pageC.getByTestId("v3-topbar-account-btn")).toHaveAttribute("title", fallbackNameC);
    await expect(pageC.getByTestId("v3-topbar-account-btn")).not.toContainText(longName);
    await ctxC.close();

    await ctxA.close();
    await ctxB.close();
  });
});
