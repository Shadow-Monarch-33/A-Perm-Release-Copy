import { expect, test } from "@playwright/test";

const FORBIDDEN_DOMAINS =
  /speedsolving\.com|jperm\.net|speedcubedb\.com|worldcubeassociation\.org/i;

test.describe("A Perm V3 Phase 3: editorial link removal & mobile Train layout", () => {
  test("rendered V3 Learn, Train, Settings, and V2 CaseDetail contain no editorial external links", async ({
    page,
  }) => {
    await page.setViewportSize({ width: 1280, height: 860 });

    const routes = [
      "/#/learn",
      "/#/learn/method/cfop",
      "/#/learn/oll/oll-27",
      "/#/train/recognition",
      "/#/v2/algorithms",
    ];

    for (const route of routes) {
      await page.goto(route);
      await page.waitForTimeout(300);
      // Hidden workspaces and closed dialogs stay mounted. Only check links
      // someone can actually see on the current screen.
      const hrefs = await page.locator("a[href]:visible").evaluateAll(links =>
        links.map(link => link.getAttribute("href") ?? ""),
      );
      for (const href of hrefs) {
        expect(href, `Unexpected editorial link on ${route}: ${href}`).not.toMatch(
          FORBIDDEN_DOMAINS,
        );
      }
    }

    // Settings modal check
    await page.goto("/#/solve");
    await page.getByTestId("v3-topbar-account-btn").click();
    await page.getByTestId("v3-account-menu-settings").click();
    await expect(page.getByRole("dialog")).toBeVisible();
    const settingsHrefs = await page.evaluate(() =>
      Array.from(document.querySelectorAll("[role='dialog'] a[href]")).map(
        (a) => a.getAttribute("href") ?? "",
      ),
    );
    for (const href of settingsHrefs) {
      expect(href).not.toMatch(FORBIDDEN_DOMAINS);
    }
  });

  test("Train Recognition renders cleanly on 320px narrow phone without horizontal overflow", async ({
    page,
  }) => {
    await page.setViewportSize({ width: 320, height: 680 });
    await page.goto("/#/train/recognition");
    await expect(page.getByTestId("v3-train-room-recognition")).toBeVisible({
      timeout: 15000,
    });
    const overflow = await page.evaluate(
      () => document.documentElement.scrollWidth > window.innerWidth + 1,
    );
    expect(overflow).toBe(false);
  });
});
