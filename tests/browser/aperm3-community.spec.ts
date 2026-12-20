import { expect, test } from "@playwright/test";
import { startLocalMultiplayerServer } from "../../worker/src/localDevServer";

const workerPort = Number(process.env.COMMUNITY_QA_WORKER_PORT);

test("Community shows a short empty state and can race a published local fixture", async ({ page }) => {
  test.skip(!Number.isInteger(workerPort) || workerPort < 1024, "Use an isolated local Community worker.");
  const worker = await startLocalMultiplayerServer(workerPort);
  try {
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto("/#/race/community");
    const feed = page.getByRole("tabpanel", { name: "Community Highlights feed" });
    await expect(feed.getByTestId("community-empty")).toHaveText("No highlights yet.");
    await expect(page.getByText(/Browse shared guest solves|Enable Share qualifying solves publicly/)).toHaveCount(0);
    await expect(page.getByRole("button", { name: "Public sharing: Off" })).toBeVisible();
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(390);

    const scramble = "R U R' U'";
    const response = await fetch(`http://127.0.0.1:${worker.port}/api/community/solves`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        clientSolveId: "community-layout-qa",
        eventId: "333", scramble, durationMs: 15100,
        inspectionPenalty: "none", manualPenalty: "none",
        displayName: "SwiftCuber101", highlightType: "pb",
      }),
    });
    expect(response.status).toBe(201);
    await feed.getByRole("button", { name: "Refresh", exact: true }).click();
    const card = feed.getByTestId("community-solve-card");
    await expect(card).toContainText("15.10");
    await feed.getByRole("button", { name: "Personal Bests", exact: true }).click();
    await expect(card.getByTestId("highlight-badge")).toHaveText("New PB");
    await card.getByRole("button", { name: "Details", exact: true }).click();
    await expect(card.locator(".detail-scramble")).toHaveText(scramble);
    await card.getByRole("button", { name: "Race Ghost", exact: true }).click();
    await expect(page).toHaveURL(/#\/race\/ghost$/);
    await expect(page.locator(".arena-scramble-wrap .scramble-text")).toHaveText(scramble);
  } finally {
    await worker.close();
  }
});
