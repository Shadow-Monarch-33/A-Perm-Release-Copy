import { expect, test, type Page } from "@playwright/test";

async function completeQuickSoloSolve(page: Page) {
  await page.evaluate(() => {
    if (document.activeElement instanceof HTMLElement) {
      document.activeElement.blur();
    }
  });
  await page.keyboard.down("Space");
  await expect(page.locator("#timer")).toHaveClass(/ready/, { timeout: 5000 });
  await page.keyboard.up("Space");
  await expect(page.locator(".timer-area.running")).toBeVisible();
  await page.waitForTimeout(80);
  await page.keyboard.press("Space");
  await expect(page.getByRole("button", { name: "OK", exact: true })).toBeVisible();
}

test.describe("Community publication orchestration & explicit failure feedback", () => {
  test("never publishes when opt-in is disabled", async ({ page }) => {
    let publishCalls = 0;
    await page.route("**/api/community/solves", (route) => {
      if (route.request().method() === "POST") publishCalls++;
      return route.fulfill({ json: { ok: true } });
    });

    await page.setViewportSize({ width: 1280, height: 860 });
    await page.goto("/#/v2/timer");
    await expect(page.locator("#timer")).toHaveAttribute("aria-disabled", "false", {
      timeout: 30000,
    });

    await completeQuickSoloSolve(page);
    await page.getByRole("button", { name: "OK", exact: true }).click();
    await page.waitForTimeout(300);

    expect(publishCalls).toBe(0);
    await expect(page.getByTestId("publication-status")).toHaveCount(0);
  });

  test("surfaces structured error and allows deliberate Retry after publish failure", async ({
    page,
  }) => {
    let postCount = 0;
    await page.route("**/api/community/solves", async (route) => {
      if (route.request().method() === "POST") {
        postCount++;
        if (postCount === 1) {
          await route.fulfill({ status: 503, body: "Service Unavailable" });
          return;
        }
        const body = route.request().postDataJSON() as Record<string, unknown>;
        await route.fulfill({
          json: {
            ok: true,
            deleteToken: "tok-123",
            solve: {
              id: "pub-retry-1",
              displayName: body.displayName ?? "RetryCuber",
              eventId: body.eventId ?? "333",
              scramble: body.scramble ?? "R U R' U'",
              durationMs: body.durationMs ?? 120,
              inspectionPenalty: body.inspectionPenalty ?? "none",
              manualPenalty: body.manualPenalty ?? "none",
              effectiveMs: body.durationMs ?? 120,
              highlightType: body.highlightType ?? "pb",
              publishedAt: Date.now(),
            },
          },
        });
        return;
      }
      await route.fulfill({ json: { ok: true, nextCursor: null, solves: [] } });
    });

    await page.setViewportSize({ width: 1280, height: 860 });
    await page.goto("/#/v2/timer");
    await expect(page.locator("#timer")).toHaveAttribute("aria-disabled", "false", {
      timeout: 30000,
    });

    await page.getByRole("button", { name: "Settings", exact: true }).first().click();
    await page.getByRole("switch", { name: "Share qualifying solves publicly" }).click();
    await expect(page.getByTestId("community-handle-value")).toHaveText(/^[A-Z][a-z]+[A-Z][a-z]+\d{3}$/);
    await page.getByTestId("reroll-community-handle").click();
    await expect(page.getByTestId("community-handle-value")).toHaveText(/^[A-Z][a-z]+[A-Z][a-z]+\d{3}$/);
    await page.getByRole("button", { name: "Close settings" }).click();

    await completeQuickSoloSolve(page);
    await page.getByRole("button", { name: "OK", exact: true }).click();

    const pubBanner = page.getByTestId("publication-status");
    await expect(pubBanner).toBeVisible({ timeout: 10000 });
    await expect(pubBanner).toContainText("HTTP 503");
    const retryBtn = page.getByRole("button", { name: "Retry publish" });
    await expect(retryBtn).toBeVisible();

    await retryBtn.click();
    await expect(pubBanner).toContainText("Shared to Community Highlights.");
    await expect(page.getByRole("button", { name: "Retry publish" })).toHaveCount(0);
    expect(postCount).toBe(2);
  });
});
