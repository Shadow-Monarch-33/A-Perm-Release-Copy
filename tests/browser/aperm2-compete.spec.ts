import { expect, test } from "@playwright/test";

test.describe("Compete: standalone Community, stale-response guard, Shared Record, and Arena Space timing", () => {
  test("out-of-order delayed Community responses never overwrite latest filter results", async ({
    page,
  }) => {
    await page.setViewportSize({ width: 1280, height: 860 });

    await page.route("**/api/community/solves**", async (route) => {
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

  test("V3 Community Highlights renders populated/empty/error states, filters, details, guarded delete, and 320px fit", async ({
    page,
  }) => {
    let mode: "populated" | "empty" | "error" = "populated";
    const now = Date.now();
    const mockSolves = [
      {
        id: "v3c1",
        displayName: "SmoothTurn101",
        eventId: "333",
        highlightType: "pb",
        effectiveMs: 9420,
        durationMs: 9420,
        inspectionPenalty: "none",
        manualPenalty: "none",
        scramble: "R U R' U' F' U F",
        publishedAt: now - 120000,
      },
      {
        id: "v3c2",
        displayName: "LookaheadFox42",
        eventId: "222",
        highlightType: "fast",
        effectiveMs: 3140,
        durationMs: 3140,
        inspectionPenalty: "none",
        manualPenalty: "none",
        scramble: "U R2 F' R U2",
        publishedAt: now - 900000,
      },
    ];

    await page.route("**/api/community/solves**", async (route) => {
      if (route.request().method() === "DELETE") {
        await route.fulfill({ json: { ok: true } });
        return;
      }
      if (mode === "error") {
        await route.fulfill({ status: 500, json: { ok: false, message: "Server unavailable" } });
        return;
      }
      if (mode === "empty") {
        await route.fulfill({ json: { ok: true, nextCursor: null, solves: [] } });
        return;
      }
      const url = new URL(route.request().url());
      const hl = url.searchParams.get("highlight");
      const ev = url.searchParams.get("event");
      const filtered = mockSolves.filter(
        (s) =>
          (!hl || hl === "all" || (hl === "pb" ? s.highlightType === "pb" : true)) &&
          (!ev || ev === "all" || s.eventId === ev),
      );
      await route.fulfill({ json: { ok: true, nextCursor: null, solves: filtered } });
    });

    await page.addInitScript(() => {
      localStorage.setItem(
        "aperm-owned-public-solves-v1",
        JSON.stringify([{ id: "v3c1", deleteToken: "tok1", publishedAt: Date.now() }]),
      );
    });

    await page.setViewportSize({ width: 1280, height: 800 });
    await page.goto("/#/race/community");
    await expect(page.getByTestId("community-solve-card")).toHaveCount(2);

    // Filter by Personal Bests
    await page.getByRole("button", { name: "Personal Bests" }).click();
    await expect(page.getByTestId("community-solve-card")).toHaveCount(1);
    await page.getByRole("button", { name: "All Highlights" }).click();
    await expect(page.getByTestId("community-solve-card")).toHaveCount(2);

    // Details disclosure + 2-step delete confirmation
    await page.getByRole("button", { name: "Details" }).first().click();
    await expect(page.locator(".community-card-detail").first()).toBeVisible();
    await page.getByRole("button", { name: "Delete published solve by SmoothTurn101" }).click();
    await expect(page.getByTestId("community-confirm-delete-btn")).toBeVisible();
    await page.getByTestId("community-confirm-delete-btn").click();
    await expect(page.getByTestId("community-solve-card")).toHaveCount(1);

    // Empty & Error states
    mode = "empty";
    await page.getByRole("button", { name: "Refresh" }).click();
    await expect(page.getByTestId("community-empty")).toBeVisible();

    mode = "error";
    await page.getByRole("button", { name: "Refresh" }).click();
    await expect(page.getByTestId("community-unavailable")).toBeVisible();

    // 320px no overflow
    mode = "populated";
    await page.setViewportSize({ width: 320, height: 640 });
    await page.getByRole("button", { name: "Try again" }).click();
    await expect(page.getByTestId("community-feed")).toBeVisible();
    const fits320 = await page.evaluate(
      () => document.documentElement.scrollWidth <= window.innerWidth,
    );
    expect(fits320).toBe(true);
  });
});
