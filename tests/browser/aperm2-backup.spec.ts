import { test, expect } from "@playwright/test";
import { readFileSync } from "node:fs";

test("export and merge-only import via Settings preserve statistics, resolve conflicts, and make zero network submissions", async ({
  page,
}) => {
  const networkCalls: string[] = [];
  page.on("request", (req) => {
    const url = req.url();
    if (url.includes("/api/")) {
      networkCalls.push(`${req.method()} ${url}`);
    }
  });

  await page.goto("/#/v2/timer");
  await expect(page.locator(".timer-page .timer-area")).toHaveAttribute(
    "aria-disabled",
    "false",
    { timeout: 30000 },
  );

  // Enable Community sharing (just to prove import NEVER publishes) + complete 1 solve
  await page.getByRole("button", { name: "Settings", exact: true }).click();
  await page.getByRole("switch", { name: "Share qualifying solves publicly" }).click();
  await page.getByRole("button", { name: "Close settings" }).click();

  // Complete a solve so stats & history are non-empty
  await page.locator(".timer-page .timer-area").focus();
  await page.keyboard.down("Space");
  await expect(page.locator(".timer-page .timer-area")).toHaveClass(/ready/);
  await page.keyboard.up("Space");
  await expect(page.locator(".timer-page .timer-area")).toHaveClass(/running/);
  await page.waitForTimeout(80);
  await page.keyboard.press("Space");
  await expect(page.locator(".solve-list > li")).toHaveCount(1);
  await page.getByRole("button", { name: "OK", exact: true }).click();
  await expect.poll(() => networkCalls.length).toBeGreaterThanOrEqual(1);

  const statsBefore = await page.locator(".timer-statistics dd").allInnerTexts();
  const networkCountBeforeBackup = networkCalls.length;

  // Export backup JSON via Settings
  await page.getByRole("button", { name: "Settings", exact: true }).click();
  const downloadPromise = page.waitForEvent("download");
  await page.getByTestId("backup-export-btn").click();
  const download = await downloadPromise;
  const path = await download.path();
  expect(path).toBeTruthy();
  const exportedRaw = readFileSync(path!, "utf8");
  const parsed = JSON.parse(exportedRaw) as {
    format: string;
    version: number;
    data: { solves: Array<{ id: string; manualPenalty?: string }> };
  };
  expect(parsed.format).toBe("aperm-backup");
  expect(parsed.version).toBe(1);
  expect(parsed.data.solves).toHaveLength(1);
  expect(exportedRaw).not.toContain("deleteToken");

  // Re-import identical backup -> already up to date, 0 conflicts
  await page.getByTestId("backup-import-input").setInputFiles({
    name: "backup.json",
    mimeType: "application/json",
    buffer: Buffer.from(exportedRaw, "utf8"),
  });
  await expect(page.getByTestId("backup-import-plan")).toBeVisible();
  await expect(page.getByTestId("backup-conflict-count")).toHaveText("0");
  await expect(page.getByTestId("backup-apply-btn")).toBeDisabled();

  // Import invalid JSON -> error before writing
  await page.getByTestId("backup-import-input").setInputFiles({
    name: "bad.json",
    mimeType: "application/json",
    buffer: Buffer.from("{not-valid", "utf8"),
  });
  await expect(page.getByTestId("backup-error")).toContainText("not valid JSON");

  // Import a backup with 1 new solve + 1 conflicting solve
  const modifiedBackup = structuredClone(parsed);
  modifiedBackup.data.solves[0].manualPenalty = "+2";
  modifiedBackup.data.solves.push({
    ...structuredClone(parsed.data.solves[0]),
    id: "imported-extra-solve",
    manualPenalty: "none",
  });

  await page.getByTestId("backup-import-input").setInputFiles({
    name: "merge.json",
    mimeType: "application/json",
    buffer: Buffer.from(JSON.stringify(modifiedBackup), "utf8"),
  });
  await expect(page.getByTestId("backup-conflict-count")).toHaveText("1");
  await expect(page.getByTestId("backup-apply-btn")).toBeDisabled();
  await page.getByLabel(/Keep local versions/i).check();
  await expect(page.getByTestId("backup-apply-btn")).toBeEnabled();
  await page.getByTestId("backup-apply-btn").click();
  await expect(page.getByTestId("backup-import-success")).toBeVisible();

  await page.getByRole("button", { name: "Close settings" }).click();
  await expect(page.locator(".solve-list > li")).toHaveCount(2);

  // Zero /api/ calls triggered by export or import!
  expect(networkCalls.slice(networkCountBeforeBackup)).toEqual([]);

  // Same-solve stats remain intact after keep-local
  const firstStatPb = statsBefore[2];
  expect(await page.locator(".timer-statistics dd").nth(2).innerText()).toBe(firstStatPb);
});
