import { expect, test } from "@playwright/test";

test.describe("Compete: standalone Community, stale-response guard, Shared Record, and Arena Space timing", () => {
  test("out-of-order delayed Community responses never overwrite latest filter results", async ({
    page,
  }) => {
    await page.setViewportSize({ width: 1280, height: 860 });

    await page.route("**/api/community/solves*", async (route) => {
      const url = new URL(route.request().url());
      const highlight = url.searchParams.get("highlight") ?? "all";
      if (highlight === "fast") {
        await route.fulfill({
          json: {
            ok: true,
            nextCursor: null,
            solves: [
              {
                id: "fresh-fast-1",
                displayName: "FreshFastSolver",
                eventId: "333",
                scramble: "R U R' U'",
                durationMs: 7210,
                inspectionPenalty: "none",
                manualPenalty: "none",
                effectiveMs: 7210,
                highlightType: "fast",
                publishedAt: Date.now() - 5000,
              },
            ],
          },
        });
        return;
      }

      // First initial/All request resolves slowly (~550ms later) with stale data
      await new Promise((r) => setTimeout(r, 550));
      await route.fulfill({
        json: {
          ok: true,
          nextCursor: null,
          solves: [
            {
              id: "slow-stale-1",
              displayName: "SlowStaleSolver",
              eventId: "333",
              scramble: "U2 F2 L2",
              durationMs: 14200,
              inspectionPenalty: "none",
              manualPenalty: "none",
              effectiveMs: 14200,
              highlightType: "pb",
              publishedAt: Date.now() - 10000,
            },
          ],
        },
      });
    });

    await page.goto("/#/v2/compete/community");
    await expect(
      page.getByRole("heading", { name: "Community Highlights", level: 1 }),
    ).toBeVisible({ timeout: 20000 });

    // Switch filter immediately BEFORE initial slow response resolves
    await page.getByRole("button", { name: "Fast Solves" }).click();
    await expect(page.getByTestId("community-feed")).toContainText("FreshFastSolver");

    // Wait longer than the slow first request delay -> stale data must NEVER replace fresh data
    await page.waitForTimeout(750);
    await expect(page.getByTestId("community-feed")).toContainText("FreshFastSolver");
    await expect(page.getByTestId("community-feed")).not.toContainText("SlowStaleSolver");

    // Launch Ghost Race from standalone /compete/community
    await page
      .getByTestId("community-solve-card")
      .first()
      .getByRole("button", { name: "Race Ghost" })
      .click();
    await expect(page).toHaveURL(/#\/v2\/compete\/ghost$/);
    await expect(page.getByTestId("ghost-target-banner")).toContainText("FreshFastSolver");
    await expect(page.getByTestId("arena-state-pill")).toHaveText(/Reserved|Ready/);

    // Spacebar works inside Ghost Race arena despite data-timer-shortcuts="off" ancestors
    await page.keyboard.down("Space");
    await expect(page.locator(".challenge-arena .timer-area")).toHaveClass(/ready/);
    await page.keyboard.up("Space");
    await expect(page.getByTestId("arena-state-pill")).toHaveText("Running");
    await page.waitForTimeout(70);
    await page.keyboard.press("Space");
    await expect(page.getByTestId("arena-state-pill")).toHaveText("Pending confirmation");
    await page.getByRole("button", { name: "OK", exact: true }).first().click();
    await expect(page.getByTestId("arena-state-pill")).toHaveText("Completed");
  });

  test("Ghost Race exposes My PB, History, Shared Record, and Community sources cleanly", async ({
    page,
  }) => {
    await page.setViewportSize({ width: 1280, height: 860 });
    await page.route("**/api/community/solves*", (route) =>
      route.fulfill({ json: { ok: true, nextCursor: null, solves: [] } }),
    );
    await page.goto("/#/v2/compete/ghost");
    const tablist = page.getByRole("tablist", { name: "Ghost source" });
    await expect(tablist.getByRole("tab", { name: "Community" })).toBeVisible();
    await expect(tablist.getByRole("tab", { name: "My PB" })).toBeVisible();
    await expect(tablist.getByRole("tab", { name: "History" })).toBeVisible();
    await expect(tablist.getByRole("tab", { name: "Shared Record" })).toBeVisible();

    await tablist.getByRole("tab", { name: "Shared Record" }).click();
    await expect(page.getByLabel("Paste shared ghost link")).toBeVisible();
  });
});
