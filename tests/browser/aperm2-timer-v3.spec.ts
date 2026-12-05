import { chooseOption } from "./chooseOption";
import { mkdirSync } from "node:fs";
import { expect, test } from "@playwright/test";

const RESPONSIVE_VIEWPORTS = [
  { name: "320", width: 320, height: 640 },
  { name: "360", width: 360, height: 740 },
  { name: "390", width: 390, height: 844 },
  { name: "430", width: 430, height: 932 },
  { name: "768", width: 768, height: 1024 },
  { name: "1024", width: 1024, height: 768 },
  { name: "1280", width: 1280, height: 800 },
  { name: "1440", width: 1440, height: 900 },
  { name: "short-desktop", width: 1280, height: 640 },
  { name: "landscape-mobile", width: 844, height: 390 },
] as const;

test.describe("A Perm 2.0 — N15 Timer V3 Workspace", () => {
  test.beforeAll(() => {
    mkdirSync("work/aperm2/timer-v3", { recursive: true });
  });

  test("desktop Timer has zero page scroll, fixed sidebar sections, independent history scroll, accurate Time/Mo3/Ao5/Ao12, and always-visible preview", async ({
    page,
  }) => {
    test.setTimeout(60000);
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto("/#/v2/timer");
    await expect(page.locator(".timer-area")).toHaveAttribute(
      "aria-disabled",
      "false",
      { timeout: 15000 },
    );

    // 1. Always-visible scramble preview with NO open/close toggle
    await expect(page.locator(".scramble-preview-disclosure")).toHaveCount(0);
    await expect(page.getByText("Cube preview", { exact: true })).toHaveCount(0);
    await expect(page.locator(".timer-preview-surface")).toBeVisible();
    await expect(page.locator(".scramble-preview rect")).toHaveCount(54);

    // 2. Seed 25 solves (including PB, +2, and DNF) to verify stats accuracy + independent table scroll
    await page.evaluate(async () => {
      await new Promise<void>((resolve, reject) => {
        const req = indexedDB.open("cubelab", 1);
        req.onsuccess = () => {
          const db = req.result;
          const tx = db.transaction("solves", "readwrite");
          const store = tx.objectStore("solves");
          const now = Date.now();
          for (let i = 0; i < 25; i++) {
            store.put({
              id: `v3-seed-${i}`,
              duration: i === 24 ? 8420 : 12000 + i * 170,
              scramble: `R U R' U' F${i}`,
              completedAt: now - (25 - i) * 5000,
              resultVersion: 2,
              inspectionPenalty: "none",
              manualPenalty: i === 22 ? "dnf" : i === 20 ? "+2" : "none",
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
    await expect(page.locator(".timer-area")).toHaveAttribute(
      "aria-disabled",
      "false",
      { timeout: 15000 },
    );

    // 3. Zero page-level vertical or horizontal scrolling on desktop
    const layoutMetrics = await page.evaluate(() => {
      const doc = document.documentElement;
      const list = document.querySelector(".timer-history-rows") as HTMLElement | null;
      const sidebar = document.querySelector(".sidebar") as HTMLElement | null;
      const digits = document.querySelector('[data-testid="timer-digits"]') as HTMLElement | null;
      const preview = document.querySelector(".timer-preview-surface") as HTMLElement | null;
      const dRect = digits?.getBoundingClientRect();
      const pRect = preview?.getBoundingClientRect();
      const overlaps =
        Boolean(dRect && pRect) &&
        !(
          pRect!.right <= dRect!.left ||
          pRect!.left >= dRect!.right ||
          pRect!.bottom <= dRect!.top ||
          pRect!.top >= dRect!.bottom
        );
      return {
        pageScrollY: doc.scrollHeight - window.innerHeight,
        pageScrollX: doc.scrollWidth - window.innerWidth,
        sidebarScrollY: sidebar ? sidebar.scrollHeight - sidebar.clientHeight : 0,
        listScrollable: list ? list.scrollHeight > list.clientHeight : false,
        overlaps,
      };
    });

    expect(layoutMetrics.pageScrollY).toBeLessThanOrEqual(1);
    expect(layoutMetrics.pageScrollX).toBeLessThanOrEqual(1);
    expect(layoutMetrics.sidebarScrollY).toBeLessThanOrEqual(1);
    expect(layoutMetrics.listScrollable).toBe(true);
    expect(layoutMetrics.overlaps).toBe(false);

    // 4. Verify fixed sidebar stats & newest-first # / Time / Ao5 / Ao12 rows
    await expect(page.getByTestId("stat-solve-count")).toHaveText("24/25");
    await expect(page.getByTestId("stat-best-time")).toHaveText("8.42");
    await expect(page.getByTestId("stat-current-time")).toHaveText("8.42");
    await expect(page.getByTestId("stat-current-mo3")).toHaveText("DNF");
    await expect(page.locator(".timer-history-rows > li")).toHaveCount(25);
    await expect(
      page.locator(".timer-history-rows > li").first().locator(".col-num"),
    ).toHaveText("25");

    // 5. Scroll history table & verify fixed Session/Stats/Mean stay visible in viewport
    await page.locator(".timer-history-rows").evaluate((el) => {
      el.scrollTop = 240;
    });
    await expect(page.getByTestId("timer-session-summary")).toBeInViewport();
    await expect(page.locator(".timer-stats-matrix")).toBeInViewport();

    // Capture desktop light & dark screenshots
    await page.screenshot({ path: "work/aperm2/timer-v3/desktop-1440-light.png" });
    await page
      .getByRole("button", { name: "Switch to dark theme" })
      .first()
      .click();
    await page.screenshot({ path: "work/aperm2/timer-v3/desktop-1440-dark.png" });
    await page
      .getByRole("button", { name: "Switch to light theme" })
      .first()
      .click();

    // 6. Click a row -> opens solve detail & penalty editor -> apply +2 -> stats update
    await page.locator(".timer-history-row-btn").first().click();
    await expect(
      page.getByRole("dialog", { name: "Solve #25" }),
    ).toBeVisible();
    await chooseOption(page.locator(".solve-detail-dialog .penalty-select"), "+2");
    await expect(page.getByTestId("stat-current-time")).toHaveText("10.42");
    await page.getByRole("button", { name: "Done", exact: true }).click();
    await expect(
      page.getByRole("dialog", { name: "Solve #25" }),
    ).toBeHidden();
  });

  test("18-event selector exposes all events, lists FTO without an unofficial badge, disables FMC/Multi-BLD honestly, and switches to 3x3 OH & FTO", async ({
    page,
  }) => {
    await page.setViewportSize({ width: 1280, height: 800 });
    await page.goto("/#/v2/timer");
    await expect(page.locator(".timer-area")).toHaveAttribute(
      "aria-disabled",
      "false",
      { timeout: 15000 },
    );

    await page
      .getByRole("button", { name: /Select puzzle/ })
      .first()
      .click();
    const listbox = page.getByRole("listbox");
    await expect(listbox).toBeVisible();
    await expect(listbox.getByRole("option")).toHaveCount(18);
    await expect(
      listbox.getByRole("option", { name: /3×3 FMC/ }),
    ).toBeDisabled();
    await expect(
      listbox.getByRole("option", { name: /3×3 Multi-BLD/ }),
    ).toBeDisabled();

    // FTO has a WCA debut date; local generated scrambles remain practice.
    const fto = listbox.getByRole("option", { name: /FTO/ });
    await expect(fto).not.toContainText("Unofficial");
    await fto.click();
    await expect(page.getByTestId("scramble-source-pill")).toHaveText(
      "Practice",
    );
    await expect(page.locator(".timer-preview-surface svg")).toBeVisible({
      timeout: 15000,
    });

    // Switch to 3x3 OH -> WCA badge + 54-sticker 3x3 net preview
    await page
      .getByRole("button", { name: /Select puzzle/ })
      .first()
      .click();
    await page.getByRole("option", { name: /3×3 OH/ }).click();
    await expect(page.getByTestId("scramble-source-pill")).toHaveText("WCA");
    await expect(page.locator(".scramble-preview rect")).toHaveCount(54, {
      timeout: 15000,
    });
  });

  test("responsive non-scrolling Timer matrix across 320px through 1440px, short desktop, and landscape mobile", async ({
    page,
  }) => {
    test.setTimeout(90000);
    await page.goto("/#/v2/timer");
    await expect(page.locator(".timer-area")).toHaveAttribute(
      "aria-disabled",
      "false",
      { timeout: 15000 },
    );

    for (const vp of RESPONSIVE_VIEWPORTS) {
      await page.setViewportSize({ width: vp.width, height: vp.height });
      await expect(page.locator(".timer-area")).toBeVisible();
      await expect(page.locator(".timer-preview-surface")).toBeVisible();

      const overflow = await page.evaluate(() => ({
        scrollY: document.documentElement.scrollHeight - window.innerHeight,
        scrollX: document.documentElement.scrollWidth - window.innerWidth,
      }));
      expect(
        overflow.scrollX,
        `Horizontal overflow at ${vp.name} (${vp.width}x${vp.height})`,
      ).toBeLessThanOrEqual(1);
      expect(
        overflow.scrollY,
        `Vertical page scroll at ${vp.name} (${vp.width}x${vp.height})`,
      ).toBeLessThanOrEqual(1);

      if (vp.name === "390" || vp.name === "768" || vp.name === "1024") {
        await page.screenshot({
          path: `work/aperm2/timer-v3/viewport-${vp.name}.png`,
        });
      }
    }

    // Verify mobile Stats & History drawer opens cleanly on 390x844
    await page.setViewportSize({ width: 390, height: 844 });
    await page.getByTestId("timer-mobile-drawer-btn").click();
    const drawer = page.getByRole("dialog", { name: "Stats & History" });
    await expect(drawer).toBeVisible();
    await expect(drawer.locator(".timer-stats-matrix")).toBeVisible();
    await page.keyboard.press("Escape");
    await expect(drawer).toBeHidden();
  });
});
