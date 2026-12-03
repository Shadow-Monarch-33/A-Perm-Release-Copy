import { expect, test, type Page } from "@playwright/test";

const MAILPIT_URL = process.env.SUPABASE_MAILPIT_URL ?? "http://127.0.0.1:55424";
const RUN_E2E = process.env.RUN_SUPABASE_E2E === "1";

async function fetchLatestOtp(email: string): Promise<string> {
  for (let attempt = 0; attempt < 30; attempt++) {
    const res = await fetch(`${MAILPIT_URL}/api/v1/messages`);
    if (res.ok) {
      const data = (await res.json()) as {
        messages?: Array<{
          ID: string;
          To?: Array<{ Address: string }>;
        }>;
      };
      const match = (data.messages ?? []).find((m) =>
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
          if (codeMatch) return codeMatch[1];
        }
      }
    }
    await new Promise((r) => setTimeout(r, 250));
  }
  throw new Error(`Timed out waiting for OTP for ${email}`);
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

async function signInWithOtp(page: Page, email: string) {
  await page.goto("/#/me");
  await expect(page.getByTestId("v3-screen-me")).toBeVisible();
  await page.getByTestId("v3-me-account-btn").click();
  await expect(page.getByTestId("v3-account-dialog")).toBeVisible();
  await page.getByTestId("v3-account-email-input").fill(email);
  await page.getByTestId("v3-account-send-otp").click();
  await expect(page.getByTestId("v3-account-otp-input")).toBeVisible({
    timeout: 10000,
  });
  const code = await fetchLatestOtp(email);
  await page.getByTestId("v3-account-otp-input").fill(code);
  await page.getByTestId("v3-account-verify-otp").click();
  await expect(page.getByTestId("v3-account-masked-email")).toBeVisible({
    timeout: 15000,
  });
  await expect(page.getByTestId("v3-account-sync-status")).toContainText(
    "Synced",
    { timeout: 15000 },
  );
  await page.getByRole("button", { name: "Close account dialog" }).click();
}

test.describe("Accounts & Sync E2E (two fresh browser contexts + local Supabase)", () => {
  test.skip(!RUN_E2E, "Set RUN_SUPABASE_E2E=1 with local Supabase running.");

  test("guest zero-network, two-context sync, offline reload, conflicting delete, and identity switch", async ({
    browser,
  }) => {
    test.setTimeout(90000);
    const suffix = `${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
    const emailA = `e2e-a-${suffix}@local.test`;
    const emailB = `e2e-b-${suffix}@local.test`;

    // 1. Guest context: record a solve with zero Supabase network requests
    const guestCtx = await browser.newContext();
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
    expect(supabaseRequests).toEqual([]);
    await guestCtx.close();

    // 2. Two fresh browser contexts A & B for the same account
    const ctxA = await browser.newContext();
    const ctxB = await browser.newContext();
    const pageA = await ctxA.newPage();
    const pageB = await ctxB.newPage();

    await signInWithOtp(pageA, emailA);
    await recordSolve(pageA);
    await pageA.goto("/#/me");
    await expect(pageA.getByTestId("v3-me-count")).toHaveText("1");

    // Offline solve on A through reload, then reconnect
    await ctxA.setOffline(true);
    await recordSolve(pageA);
    await pageA.reload();
    await pageA.goto("/#/me");
    await expect(pageA.getByTestId("v3-me-count")).toHaveText("2");
    await expect(pageA.getByTestId("v3-me-identity")).toContainText("Offline");

    await ctxA.setOffline(false);
    await pageA.getByTestId("v3-me-account-btn").click();
    await pageA.getByTestId("v3-account-sync-now").click();
    await expect(pageA.getByTestId("v3-account-sync-status")).toContainText(
      "Synced",
      { timeout: 15000 },
    );
    await pageA.getByRole("button", { name: "Close account dialog" }).click();

    // 3. Context B signs into emailA -> pulls both solves
    await signInWithOtp(pageB, emailA);
    await expect(pageB.getByTestId("v3-me-count")).toHaveText("2", {
      timeout: 15000,
    });

    // 4. Conflicting delete: B goes offline and sets +2 on a solve while A clears/deletes
    await ctxB.setOffline(true);
    await pageB.goto("/#/solve");
    await pageB.getByTestId("v3-open-history-btn").click();
    await pageB.locator(".solve-summary").first().click();
    await pageB
      .getByLabel(/Manual penalty for solve/i)
      .first()
      .selectOption("+2");
    await pageB.keyboard.press("Escape");

    // A deletes all solves in Main Session
    await pageA.goto("/#/solve");
    await pageA.getByTestId("v3-open-history-btn").click();
    await pageA.getByRole("button", { name: "Clear history" }).click();
    await pageA.getByRole("button", { name: "Clear solves" }).click();
    await pageA.keyboard.press("Escape");
    await pageA.goto("/#/me");
    await pageA.getByTestId("v3-me-account-btn").click();
    await pageA.getByTestId("v3-account-sync-now").click();
    await expect(pageA.getByTestId("v3-account-sync-status")).toContainText(
      "Synced",
      { timeout: 15000 },
    );
    await pageA.getByRole("button", { name: "Close account dialog" }).click();

    // B reconnects -> delete wins, conflict notice shown
    await ctxB.setOffline(false);
    await pageB.goto("/#/me");
    await pageB.getByTestId("v3-me-account-btn").click();
    await pageB.getByTestId("v3-account-sync-now").click();
    await expect(pageB.getByTestId("v3-account-sync-status")).toContainText(
      "Needs attention",
      { timeout: 15000 },
    );
    await expect(pageB.getByTestId("v3-account-conflicts")).toBeVisible();
    await pageB.getByRole("button", { name: "Keep server" }).first().click();
    await pageB.getByRole("button", { name: "Close account dialog" }).click();
    await expect(pageB.getByTestId("v3-me-count")).toHaveText("0");

    // 5. Identity switch on A: sign out A, sign in B -> sees 0 A data
    await pageA.getByTestId("v3-me-account-btn").click();
    await pageA.getByTestId("v3-account-signout-btn").click();
    await expect(pageA.getByTestId("v3-me-identity")).toContainText(
      "On this device",
      { timeout: 10000 },
    );
    await signInWithOtp(pageA, emailB);
    await expect(pageA.getByTestId("v3-me-count")).toHaveText("0");

    await ctxA.close();
    await ctxB.close();
  });
});
