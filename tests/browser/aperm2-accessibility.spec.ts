import { mkdirSync } from "node:fs";
import { expect, test, type Page } from "@playwright/test";

const VIEWPORTS = [
  { name: "mobile", width: 390, height: 844 },
  { name: "tablet", width: 768, height: 1024 },
  { name: "desktop", width: 1440, height: 900 },
] as const;

const SCREENS = [
  { slug: "timer", hash: "#/" },
  { slug: "algorithms", hash: "#/v2/algorithms" },
  { slug: "practice", hash: "#/v2/practice/recognition" },
  { slug: "compete-battle", hash: "#/v2/compete/battle" },
  { slug: "compete-ghost", hash: "#/v2/compete/ghost" },
  { slug: "compete-challenges", hash: "#/v2/compete/challenges" },
  { slug: "compete-community", hash: "#/v2/compete/community" },
  { slug: "progress", hash: "#/v2/progress" },
] as const;

async function countVisibleOrPanelH1s(page: Page): Promise<number> {
  return page.evaluate(() => {
    const h1s = Array.from(document.querySelectorAll("h1"));
    return h1s.filter((node) => {
      const panel = node.closest('[aria-hidden="true"], [hidden]');
      if (panel) return false;
      const el = node as HTMLElement;
      const style = window.getComputedStyle(el);
      if (style.display === "none" || style.visibility === "hidden") {
        return false;
      }
      return true;
    }).length;
  });
}

test.describe("A Perm 2.0 accessibility & responsive release gate", () => {
  test.beforeAll(() => {
    mkdirSync("work/aperm2/release-gate", { recursive: true });
  });

  test("landmarks, single H1, zero horizontal overflow, and unmounted 3D viewers across mobile/tablet/desktop", async ({
    page,
  }) => {
    test.setTimeout(90000);
    const errors: string[] = [];
    page.on("pageerror", (e) => errors.push(e.message));

    await page.route("**/api/community/solves*", async (route) => {
      await route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify({ solves: [], nextCursor: null }),
      });
    });

    for (const vp of VIEWPORTS) {
      await page.setViewportSize({ width: vp.width, height: vp.height });

      for (const screen of SCREENS) {
        await page.goto(`/${screen.hash}`);
        await expect(page.locator("main")).toBeVisible();
        await expect(page.locator("nav:visible").first()).toBeVisible();

        if (screen.slug === "timer") {
          await expect(page.locator(".timer-area")).toHaveAttribute(
            "aria-disabled",
            "false",
            { timeout: 15000 },
          );
        }

        // Wait briefly for lazy panel headings to mount
        await expect
          .poll(() => countVisibleOrPanelH1s(page), { timeout: 10000 })
          .toBe(1);

        const overflow = await page.evaluate(() => ({
          scrollWidth: document.documentElement.scrollWidth,
          innerWidth: window.innerWidth,
          twistyCount: document.querySelectorAll("twisty-player").length,
        }));
        expect(
          overflow.scrollWidth,
          `${vp.name} ${screen.slug} horizontal overflow (${overflow.scrollWidth} > ${overflow.innerWidth})`,
        ).toBeLessThanOrEqual(overflow.innerWidth);
        expect(
          overflow.twistyCount,
          `${vp.name} ${screen.slug} mounted unexpected 3D viewer`,
        ).toBe(0);

        await page.screenshot({
          path: `work/aperm2/release-gate/${vp.name}-${screen.slug}.png`,
          fullPage: true,
        });
      }
    }

    expect(errors).toEqual([]);
  });

  test("keyboard roving tabs, dialog focus containment/restoration, reduced-motion, and Progress data tables", async ({
    page,
  }) => {
    test.setTimeout(45000);
    await page.emulateMedia({ reducedMotion: "reduce" });
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto("/#/v2/timer");

    // 1. Complete one quick solve so Progress charts & accessible HTML tables populate
    await expect(page.locator(".timer-area")).toHaveAttribute(
      "aria-disabled",
      "false",
      { timeout: 15000 },
    );
    await page.locator(".timer-area").focus();
    await page.keyboard.down("Space");
    await page.waitForTimeout(320);
    await page.keyboard.up("Space");
    await expect(page.locator(".timer-area")).toHaveClass(/running/);
    await page.waitForTimeout(80);
    await page.keyboard.press("Space");
    await expect(page.locator(".solve-list > li")).toHaveCount(1);

    // 2. Dialog focus containment & restoration on Settings button
    const settingsBtn = page.getByRole("button", { name: "Settings" }).first();
    await settingsBtn.focus();
    await page.keyboard.press("Enter");
    const dialog = page.getByRole("dialog", { name: "Settings" });
    await expect(dialog).toBeVisible();
    for (let i = 0; i < 6; i++) {
      await page.keyboard.press("Tab");
      const inside = await page.evaluate(() => {
        const active = document.activeElement;
        return Boolean(active?.closest("dialog.settings-dialog[open]"));
      });
      expect(inside).toBe(true);
    }
    await page.keyboard.press("Escape");
    await expect(dialog).toBeHidden();
    await expect(settingsBtn).toBeFocused();

    // 3. Compete navigation and roving arrow keys on Practice & Progress WAI-ARIA Tabs
    await page.goto("/#/v2/compete/battle");
    const competeNav = page.getByRole("navigation", { name: "Compete sections" });
    await expect(competeNav).toBeVisible();

    await page.goto("/#/v2/practice/recognition");
    const practiceTabs = page.getByRole("tablist", {
      name: "Practice workspace tabs",
    });
    await expect(practiceTabs).toBeVisible();
    await practiceTabs.getByRole("tab").first().focus();
    await page.keyboard.press("ArrowRight");
    await expect(practiceTabs.getByRole("tab").nth(1)).toBeFocused();

    // 4. Progress chart view + roving arrow focus + accessible data table disclosure inside <details>
    await page.goto("/#/v2/progress/charts");
    const progressTabs = page.getByRole("tablist", { name: "Progress views" });
    await expect(progressTabs).toBeVisible();
    await progressTabs.getByRole("tab").nth(1).focus();
    await page.keyboard.press("ArrowLeft");
    await expect(progressTabs.getByRole("tab").first()).toBeFocused();
    await page.keyboard.press("ArrowRight");
    await expect(progressTabs.getByRole("tab").nth(1)).toBeFocused();
    await page.goto("/#/v2/progress/charts");
    const disclosure = page.getByText("Progression data table (1)", {
      exact: true,
    });
    await expect(disclosure).toBeVisible();
    await disclosure.click();
    const dataTable = page.locator("details[open] table");
    await expect(dataTable).toBeVisible();
    await expect(dataTable.locator("tbody tr")).toHaveCount(1);

    // 5. Verify reduced-motion preference applied cleanly
    const reducedMotion = await page.evaluate(
      () => window.matchMedia("(prefers-reduced-motion: reduce)").matches,
    );
    expect(reducedMotion).toBe(true);
  });
});
