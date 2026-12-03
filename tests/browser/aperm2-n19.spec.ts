import { mkdirSync } from "node:fs";
import { expect, test } from "@playwright/test";

test.describe("A Perm 2.0 — N19 Critical UX Corrections & Expandable Navigation", () => {
  test.beforeAll(() => {
    mkdirSync("work/aperm2/n19", { recursive: true });
  });

  test("1-3 & 10-13: Unclipped portal session selector, boundary flipping, keyboard restoration, simplified confirmations, real session deletion, and clean Import Scrambles modal", async ({
    page,
  }) => {
    test.setTimeout(60000);
    await page.setViewportSize({ width: 1280, height: 800 });
    await page.goto("/#/v2/timer");
    const timer = page.locator("#timer");
    await expect(timer).toHaveAttribute("aria-disabled", "false", {
      timeout: 20000,
    });

    // Switch to dark theme to capture & verify clarity in dark theme too
    await page.locator(".theme-toggle").click();

    // Open session selector -> must NOT be clipped by sidebar boundaries!
    const sessionTrigger = page.getByRole("button", {
      name: /Select session \(recording\)/i,
    });
    await sessionTrigger.click();
    const sessionPopover = page.getByRole("dialog", {
      name: /recording sessions/i,
    });
    await expect(sessionPopover).toBeVisible();
    await expect(timer).toHaveAttribute("aria-disabled", "true");

    const popBox = (await sessionPopover.boundingBox())!;
    const inputBox = (await sessionPopover
      .getByPlaceholder("New session name…")
      .boundingBox())!;
    const createBtnBox = (await sessionPopover
      .getByRole("button", { name: "Create", exact: true })
      .boundingBox())!;
    expect(popBox.x).toBeGreaterThanOrEqual(4);
    expect(popBox.y).toBeGreaterThanOrEqual(4);
    expect(popBox.x + popBox.width).toBeLessThanOrEqual(1280);
    expect(popBox.y + popBox.height).toBeLessThanOrEqual(800);
    // Input + Create button completely inside popup and unclipped
    expect(inputBox.x + inputBox.width).toBeLessThanOrEqual(
      popBox.x + popBox.width + 1,
    );
    expect(createBtnBox.x + createBtnBox.width).toBeLessThanOrEqual(
      popBox.x + popBox.width + 1,
    );

    await page.screenshot({
      path: "work/aperm2/n19/timer-session-selector-open.png",
    });

    // Create a custom session & close with Escape -> restores focus to trigger without arming timer
    await sessionPopover.getByPlaceholder("New session name…").fill("OH Practice");
    await sessionPopover
      .getByRole("button", { name: "Create", exact: true })
      .click();
    await expect(sessionTrigger).toContainText("OH Practice");
    await page.keyboard.press("Escape");
    await expect(sessionPopover).toBeHidden();
    await expect(sessionTrigger).toBeFocused();
    await expect(timer).toHaveAttribute("aria-disabled", "false");

    // Re-open on a short viewport (1280x500) near bottom boundary -> stays completely inside viewport
    await page.setViewportSize({ width: 1280, height: 500 });
    await sessionTrigger.click();
    await expect(sessionPopover).toBeVisible();
    const shortBox = (await sessionPopover.boundingBox())!;
    expect(shortBox.y).toBeGreaterThanOrEqual(4);
    expect(shortBox.y + shortBox.height).toBeLessThanOrEqual(500);

    // Trigger real Session Deletion for "OH Practice"
    await sessionPopover
      .getByRole("button", { name: "Delete OH Practice", exact: true })
      .click();
    const deleteSessionDialog = page.getByRole("dialog", {
      name: "Delete session?",
    });
    await expect(deleteSessionDialog).toBeVisible();
    await expect(deleteSessionDialog).toContainText(
      "Delete ‘OH Practice’ and its saved solves? This cannot be undone.",
    );
    await expect(
      deleteSessionDialog.getByRole("button", { name: "Cancel", exact: true }),
    ).toBeVisible();
    await page.screenshot({
      path: "work/aperm2/n19/destructive-confirmation.png",
      animations: "disabled",
    });
    await deleteSessionDialog
      .getByRole("button", { name: "Delete session", exact: true })
      .click();
    await expect(deleteSessionDialog).toBeHidden();
    await expect(sessionTrigger).toContainText("Main Session");

    // Record a solve in Main Session & verify "Clear session solves?" confirmation
    await page.setViewportSize({ width: 1280, height: 800 });
    await timer.focus();
    await page.keyboard.down("Space");
    await expect(timer).toHaveClass(/ready/);
    await page.keyboard.up("Space");
    await expect(timer).toHaveClass(/running/);
    await page.waitForTimeout(60);
    await page.keyboard.press("Space");
    await expect(page.locator(".timer-history-rows > li")).toHaveCount(1);

    await page
      .getByRole("button", { name: "Clear session solves", exact: true })
      .click();
    const clearDialog = page.getByRole("dialog", {
      name: "Clear session solves?",
    });
    await expect(clearDialog).toBeVisible();
    await expect(clearDialog).toContainText(
      "Delete all solves in ‘Main Session’? This cannot be undone.",
    );
    await clearDialog
      .getByRole("button", { name: "Clear solves", exact: true })
      .click();
    await expect(page.locator(".timer-history-rows > li")).toHaveCount(0);
    await expect(sessionTrigger).toContainText("Main Session"); // Session still exists!

    // Verify WCA audit / provenance verbose UI is gone while official import works
    await page
      .getByRole("button", { name: "Scramble options", exact: true })
      .click();
    const importDialog = page.getByRole("dialog", { name: "Import Scrambles" });
    await expect(importDialog).toBeVisible();
    await expect(
      importDialog.getByText(/WCA Audit|Kociemba|TNoodle-WCA|Min Solution Depth/i),
    ).toHaveCount(0);
    await importDialog
      .locator(".scramble-import-textarea")
      .fill("1. R U R' U' F2 D'\n2. F2 U2 L2 R2 B2");
    await importDialog
      .getByRole("button", { name: "Import Scrambles", exact: true })
      .click();
    await expect(importDialog).toContainText("Scramble 1 of 2");
    await expect(importDialog.locator(".queue-badge.current")).toHaveText("Active");
    await expect(importDialog.locator(".queue-badge.next")).toHaveText("Next");
    await importDialog
      .getByRole("button", { name: "Clear official queue", exact: true })
      .click();
    await page.keyboard.press("Escape");
    await expect(importDialog).toBeHidden();
  });

  test("4-9: Unified vertical sidebar consistency, non-scrolling Timer V3 table, and crisp horizontal Settings switches", async ({
    page,
  }) => {
    test.setTimeout(60000);
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto("/#/v2/timer");
    await expect(page.locator("#timer")).toHaveAttribute("aria-disabled", "false", {
      timeout: 20000,
    });

    // Seed 24 solves so history table scrolls inside unified vertical sidebar
    await page.evaluate(async () => {
      await new Promise<void>((resolve, reject) => {
        const req = indexedDB.open("cubelab", 1);
        req.onsuccess = () => {
          const db = req.result;
          const tx = db.transaction("solves", "readwrite");
          const store = tx.objectStore("solves");
          const now = Date.now();
          for (let i = 0; i < 24; i++) {
            store.put({
              id: `n19-seed-${i}`,
              duration: 11200 + i * 110,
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
    await expect(page.locator("#timer")).toHaveAttribute("aria-disabled", "false", {
      timeout: 20000,
    });

    const timerSidebarBox = (await page.locator("aside.sidebar").boundingBox())!;
    const timerNavBox = (await page
      .locator("aside.sidebar .sidebar-nav")
      .boundingBox())!;
    await page.screenshot({
      path: "work/aperm2/n19/timer-unified-sidebar-light.png",
    });

    // Only solve history scrolls vertically on Timer; sidebar container itself does not scroll
    const timerScrollStats = await page.evaluate(() => {
      const doc = document.documentElement;
      const sidebar = document.querySelector("aside.sidebar") as HTMLElement;
      const rows = document.querySelector(".timer-history-rows") as HTMLElement;
      return {
        pageScrollY: doc.scrollHeight - window.innerHeight,
        sidebarOverflow: sidebar.scrollHeight - sidebar.clientHeight,
        rowsScrollable: rows.scrollHeight > rows.clientHeight,
      };
    });
    expect(timerScrollStats.pageScrollY).toBeLessThanOrEqual(1);
    expect(timerScrollStats.sidebarOverflow).toBeLessThanOrEqual(1);
    expect(timerScrollStats.rowsScrollable).toBe(true);

    // Check dark theme screenshot on Timer after color transition settles
    await page.locator(".theme-toggle").click();
    await page.waitForTimeout(250);
    await page.screenshot({
      path: "work/aperm2/n19/timer-unified-sidebar-dark.png",
      animations: "disabled",
    });

    // Verify unified vertical sidebar geometry matches identically when switching to Algorithms
    await page
      .locator(".sidebar-nav")
      .getByRole("button", { name: "Algorithms", exact: true })
      .click();
    await expect(page).toHaveURL(/#\/v2\/algorithms/);
    await expect(
      page.getByRole("heading", { name: "Algorithms", level: 1 }),
    ).toBeVisible({ timeout: 20000 });
    const algSidebarBox = (await page.locator("aside.sidebar").boundingBox())!;
    const algNavBox = (await page
      .locator("aside.sidebar .sidebar-nav")
      .boundingBox())!;
    expect(Math.abs(algSidebarBox.width - timerSidebarBox.width)).toBeLessThanOrEqual(1);
    expect(Math.abs(algNavBox.x - timerNavBox.x)).toBeLessThanOrEqual(2);
    expect(Math.abs(algNavBox.y - timerNavBox.y)).toBeLessThanOrEqual(2);

    // Open Settings & inspect switch geometry (must be crisp horizontal pill, NEVER a 44x44 circle!)
    await page
      .locator(".sidebar-footer")
      .getByRole("button", { name: "Settings", exact: true })
      .click();
    const settingsDialog = page.getByRole("dialog", { name: "Settings" });
    await expect(settingsDialog).toBeVisible();

    const switches = await settingsDialog.getByRole("switch").evaluateAll((els) =>
      els.map((el) => {
        const r = el.getBoundingClientRect();
        const thumb = el.querySelector(".ui-switch-thumb")!.getBoundingClientRect();
        return {
          width: Math.round(r.width),
          height: Math.round(r.height),
          thumbWidth: Math.round(thumb.width),
          thumbHeight: Math.round(thumb.height),
          checked: el.getAttribute("aria-checked"),
        };
      }),
    );
    expect(switches.length).toBeGreaterThanOrEqual(5);
    for (const sw of switches) {
      expect(sw.width).toBeGreaterThan(sw.height);
      expect(sw.height).toBeLessThanOrEqual(28);
      expect(sw.thumbWidth).toBeLessThanOrEqual(20);
      expect(sw.thumbHeight).toBe(sw.thumbWidth);
    }

    await page.screenshot({
      path: "work/aperm2/n19/settings-toggles-fixed.png",
      animations: "disabled",
    });

    // Toggle Hide running time switch -> persists across reload
    const hideRunningSwitch = settingsDialog.getByRole("switch", {
      name: "Hide running time",
    });
    await expect(hideRunningSwitch).toHaveAttribute("aria-checked", "false");
    await hideRunningSwitch.click();
    await expect(hideRunningSwitch).toHaveAttribute("aria-checked", "true");
    await page.keyboard.press("Escape");
    await page.reload();
    await page
      .locator(".sidebar-footer")
      .getByRole("button", { name: "Settings", exact: true })
      .click();
    await expect(
      page.getByRole("switch", { name: "Hide running time" }),
    ).toHaveAttribute("aria-checked", "true");
  });

  test("14-21: Expandable CFOP/Roux/ZZ/Practice/Compete/Progress navigation tree, ancestor highlight, Back/Forward, collapsed flyout, mobile drawer, and guards", async ({
    page,
  }) => {
    test.setTimeout(60000);
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto("/#/v2/timer");
    const nav = page.locator("aside.sidebar nav.sidebar-nav");
    await expect(page.locator("#timer")).toHaveAttribute("aria-disabled", "false", {
      timeout: 20000,
    });

    // Expanding Algorithms -> CFOP chevron from Timer peeks tree WITHOUT navigating away
    await nav.getByRole("button", { name: "Expand Algorithms", exact: true }).click();
    await nav.getByRole("button", { name: "Expand CFOP", exact: true }).click();
    await expect(page).toHaveURL(/:\d+\/?(#\/(v2\/)?(timer)?)?$/);

    // Clicking Algorithms item navigates & auto-reveals Algorithms section cleanly
    await nav.getByRole("button", { name: "Algorithms", exact: true }).click();
    await expect(page).toHaveURL(/#\/v2\/algorithms$/);
    await expect(
      page.getByRole("heading", { name: "Algorithms", level: 1 }),
    ).toBeVisible({ timeout: 20000 });
    await nav.getByRole("button", { name: "Expand CFOP", exact: true }).click();
    await expect(page).toHaveURL(/#\/v2\/algorithms$/);
    await page.screenshot({
      path: "work/aperm2/n19/algorithms-cfop-expanded.png",
      animations: "disabled",
    });

    // Clicking OLL stage navigates directly to /#/v2/algorithms/cfop/oll and highlights CFOP + Algorithms ancestors
    await nav.getByRole("button", { name: "OLL", exact: true }).click();
    await expect(page).toHaveURL(/#\/v2\/algorithms\/cfop\/oll/);
    await expect(
      nav.getByRole("button", { name: "OLL", exact: true }),
    ).toHaveAttribute("aria-current", "page");
    await expect(
      nav.getByRole("button", { name: "CFOP", exact: true }),
    ).toHaveClass(/is-ancestor/);
    await expect(
      nav.getByRole("button", { name: "Algorithms", exact: true }),
    ).toHaveClass(/is-ancestor/);

    // Direct URL visit auto-reveals Roux -> CMLL
    await page.goto("/#/v2/algorithms/roux/cmll");
    await expect(
      nav.getByRole("button", { name: "CMLL", exact: true }),
    ).toBeVisible({ timeout: 15000 });
    await expect(
      nav.getByRole("button", { name: "CMLL", exact: true }),
    ).toHaveAttribute("aria-current", "page");
    await expect(
      nav.getByRole("button", { name: "Roux", exact: true }),
    ).toHaveClass(/is-ancestor/);
    await expect(page.getByRole("heading").first()).toBeVisible({ timeout: 15000 });
    await page.screenshot({
      path: "work/aperm2/n19/algorithms-roux-cmll-selected.png",
      animations: "disabled",
    });

    // Browser Back/Forward restores OLL then CMLL cleanly
    await page.goBack();
    await expect(page).toHaveURL(/#\/v2\/algorithms\/cfop\/oll/);
    await page.goForward();
    await expect(page).toHaveURL(/#\/v2\/algorithms\/roux\/cmll/);

    // Practice & Compete subnavigation via expandable sidebar
    await nav.getByRole("button", { name: "Expand Practice", exact: true }).click();
    await nav.getByRole("button", { name: "Algorithm Recall", exact: true }).click();
    await expect(page).toHaveURL(/#\/v2\/practice\/recall/);

    await nav.getByRole("button", { name: "Expand Compete", exact: true }).click();
    await page.route("**/api/community/solves*", (route) =>
      route.fulfill({ json: { ok: true, nextCursor: null, solves: [] } }),
    );
    await nav.getByRole("button", { name: "Ghost Race", exact: true }).click();
    await expect(page).toHaveURL(/#\/v2\/compete\/ghost/);
    await expect(
      page.getByRole("tablist", { name: "Ghost source" }),
    ).toBeVisible({ timeout: 15000 });
    await page.screenshot({
      path: "work/aperm2/n19/practice-compete-subnav.png",
      animations: "disabled",
    });

    await nav.getByRole("button", { name: "Expand Progress", exact: true }).click();
    await nav.getByRole("button", { name: "Sessions", exact: true }).click();
    await expect(page).toHaveURL(/#\/v2\/progress\/sessions/);

    // Collapsed sidebar hides nested DOM items (zero invisible focusables) & offers accessible ArrowRight flyout
    await page.getByRole("button", { name: "Collapse sidebar", exact: true }).click();
    await expect(nav.getByRole("button", { name: "CMLL", exact: true })).toHaveCount(0);
    await nav.getByRole("button", { name: "Algorithms", exact: true }).focus();
    await page.keyboard.press("ArrowRight");
    const flyout = page.getByRole("dialog", { name: "Algorithms subnavigation" });
    await expect(flyout).toBeVisible();
    await flyout.getByRole("button", { name: "PLL", exact: true }).click();
    await expect(page).toHaveURL(/#\/v2\/algorithms\/cfop\/pll/);
    await page.getByRole("button", { name: "Expand sidebar", exact: true }).click();

    // Navigation guard during active Challenge Sprint timing locks expandable sidebar & blocks Back without modal
    await nav.getByRole("button", { name: "Challenges", exact: true }).click();
    await expect(page).toHaveURL(/#\/v2\/compete\/challenges/);
    await page.getByRole("button", { name: "Start Challenge", exact: true }).click();
    const arenaTimer = page.locator(".challenge-arena .timer-area");
    await expect(arenaTimer).toBeVisible({ timeout: 15000 });
    await page.keyboard.down("Space");
    await expect(arenaTimer).toHaveClass(/ready/);
    await page.keyboard.up("Space");
    await expect(page.getByTestId("arena-state-pill")).toHaveText("Running");

    await expect(page.locator(".navigation-lock")).toContainText(
      "Finish or cancel the attempt to switch sections.",
    );
    await expect(
      nav.getByRole("button", { name: "Algorithms", exact: true }),
    ).toBeDisabled();
    await expect(
      nav.getByRole("button", { name: "PLL", exact: true }),
    ).toBeDisabled();

    await page.goBack();
    await expect(page).toHaveURL(/#\/v2\/compete\/challenges/);
    await expect(page.getByTestId("arena-state-pill")).toHaveText("Running");

    await page.keyboard.press("Space");
    await expect(page.getByTestId("arena-state-pill")).toHaveText(
      "Pending confirmation",
    );
    await page.getByRole("button", { name: "OK", exact: true }).first().click();
    await expect(page.getByTestId("arena-state-pill")).toHaveText(/Reserved|Completed/);
    await expect(
      nav.getByRole("button", { name: "Algorithms", exact: true }),
    ).toBeEnabled();

    // Return to Timer & verify responsive widths at 320px, 390px, 768px, 1024px
    await nav.getByRole("button", { name: "Timer", exact: true }).click();
    for (const width of [320, 390, 768, 1024]) {
      await page.setViewportSize({ width, height: 740 });
      await expect(page.locator('[data-screen="timer"] #timer')).toBeVisible();
      const scrollX = await page.evaluate(
        () => document.documentElement.scrollWidth - window.innerWidth,
      );
      expect(scrollX).toBeLessThanOrEqual(1);
    }

    await page.setViewportSize({ width: 390, height: 844 });
    await page.getByRole("button", { name: "Open navigation menu", exact: true }).click();
    const mobileDrawer = page.getByRole("dialog", { name: "Navigation" });
    await expect(mobileDrawer).toBeVisible();
    await mobileDrawer
      .getByRole("button", { name: "Collapse Practice", exact: true })
      .click();
    await expect(
      mobileDrawer.getByRole("button", { name: "Execution", exact: true }),
    ).toHaveCount(0);
    await mobileDrawer
      .getByRole("button", { name: "Expand Practice", exact: true })
      .click();
    await mobileDrawer.getByRole("button", { name: "Execution", exact: true }).click();
    await expect(page).toHaveURL(/#\/v2\/practice\/execution/);
    await expect(mobileDrawer).toBeHidden();
  });
});
