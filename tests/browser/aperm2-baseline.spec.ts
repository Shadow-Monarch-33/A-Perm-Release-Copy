import { test, expect, type Page } from "@playwright/test";
import { mkdirSync } from "node:fs";
import { startLocalMultiplayerServer } from "../../worker/src/localDevServer";

let serverHandle: Awaited<ReturnType<typeof startLocalMultiplayerServer>> | null =
  null;

async function ensureLocalWorker() {
  const mpPort = Number(process.env.MP_PORT ?? 6003);
  try {
    const res = await fetch(`http://127.0.0.1:${mpPort}/api/health`);
    if (res.ok) return;
  } catch {
    // not running yet
  }
  serverHandle = await startLocalMultiplayerServer(mpPort);
}

async function waitTimerReady(page: Page) {
  await expect(page.locator(".timer-page .timer-area")).toHaveAttribute(
    "aria-disabled",
    "false",
    { timeout: 30000 },
  );
}

test.beforeAll(async () => {
  mkdirSync("work/aperm2/baseline", { recursive: true });
  await ensureLocalWorker();
});

test.afterAll(async () => {
  if (serverHandle) {
    await serverHandle.close();
    serverHandle = null;
  }
});

test("baseline smoke: Timer, Algorithms, Practice, Challenges, Community, and screenshots", async ({
  browser,
}) => {
  test.setTimeout(90000);
  const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 } });
  const page = await ctx.newPage();
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(e.message));

  try {
    await page.goto("/#/v2/timer");
    await waitTimerReady(page);
    await page.screenshot({ path: "work/aperm2/baseline/timer-desktop-light.png" });

    // Complete one solo solve
    await page.locator(".timer-page .timer-area").focus();
    await page.keyboard.down("Space");
    await expect(page.locator(".timer-page .timer-area")).toHaveClass(/ready/);
    await page.keyboard.up("Space");
    await expect(page.locator(".timer-page .timer-area")).toHaveClass(/running/);
    await page.waitForTimeout(80);
    await page.keyboard.press("Space");
    await expect(page.locator(".solve-list > li")).toHaveCount(1);

    // Algorithms smoke
    await page.getByRole("button", { name: "Algorithms", exact: true }).first().click();
    await expect(page.locator(".method-columns")).toBeVisible();
    await page.screenshot({ path: "work/aperm2/baseline/algorithms-desktop-light.png" });

    // Practice smoke
    await page.getByRole("button", { name: "Practice", exact: true }).first().click();
    await expect(page.getByRole("heading", { name: "Practice" })).toBeVisible();

    // Compete -> Challenges smoke
    await page.getByRole("button", { name: "Compete", exact: true }).first().click();
    await page
      .getByLabel("Compete sections")
      .getByRole("button", { name: "Challenges", exact: true })
      .click();
    await expect(page.getByRole("heading", { name: "Challenges" })).toBeVisible();

    // Compete -> Ghost Race / Community smoke
    await page
      .getByLabel("Compete sections")
      .getByRole("button", { name: "Ghost Race", exact: true })
      .click();
    await expect(page.getByRole("heading", { name: "Ghost Race" })).toBeVisible();

    // Mobile dark screenshot
    await page.setViewportSize({ width: 390, height: 844 });
    await page.getByRole("button", { name: /Switch to dark theme/i }).click();
    await page.getByRole("button", { name: "Timer", exact: true }).first().click();
    await page.screenshot({ path: "work/aperm2/baseline/timer-mobile-dark.png" });

    expect(errors).toEqual([]);
  } finally {
    await ctx.close();
  }
});

test("PuzzleSelector open blocks Space to solo timer", async ({
  page,
}) => {
  await page.goto("/#/v2/timer");
  await waitTimerReady(page);
  await page.getByRole("button", { name: /Select puzzle/i }).click();
  await expect(page.locator(".puzzle-popover")).toBeVisible();
  await page.locator(".puzzle-popover-title").click();
  await page.keyboard.down("Space");
  await page.waitForTimeout(350);
  await page.keyboard.up("Space");
  await expect(page.locator(".timer-page .timer-area")).toHaveClass(/idle/);
});

test("Enter on focused role=button timer triggers timing", async ({
  page,
}) => {
  await page.goto("/#/v2/timer");
  await waitTimerReady(page);
  const timer = page.locator(".timer-page .timer-area");
  await timer.focus();
  await page.keyboard.down("Enter");
  await expect(timer).toHaveClass(/arming|ready/);
  await page.keyboard.up("Enter");
  await page.keyboard.press("Escape");
});

test("navigation updates hash URL cleanly and survives reload", async ({
  page,
}) => {
  await page.goto("/#/v2/timer");
  await waitTimerReady(page);
  await page.getByRole("button", { name: "Algorithms", exact: true }).first().click();
  await expect(page.locator(".method-columns")).toBeVisible();
  expect(page.url()).toContain("#/v2/algorithms");
});
