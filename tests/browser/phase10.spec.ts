import { test, expect, type Page } from "@playwright/test";
import { mkdirSync } from "node:fs";
import { startLocalMultiplayerServer } from "../../worker/src/localDevServer";

let serverHandle: Awaited<ReturnType<typeof startLocalMultiplayerServer>> | null =
  null;

async function ensureServer() {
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
  mkdirSync("work/phase10", { recursive: true });
  await ensureServer();
});

test.afterAll(async () => {
  if (serverHandle) {
    await serverHandle.close();
    serverHandle = null;
  }
});

async function completeArenaSolve(page: Page) {
  await page.bringToFront();
  const face = page.locator(".challenge-arena .timer-area");
  await expect(face).toHaveAttribute("aria-disabled", "false", { timeout: 15000 });
  await face.focus();
  await page.keyboard.down("Space");
  await expect(face).toHaveClass(/ready/, { timeout: 5000 });
  await page.keyboard.up("Space");
  await expect(face).toHaveClass(/running/, { timeout: 5000 });
  await page.waitForTimeout(80);
  await page.keyboard.press("Space");
  await page.getByTestId("mp-result-ok").click();
}

async function completeSoloSolve(page: Page) {
  await expect(
    page.getByRole("button", { name: "Copy scramble", exact: true }),
  ).toBeEnabled({ timeout: 30000 });
  const solo = page.locator(".timer-page .timer-area");
  await expect(solo).not.toHaveAttribute("aria-disabled", "true", {
    timeout: 30000,
  });
  await solo.focus();
  await page.keyboard.down("Space");
  await expect(solo).toHaveClass(/ready/, { timeout: 5000 });
  await page.keyboard.up("Space");
  await expect(solo).toHaveClass(/running/, { timeout: 5000 });
  await page.waitForTimeout(90);
  await page.keyboard.press("Space");
}

test("navigation never traps users in Challenges across desktop, mobile, keyboard, and browser history", async ({
  page,
}) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto("/");

  // Repeatedly switch sections before and during an idle challenge
  for (const dest of ["Compete", "Progress", "Algorithms", "Practice", "Timer"]) {
    await page.getByRole("button", { name: dest, exact: true }).first().click();
  }

  // Enter Challenges, start a Single Sprint (reserves attempt 1), then verify all nav buttons remain clickable!
  await page.getByRole("button", { name: "Compete", exact: true }).first().click();
  await page
    .getByLabel("Compete sections")
    .getByRole("button", { name: "Challenges", exact: true })
    .click();
  await page.getByRole("button", { name: "Start Challenge", exact: true }).click();
  await expect(page.locator(".challenge-arena")).toBeVisible();

  for (const dest of ["Timer", "Progress", "Algorithms", "Practice", "Compete"]) {
    const btn = page.getByRole("button", { name: dest, exact: true }).first();
    await expect(btn).toBeEnabled();
  }

  // Leave Challenges mid-attempt (idle), visit Timer, then use browser Back/Forward
  await page.getByRole("button", { name: "Timer", exact: true }).first().click();
  await expect(page.locator(".timer-page")).toBeVisible();
  await page.goBack();
  await expect(page.locator(".challenge-arena")).toBeVisible();
  await page.goForward();
  await expect(page.locator(".timer-page")).toBeVisible();

  // Keyboard navigation back to Challenges & exit to Hub
  await page.getByRole("button", { name: "Compete", exact: true }).first().focus();
  await page.keyboard.press("Enter");
  await page
    .getByLabel("Compete sections")
    .getByRole("button", { name: "Challenges", exact: true })
    .click();
  await expect(page.locator(".challenge-arena")).toBeVisible();
  await page.getByRole("button", { name: "All challenges" }).click();
  await expect(page.getByRole("heading", { name: "Challenges" })).toBeVisible();
});

test("Daily challenge refresh recovery, Ao5 Duel, Single Sprint, PB Hunt & portable friend link", async ({
  browser,
}) => {
  test.setTimeout(90000);
  const a = await browser.newContext({ viewport: { width: 1280, height: 800 } });
  const b = await browser.newContext({ viewport: { width: 1280, height: 800 } });
  await a.grantPermissions(["clipboard-read", "clipboard-write"]);
  await b.grantPermissions(["clipboard-read", "clipboard-write"]);
  const p = await a.newPage();
  const q = await b.newPage();

  try {
    // 1. Daily challenge + refresh recovery mid-reserved-attempt -> DNF retained
    await p.goto("/");
    await p.getByRole("button", { name: "Compete", exact: true }).first().click();
    await p
      .getByLabel("Compete sections")
      .getByRole("button", { name: "Challenges", exact: true })
      .click();
    await p.screenshot({ path: "work/phase10/challenges-desktop-light.png" });

    await p.getByRole("button", { name: "Start Daily" }).click();
    await expect(p.locator(".challenge-arena .timer-area")).toHaveAttribute(
      "aria-disabled",
      "false",
    );
    await p.screenshot({ path: "work/phase10/challenges-active-desktop.png" });

    // Refresh mid-reserved-attempt -> recovers as DNF
    await p.reload();
    await p.getByRole("button", { name: "Continue", exact: true }).click();
    await expect(p.locator(".challenge-arena")).toContainText("DNF");
    await p.getByTestId("mp-result-ok").click();

    for (let i = 1; i < 5; i++) {
      await completeArenaSolve(p);
    }
    await expect(p.getByTestId("challenge-result")).toBeVisible();
    await p.screenshot({ path: "work/phase10/challenges-complete-desktop.png" });

    // Share result link -> open on client B -> complete -> reply back to A
    await p.getByRole("button", { name: "Copy result link" }).click();
    const link = await p.evaluate(() => navigator.clipboard.readText());
    await q.goto(link);
    await expect(q.getByTestId("incoming-challenge-banner")).toBeVisible();
    await q.getByRole("button", { name: "Accept & start" }).click();
    for (let i = 0; i < 5; i++) {
      await completeArenaSolve(q);
    }
    await expect(q.getByTestId("challenge-result")).toBeVisible();
    await q.getByRole("button", { name: "Copy result link" }).click();
    const reply = await q.evaluate(() => navigator.clipboard.readText());

    await p.getByRole("button", { name: "Back to Challenges" }).click();
    await p.getByRole("button", { name: "Open friend’s link" }).click();
    await p.getByLabel("Paste challenge or result link").fill(reply);
    await p.getByRole("button", { name: "Open challenge" }).click();
    await expect(p.getByTestId("challenge-result")).toContainText("Guest");

    // 2. PB Hunt requires real PB, then completes; Single Sprint completes 5 attempts
    await p.getByRole("button", { name: "Back to Challenges" }).click();
    await p.getByRole("radio", { name: /PB Hunt/ }).click();
    await expect(
      p.getByRole("button", { name: "Start Challenge", exact: true }),
    ).toBeDisabled();

    await p.getByRole("button", { name: "Timer", exact: true }).first().click();
    await completeSoloSolve(p);

    await p.getByRole("button", { name: "Compete", exact: true }).first().click();
    await p
      .getByLabel("Compete sections")
      .getByRole("button", { name: "Challenges", exact: true })
      .click();
    await p.getByRole("radio", { name: /PB Hunt/ }).click();
    await expect(p.getByTestId("pb-target-preview")).toContainText("Target PB");
    await p.getByRole("button", { name: "Start Challenge", exact: true }).click();
    await completeArenaSolve(p);
    await expect(p.getByTestId("challenge-result")).toBeVisible();

    await p.getByRole("button", { name: "Back to Challenges" }).click();
    await p.getByRole("radio", { name: /Ao5 Duel/ }).click();
    await p.getByRole("button", { name: "Start Challenge", exact: true }).click();
    for (let i = 0; i < 5; i++) {
      await completeArenaSolve(p);
    }
    await expect(p.getByTestId("challenge-result")).toBeVisible();
  } finally {
    await Promise.allSettled([a.close(), b.close()]);
  }
});

test("Community Recent Solves opt-in, cross-client Ghost Race, deletion, PB/history, and zero JSON UI", async ({
  browser,
}) => {
  test.setTimeout(90000);
  const publisherCtx = await browser.newContext({
    viewport: { width: 1280, height: 800 },
  });
  const racerCtx = await browser.newContext({
    viewport: { width: 1280, height: 800 },
  });
  const pubPage = await publisherCtx.newPage();
  const racerPage = await racerCtx.newPage();

  try {
    // 1. Private solve with default OFF sharing must NOT appear publicly
    await pubPage.goto("/");
    await expect(
      pubPage.getByRole("button", { name: "Copy scramble", exact: true }),
    ).toBeEnabled({ timeout: 30000 });
    const privateScramble = (
      await pubPage.locator(".scramble-text").first().innerText()
    ).trim();
    await completeSoloSolve(pubPage);

    // 2. Enable opt-in sharing + display name in Settings
    await pubPage.getByRole("button", { name: "Settings", exact: true }).click();
    await pubPage.getByRole("switch", { name: "Share qualifying solves publicly" }).click();
    await pubPage.getByLabel(/Guest display name/).fill("CubeMaster");
    await pubPage.getByRole("button", { name: "Close settings" }).click();

    // Complete a DNF solve -> must NEVER appear in Community
    await completeSoloSolve(pubPage);
    await pubPage.getByRole("button", { name: "DNF", exact: true }).first().click();

    // Complete a valid qualifying solve and confirm OK -> publishes after final penalty
    await expect(
      pubPage.getByRole("button", { name: "Copy scramble", exact: true }),
    ).toBeEnabled({ timeout: 30000 });
    const publicScramble = (
      await pubPage.locator(".scramble-text").first().innerText()
    ).trim();
    await completeSoloSolve(pubPage);
    await pubPage.getByRole("button", { name: "OK", exact: true }).first().click();
    await pubPage.waitForTimeout(400);

    // 3. Second independent client opens Battle -> Ghost Race -> sees CubeMaster, no JSON UI
    await racerPage.goto("/");
    await racerPage.getByRole("button", { name: "Compete", exact: true }).first().click();
    await racerPage.getByRole("button", { name: "Ghost Race", exact: true }).click();
    await expect(racerPage.getByText(/Import a friend’s ghost/i)).toHaveCount(0);
    await expect(racerPage.getByLabel(/Portable link or JSON/i)).toHaveCount(0);

    await expect(racerPage.getByTestId("community-feed")).toContainText("CubeMaster", {
      timeout: 15000,
    });
    await expect(racerPage.getByTestId("community-feed")).not.toContainText("DNF");
    if (privateScramble) {
      await expect(racerPage.getByTestId("community-feed")).not.toContainText(privateScramble);
    }

    // Highlight filter pills work
    await racerPage.getByRole("button", { name: "Fast Solves" }).click();
    await expect(racerPage.getByTestId("community-feed")).toContainText("CubeMaster");
    await racerPage.getByRole("button", { name: "All Highlights" }).click();
    await expect(racerPage.getByTestId("community-feed")).toContainText("CubeMaster");

    await racerPage.screenshot({ path: "work/phase10/ghost-community-desktop.png" });

    // Inspect details & launch Race Ghost on CubeMaster's solve
    const card = racerPage
      .getByTestId("community-solve-card")
      .filter({ hasText: "CubeMaster" })
      .first();
    await card.getByRole("button", { name: "Details" }).click();
    if (publicScramble) {
      await expect(card).toContainText(publicScramble);
    }
    await card.getByRole("button", { name: "Race Ghost" }).click();

    await expect(racerPage.getByTestId("ghost-target-banner")).toContainText("CubeMaster");
    await racerPage.screenshot({ path: "work/phase10/ghost-arena-desktop.png" });

    await completeArenaSolve(racerPage);
    await expect(racerPage.getByTestId("ghost-outcome")).toBeVisible();
    await racerPage.screenshot({ path: "work/phase10/ghost-results-desktop.png" });

    // Race Again works
    await racerPage.getByRole("button", { name: "Race again" }).click();
    await expect(racerPage.getByTestId("ghost-target-banner")).toContainText("CubeMaster");
    await racerPage.getByRole("button", { name: "All ghosts" }).click();

    // 4. Publisher deletes their owned solve & disables future sharing
    await pubPage.getByRole("button", { name: "Compete", exact: true }).first().click();
    await pubPage.getByRole("button", { name: "Ghost Race", exact: true }).click();
    await expect(pubPage.getByTestId("community-feed")).toContainText("CubeMaster", {
      timeout: 15000,
    });
    await pubPage
      .getByRole("button", { name: "Delete published solve by CubeMaster" })
      .first()
      .click();
    await expect(
      pubPage.getByRole("button", { name: "Delete published solve by CubeMaster" }),
    ).toHaveCount(0);

    // Disable sharing -> future solve stays private
    await pubPage.getByRole("button", { name: "Settings", exact: true }).click();
    await pubPage.getByRole("switch", { name: "Share qualifying solves publicly" }).click();
    await pubPage.getByRole("button", { name: "Close settings" }).click();
    await pubPage.getByRole("button", { name: "Timer", exact: true }).first().click();
    await completeSoloSolve(pubPage);
    await pubPage.waitForTimeout(300);

    await pubPage.getByRole("button", { name: "Compete", exact: true }).first().click();
    await pubPage.getByRole("button", { name: "Ghost Race", exact: true }).click();
    await expect(pubPage.getByTestId("community-empty")).toBeVisible();
    await expect(pubPage.getByTestId("community-solve-card")).toHaveCount(0);

    // 5. My PB & History tabs work
    await pubPage.getByRole("tab", { name: "My PB" }).click();
    await expect(pubPage.getByTestId("pb-ghost-card")).toBeVisible();
    await pubPage.getByRole("tab", { name: "History" }).click();
    await expect(pubPage.getByTestId("previous-solves-list")).toBeVisible();
    await pubPage.getByTestId("previous-solves-list").getByRole("button", { name: "Race Ghost" }).first().click();
    await completeArenaSolve(pubPage);
    await expect(pubPage.getByTestId("ghost-outcome")).toBeVisible();
  } finally {
    await Promise.allSettled([publisherCtx.close(), racerCtx.close()]);
  }
});

test("handles community backend unavailability gracefully without faking solves", async ({
  page,
}) => {
  await page.route("**/api/community/solves*", (route) => route.abort());
  await page.goto("/");
  await page.getByRole("button", { name: "Compete", exact: true }).first().click();
  await page.getByRole("button", { name: "Ghost Race", exact: true }).click();
  await expect(page.getByTestId("community-unavailable")).toBeVisible({ timeout: 10000 });
  await expect(page.getByTestId("community-solve-card")).toHaveCount(0);
  // Rest of app stays functional
  await page.getByRole("button", { name: "Timer", exact: true }).first().click();
  await expect(page.locator(".timer-page")).toBeVisible();
});

test("mobile layout (360px/390px/320px), dark mode, Ghost Race on mobile, and single-row nav", async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/");

  // Complete a solo solve so PB ghost is available on mobile
  await completeSoloSolve(page);

  // Check 5-item single-row mobile nav at 360px
  await page.setViewportSize({ width: 360, height: 667 });
  const buttons = page.locator(".mobile-navigation button");
  await expect(buttons).toHaveCount(5);
  const boxes = await buttons.evaluateAll((items) =>
    items.map((e) => {
      const r = e.getBoundingClientRect();
      return { y: r.y, width: r.width, height: r.height };
    }),
  );
  expect(new Set(boxes.map((b) => b.y)).size).toBe(1);
  expect(boxes.every((b) => b.width >= 44 && b.height >= 44)).toBe(true);

  // Dark mode + 390px Challenges & Ghost Race screenshots + zero overflow
  await page.getByRole("button", { name: /Switch to dark theme/i }).click();
  await page.setViewportSize({ width: 390, height: 844 });
  await page.getByRole("button", { name: "Compete", exact: true }).first().click();
  await page
    .getByLabel("Compete sections")
    .getByRole("button", { name: "Challenges", exact: true })
    .click();
  await expect(page.getByRole("heading", { name: "Challenges" })).toBeVisible();
  await page.screenshot({ path: "work/phase10/challenges-mobile-dark.png" });
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= window.innerWidth + 1,
    ),
  ).toBe(true);

  await page.getByRole("button", { name: "Compete", exact: true }).first().click();
  await page.getByRole("button", { name: "Ghost Race", exact: true }).click();
  await page.getByRole("tab", { name: "My PB" }).click();
  await page.getByRole("button", { name: "Race My PB" }).click();
  await completeArenaSolve(page);
  await expect(page.getByTestId("ghost-outcome")).toBeVisible();
  await page.screenshot({ path: "work/phase10/ghost-mobile-dark.png" });

  // 320px narrow check
  await page.setViewportSize({ width: 320, height: 568 });
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= window.innerWidth + 1,
    ),
  ).toBe(true);
});

test("Challenges loads cleanly with pre-existing and malformed IndexedDB records without wiping valid data", async ({
  page,
}) => {
  await page.goto("/");
  await page.getByRole("button", { name: "Compete", exact: true }).first().click();
  await page
    .getByLabel("Compete sections")
    .getByRole("button", { name: "Challenges", exact: true })
    .click();
  await page.getByRole("button", { name: "Start Challenge", exact: true }).click();
  await completeArenaSolve(page);
  await page.getByRole("button", { name: "All challenges" }).click();

  // Inject one malformed record alongside the real saved challenge
  await page.evaluate(async () => {
    await new Promise<void>((resolve, reject) => {
      const req = indexedDB.open("aperm-challenges", 1);
      req.onsuccess = () => {
        const db = req.result;
        const tx = db.transaction("entries", "readwrite");
        tx.objectStore("entries").put({
          definition: { id: "corrupt-legacy-entry" },
          broken: true,
        });
        tx.oncomplete = () => resolve();
        tx.onerror = () => reject(tx.error);
      };
      req.onerror = () => reject(req.error);
    });
  });

  await page.reload();
  await expect(page.getByRole("heading", { name: "Challenges" })).toBeVisible();
  await expect(page.locator(".challenge-history-list .history-row")).toHaveCount(1);
});
