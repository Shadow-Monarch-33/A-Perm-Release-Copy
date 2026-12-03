import { test, expect } from "@playwright/test";

test("Roux 3D stages (FB, SB, CMLL, LSE) load accurate setups, play, reset, and switch cases cleanly", async ({
  page,
}) => {
  test.setTimeout(60000);
  await page.setViewportSize({ width: 1280, height: 800 });
  await page.goto("/#/v2/timer");

  await page.getByRole("button", { name: "Algorithms", exact: true }).first().click();
  await page.getByRole("button", { name: /^Roux\b/ }).click();

  const workspace = page.locator(".method-workspace");
  await expect(workspace).toBeVisible();

  // 1. First Block (FB) 3D demo
  await workspace.getByRole("button", { name: /1\. First Block/ }).click();
  await workspace.getByRole("button", { name: "Watch 3D Demo" }).first().click();
  const modal = page.locator(".demo-3d-modal");
  await expect(modal).toBeVisible();
  await expect(modal.locator(".viewer-status")).toContainText("Starting case", {
    timeout: 15000,
  });
  await modal.getByRole("button", { name: "Play", exact: true }).click();
  await expect(modal.locator(".viewer-status")).toContainText(
    "First Block piece solved · Right Block & U/M remain",
    { timeout: 15000 },
  );
  await modal.getByRole("button", { name: "Reset", exact: true }).click();
  await expect(modal.locator(".viewer-status")).toContainText("Starting case");
  await modal.getByRole("button", { name: "Close demo" }).click();

  // 2. Second Block (SB) 3D demo
  await workspace.getByRole("button", { name: /2\. Second Block/ }).click();
  await workspace.getByRole("button", { name: "Watch 3D Demo" }).first().click();
  await expect(modal.locator(".viewer-status")).toContainText("Starting case", {
    timeout: 15000,
  });
  await modal.getByRole("button", { name: "Play", exact: true }).click();
  await expect(modal.locator(".viewer-status")).toContainText(
    "Both Roux blocks solved · CMLL & LSE remain",
    { timeout: 15000 },
  );
  await modal.getByRole("button", { name: "Close demo" }).click();

  // 3. CMLL case detail + switching cases updates setup & completion
  await workspace.getByRole("button", { name: /3\. CMLL/ }).click();
  await workspace.locator(".cmll-card").filter({ hasText: "O1" }).first().click();
  const cmllStatus = workspace.locator(".viewer-status");
  await expect(cmllStatus).toContainText("Starting case", { timeout: 15000 });
  const o1Setup = await workspace.locator(".setup-notation").textContent();
  await workspace.getByRole("button", { name: "Play", exact: true }).click();
  await expect(cmllStatus).toContainText("Corners solved · LSE edges remain", {
    timeout: 15000,
  });
  await workspace.getByRole("button", { name: "Reset", exact: true }).click();
  await expect(cmllStatus).toContainText("Starting case");

  await workspace.getByRole("button", { name: "Back to CMLL cases" }).click();
  await workspace.locator(".cmll-card").filter({ hasText: "H1" }).first().click();
  const h1Setup = await workspace.locator(".setup-notation").textContent();
  expect(h1Setup?.trim().length).toBeGreaterThan(0);
  expect(h1Setup).not.toBe(o1Setup);
  await expect(cmllStatus).toContainText("Starting case", { timeout: 15000 });
  await workspace.getByRole("button", { name: "Back to CMLL cases" }).click();

  // 4. LSE substages (4a EO, 4b UL/UR, 4c M-slice)
  await workspace.getByRole("button", { name: /4\. Last Six Edges/ }).click();
  const lseCards = workspace.locator(".lse-grid .cross-example-card");
  await expect(lseCards).toHaveCount(4);

  // 4a Arrow
  await lseCards.nth(0).getByRole("button", { name: "Watch 3D Demo" }).click();
  await expect(modal.locator(".viewer-status")).toContainText("Starting case", {
    timeout: 15000,
  });
  await modal.getByRole("button", { name: "Play", exact: true }).click();
  await expect(modal.locator(".viewer-status")).toContainText(
    "All 6 edges oriented · UL/UR & M-slice remain",
    { timeout: 15000 },
  );
  await modal.getByRole("button", { name: "Close demo" }).click();

  // 4b UL/UR
  await lseCards.nth(2).getByRole("button", { name: "Watch 3D Demo" }).click();
  await expect(modal.locator(".viewer-status")).toContainText("Starting case", {
    timeout: 15000,
  });
  await modal.getByRole("button", { name: "Play", exact: true }).click();
  await expect(modal.locator(".viewer-status")).toContainText(
    "UL & UR placed · 4c M-slice remains",
    { timeout: 15000 },
  );
  await modal.getByRole("button", { name: "Close demo" }).click();
});
