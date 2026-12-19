import { mkdirSync } from "node:fs";
import { expect, test, type Page } from "@playwright/test";

async function waitTimerReady(page: Page) {
  await expect(page.locator('[data-screen="timer"] #timer')).toHaveAttribute(
    "aria-disabled",
    "false",
    { timeout: 20000 },
  );
}

test.describe("A Perm 2.0 — N20 Collapsed Sidebar UX & Visual Refinement", () => {
  test.beforeAll(() => {
    mkdirSync("work/aperm2/n20", { recursive: true });
  });

  test("compact rail geometry, logo-hover expand toggle, dark/light captures, and cross-page consistency", async ({
    page,
  }) => {
    test.setTimeout(60000);
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto("/#/v2/timer");
    await waitTimerReady(page);

    // Seed a few solves so expanded Timer V3 restoration shows stats & history
    await page.evaluate(async () => {
      await new Promise<void>((resolve, reject) => {
        const req = indexedDB.open("cubelab", 1);
        req.onsuccess = () => {
          const db = req.result;
          const tx = db.transaction("solves", "readwrite");
          const store = tx.objectStore("solves");
          const now = Date.now();
          for (let i = 0; i < 6; i++) {
            store.put({
              id: `n20-seed-${i}`,
              duration: 10500 + i * 240,
              scramble: "R U R' U'",
              completedAt: now - i * 1000,
              resultVersion: 2,
              inspectionPenalty: "none",
              manualPenalty: "none",
              eventId: "333",
              sessionId: "default-333",
            });
          }
          tx.oncomplete = () => {
            db.close();
            resolve();
          };
          tx.onabort = () => reject(tx.error);
        };
      });
    });
    await page.reload();
    await waitTimerReady(page);

    await page.getByRole("button", { name: "Collapse sidebar", exact: true }).click();
    await expect(page.locator(".app-shell")).toHaveClass(/sidebar-collapsed/);
    await page.waitForTimeout(240);

    // Verify 72px compact rail, zero detached chevrons, zero duplicate expand controls
    await expect(page.locator(".collapsed-flyout-trigger")).toHaveCount(0);
    await expect(page.locator(".collapsed-nav-row")).toHaveCount(0);
    await expect(
      page.getByRole("button", { name: "Expand sidebar", exact: true }),
    ).toHaveCount(1);

    const railMetrics = await page.evaluate(() => {
      const aside = document.querySelector("aside.sidebar") as HTMLElement;
      const expandBtn = aside.querySelector(
        ".rail-logo-expand-btn",
      ) as HTMLElement;
      const navBtns = Array.from(
        aside.querySelectorAll<HTMLElement>("nav.sidebar-nav .nav-item"),
      );
      const settingsBtn = aside.querySelector(".utility-settings") as HTMLElement;
      const themeBtn = aside.querySelector(".sidebar-theme-btn") as HTMLElement;
      const all = [expandBtn, ...navBtns, settingsBtn, themeBtn];
      const asideRect = aside.getBoundingClientRect();
      return {
        railWidth: Math.round(asideRect.width),
        centers: all.map((el) => {
          const r = el.getBoundingClientRect();
          return {
            w: Math.round(r.width),
            h: Math.round(r.height),
            cx: Math.round(r.left + r.width / 2),
          };
        }),
        settingsTop: Math.round(settingsBtn.getBoundingClientRect().top),
      };
    });

    expect(railMetrics.railWidth).toBeGreaterThanOrEqual(70);
    expect(railMetrics.railWidth).toBeLessThanOrEqual(80);
    expect(railMetrics.centers).toHaveLength(7);
    const firstCx = railMetrics.centers[0].cx;
    for (const box of railMetrics.centers) {
      expect(box.w).toBe(40);
      expect(box.h).toBe(40);
      expect(Math.abs(box.cx - firstCx)).toBeLessThanOrEqual(1);
    }

    // Light mode screenshot on collapsed rail
    await page.screenshot({
      path: "work/aperm2/n20/collapsed-rail-light.png",
      animations: "disabled",
    });

    // Logo hover/focus morphs seamlessly to Expand sidebar icon + tooltip, zero shift
    const logoExpandBtn = page.getByRole("button", {
      name: "Expand sidebar",
      exact: true,
    });
    const logoLayer = logoExpandBtn.locator(".rail-logo-layer");
    const expandLayer = logoExpandBtn.locator(".rail-expand-layer");
    await expect(logoLayer).toHaveCSS("opacity", "1");
    await expect(expandLayer).toHaveCSS("opacity", "0");

    await logoExpandBtn.hover();
    await page.waitForTimeout(200);
    await expect(expandLayer).toHaveCSS("opacity", "1");
    await expect(logoLayer).toHaveCSS("opacity", "0");
    await expect(
      page.getByRole("tooltip"),
    ).toHaveText("Expand sidebar");

    // Hover leave restores A Perm logo cleanly
    await page.mouse.move(500, 300);
    await page.waitForTimeout(200);
    await expect(logoLayer).toHaveCSS("opacity", "1");
    await expect(page.getByRole("tooltip")).toHaveCount(0);

    // Keyboard focus via Shift+Tab also reveals Expand sidebar icon + tooltip
    await page.locator("aside.sidebar nav.sidebar-nav .nav-item").first().focus();
    await page.keyboard.press("Shift+Tab");
    await expect(logoExpandBtn).toBeFocused();
    await page.waitForTimeout(200);
    await expect(expandLayer).toHaveCSS("opacity", "1");
    await expect(page.getByRole("tooltip")).toHaveText("Expand sidebar");
    await logoExpandBtn.blur();

    // Collapsed rail stays identical across all 4 destinations (same footer Y & button positions)
    for (const label of ["Practice", "Compete", "Progress", "Timer"]) {
      await page
        .locator("aside.sidebar nav.sidebar-nav")
        .getByRole("button", { name: label, exact: true })
        .click();
      const footerTop = await page
        .locator("aside.sidebar .utility-settings")
        .evaluate((el) => Math.round(el.getBoundingClientRect().top));
      expect(Math.abs(footerTop - railMetrics.settingsTop)).toBeLessThanOrEqual(1);
    }

    // Dark mode screenshot + collapse-state reload persistence
    await page.locator(".theme-toggle").click();
    await page.waitForTimeout(240);
    await page.screenshot({
      path: "work/aperm2/n20/collapsed-rail-dark.png",
      animations: "disabled",
    });
    await page.reload();
    await waitTimerReady(page);
    await expect(page.locator(".app-shell")).toHaveClass(/sidebar-collapsed/);

    // Spacebar works on Timer right after hovering & leaving rail without focus theft
    const practiceTrigger = page
      .locator("aside.sidebar nav.sidebar-nav")
      .getByRole("button", { name: "Practice", exact: true });
    await practiceTrigger.hover();
    await expect(
      page.getByRole("dialog", { name: "Practice subnavigation" }),
    ).toBeVisible();
    await page.mouse.move(700, 450);
    await expect(
      page.getByRole("dialog", { name: "Practice subnavigation" }),
    ).toBeHidden();

    const timer = page.locator('[data-screen="timer"] #timer');
    await timer.focus();
    await page.keyboard.down("Space");
    await expect(timer).toHaveClass(/ready/);
    await page.keyboard.up("Space");
    await expect(timer).toHaveClass(/running/);
    // While timing, rail icons & expand control respect lock (nav buttons disabled)
    await expect(practiceTrigger).toBeDisabled();
    await page.waitForTimeout(50);
    await page.keyboard.press("Space");
    await expect(timer).toHaveClass(/stopped/);

    // Expand via logo-hover button -> restores full N19 sidebar, Timer V3 stats & zero page scroll
    await logoExpandBtn.click();
    await page.waitForTimeout(260);
    await expect(page.locator(".app-shell")).not.toHaveClass(/sidebar-collapsed/);
    await expect(page.locator(".sidebar-timer-workbench")).toBeVisible();
    await page.screenshot({
      path: "work/aperm2/n20/expanded-sidebar-restored.png",
      animations: "disabled",
    });
  });

  test("hover bridge, flyout switching, Practice/Compete captures, keyboard ArrowRight/Escape/ArrowLeft, touch, and Back/Forward", async ({
    page,
  }) => {
    test.setTimeout(60000);
    await page.setViewportSize({ width: 1280, height: 800 });
    await page.route("**/api/community/solves*", (route) =>
      route.fulfill({ json: { ok: true, nextCursor: null, solves: [] } }),
    );
    await page.goto("/#/v2/practice/recall");
    await expect(
      page.getByRole("heading").first(),
    ).toBeVisible({ timeout: 20000 });

    await page.getByRole("button", { name: "Collapse sidebar", exact: true }).click();
    await page.waitForTimeout(240);
    const nav = page.locator("aside.sidebar nav.sidebar-nav");

    // Hover Practice -> flyout opens cleanly with active highlight
    const practiceTrigger = nav.getByRole("button", { name: "Practice", exact: true });
    await practiceTrigger.hover();
    const recallFlyout = page.getByRole("dialog", {
      name: "Practice subnavigation",
    });
    await expect(recallFlyout).toBeVisible();
    // Tooltip must never appear while a flyout is open
    await expect(page.getByRole("tooltip")).toHaveCount(0);

    // Move pointer into flyout -> remains open across the 10px bridge
    const recognitionBtn = recallFlyout.getByRole("button", { name: "Recognition", exact: true });
    await recognitionBtn.hover();
    await page.waitForTimeout(240);
    await expect(recallFlyout).toBeVisible();
    await expect(
      recallFlyout.getByRole("button", { name: "Algorithm Recall", exact: true }),
    ).toHaveAttribute("aria-current", "page");

    await page.screenshot({
      path: "work/aperm2/n20/collapsed-practice-flyout.png",
      animations: "disabled",
    });

    // Verify viewport-edge clamping on short desktop height (1280x640)
    await page.setViewportSize({ width: 1280, height: 640 });
    await practiceTrigger.hover();
    await expect(recallFlyout).toBeVisible();
    const flyoutBox = (await recallFlyout.boundingBox())!;
    expect(flyoutBox.x).toBeGreaterThanOrEqual(72);
    expect(flyoutBox.y).toBeGreaterThanOrEqual(6);
    expect(flyoutBox.x + flyoutBox.width).toBeLessThanOrEqual(1280);
    expect(flyoutBox.y + flyoutBox.height).toBeLessThanOrEqual(640);

    // Hover down to Compete -> replaces previous flyout smoothly (only 1 open at a time)
    await page.setViewportSize({ width: 1280, height: 800 });
    await nav.getByRole("button", { name: "Compete", exact: true }).hover();
    const competeFlyout = page.getByRole("dialog", {
      name: "Compete subnavigation",
    });
    await expect(competeFlyout).toBeVisible();
    await expect(recallFlyout).toBeHidden();

    // Capture Compete flyout screenshot in dark theme
    await page.locator(".theme-toggle").click();
    await page.waitForTimeout(220);
    await nav.getByRole("button", { name: "Compete", exact: true }).hover();
    await expect(competeFlyout).toBeVisible();
    await page.screenshot({
      path: "work/aperm2/n20/collapsed-compete-flyout.png",
      animations: "disabled",
    });

    // Click Ghost Race inside flyout -> navigates directly & Back/Forward preserves active state
    await competeFlyout
      .getByRole("button", { name: "Ghost Race", exact: true })
      .click();
    await expect(page).toHaveURL(/#\/v2\/compete\/ghost/);
    await expect(
      page.getByRole("tablist", { name: "Ghost source" }),
    ).toBeVisible({ timeout: 15000 });
    await page.goBack();
    await expect(page).toHaveURL(/#\/v2\/practice\/recall/);

    // Keyboard-only flyout flow: Focus Practice -> ArrowRight -> Escape -> Focus Progress -> ArrowRight -> ArrowLeft
    const practiceBtn = nav.getByRole("button", { name: "Practice", exact: true });
    await practiceBtn.focus();
    await page.keyboard.press("ArrowRight");
    const practiceFlyout = page.getByRole("dialog", {
      name: "Practice subnavigation",
    });
    await expect(practiceFlyout).toBeVisible();
    await page.keyboard.press("Escape");
    await expect(practiceFlyout).toBeHidden();
    await expect(practiceBtn).toBeFocused();

    const progressBtn = nav.getByRole("button", { name: "Progress", exact: true });
    await progressBtn.focus();
    await page.keyboard.press("ArrowRight");
    const progressFlyout = page.getByRole("dialog", {
      name: "Progress subnavigation",
    });
    await expect(progressFlyout).toBeVisible();
    await page.keyboard.press("ArrowLeft");
    await expect(progressFlyout).toBeHidden();
    await expect(progressBtn).toBeFocused();

    // Non-hover touch flow on Progress icon: first touch tap opens flyout without navigating; second navigates
    await page.evaluate(() => {
      const btn = document.querySelector(
        'aside.sidebar nav.sidebar-nav button[aria-label="Progress"]',
      ) as HTMLButtonElement;
      btn.dispatchEvent(
        new PointerEvent("pointerdown", { bubbles: true, pointerType: "touch" }),
      );
      btn.click();
    });
    await expect(progressFlyout).toBeVisible();
    await expect(page).toHaveURL(/#\/v2\/practice\/recall/);
    await page.evaluate(() => {
      const btn = document.querySelector(
        'aside.sidebar nav.sidebar-nav button[aria-label="Progress"]',
      ) as HTMLButtonElement;
      btn.dispatchEvent(
        new PointerEvent("pointerdown", { bubbles: true, pointerType: "touch" }),
      );
      btn.click();
    });
    await expect(progressFlyout).toBeHidden();
    await expect(page).toHaveURL(/#\/v2\/progress$/);

    // Navigation guard during active Challenge attempt blocks expandable flyouts
    await nav.getByRole("button", { name: "Compete", exact: true }).hover();
    await expect(competeFlyout).toBeVisible();
    await competeFlyout
      .getByRole("button", { name: "Challenges", exact: true })
      .click();
    await page.getByRole("button", { name: "Start Challenge", exact: true }).click();
    const arenaTimer = page.locator(".challenge-arena .timer-area");
    await expect(arenaTimer).toBeVisible({ timeout: 15000 });
    await page.keyboard.down("Space");
    await expect(arenaTimer).toHaveClass(/ready/);
    await page.keyboard.up("Space");
    await expect(page.getByTestId("arena-state-pill")).toHaveText("Running");
    await expect(practiceBtn).toBeDisabled();
    await page.keyboard.press("Space");
    await page.getByRole("button", { name: "OK", exact: true }).first().click();

    // Responsive check at 768px (tablet topbar), 1024px, 1280px, 1440px -> zero horizontal overflow
    for (const vp of [
      { width: 768, height: 900 },
      { width: 1024, height: 768 },
      { width: 1280, height: 640 },
      { width: 1440, height: 900 },
    ]) {
      await page.setViewportSize(vp);
      const scrollX = await page.evaluate(
        () => document.documentElement.scrollWidth - window.innerWidth,
      );
      expect(scrollX).toBeLessThanOrEqual(1);
    }
  });
});
