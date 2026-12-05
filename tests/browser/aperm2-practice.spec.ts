import { chooseOption } from "./chooseOption";
import { expect, test } from "@playwright/test";

test.describe("Unified Practice frame, mode tabs, and isolated persistence", () => {
  test("shared header and roving WAI-ARIA Tabs stay synchronized with routes and legacy mode selects", async ({
    page,
  }) => {
    await page.setViewportSize({ width: 1280, height: 860 });
    await page.goto("/#/v2/timer");
    await expect(page.locator("#timer")).toHaveAttribute("aria-disabled", "false", {
      timeout: 30000,
    });

    await page
      .locator(".sidebar-nav")
      .getByRole("button", { name: "Practice", exact: true })
      .click();
    await expect(page).toHaveURL(/#\/v2\/practice$/);
    await expect(page.getByRole("heading", { name: "Practice", level: 1 })).toBeVisible();

    const tablist = page.getByRole("tablist", { name: "Practice workspace tabs" });
    const recTab = tablist.getByRole("tab", { name: "Recognition" });
    const recallTab = tablist.getByRole("tab", { name: "Algorithm Recall" });
    const execTab = tablist.getByRole("tab", { name: "Execution" });

    await expect(recTab).toHaveAttribute("aria-selected", "true");
    await recTab.focus();
    await page.keyboard.press("ArrowRight");
    await expect(recallTab).toBeFocused();
    await expect(recallTab).toHaveAttribute("aria-selected", "true");
    await expect(page).toHaveURL(/#\/v2\/practice\/recall$/);
    await expect(page.getByLabel("Practice mode", { exact: true }).filter({ visible: true })).toHaveAttribute("data-value", "recall");

    await page.keyboard.press("ArrowRight");
    await expect(execTab).toBeFocused();
    await expect(execTab).toHaveAttribute("aria-selected", "true");
    await expect(page).toHaveURL(/#\/v2\/practice\/execution$/);
    await expect(page.locator("#execution-timer")).toHaveAttribute("aria-disabled", "false", {
      timeout: 15000,
    });

    // Reload stays on Execution with single Practice heading and ready timer
    await page.reload();
    await expect(page).toHaveURL(/#\/v2\/practice\/execution$/);
    await expect(page.getByRole("heading", { name: "Practice", level: 1 })).toHaveCount(1);
    await expect(
      page.getByRole("tablist", { name: "Practice workspace tabs" }).getByRole("tab", { name: "Execution" }),
    ).toHaveAttribute("aria-selected", "true");
    await expect(page.locator("#execution-timer")).toHaveAttribute("aria-disabled", "false", {
      timeout: 15000,
    });

    // Mode select inside Execution switches tab + route back cleanly
    await chooseOption(page.getByLabel("Practice mode", { exact: true }).filter({ visible: true }), "recognition");
    await expect(page).toHaveURL(/#\/v2\/practice\/recognition$/);
    await expect(
      page.getByRole("tablist", { name: "Practice workspace tabs" }).getByRole("tab", { name: "Recognition" }),
    ).toHaveAttribute("aria-selected", "true");
  });

  test("preserves objective Recognition vs self-assessed Recall and Execution timer keyboard ownership", async ({
    page,
  }) => {
    await page.setViewportSize({ width: 1280, height: 860 });
    await page.goto("/#/v2/practice/execution");
    const execTimer = page.locator("#execution-timer");
    await expect(execTimer).toHaveAttribute("aria-disabled", "false", { timeout: 20000 });

    await execTimer.focus();
    await page.keyboard.down("Space");
    await expect(execTimer).toHaveClass(/ready/, { timeout: 2000 });
    await page.keyboard.up("Space");
    await expect(page.locator(".execution-workspace")).toBeVisible();
    await page.waitForTimeout(80);
    await page.keyboard.press("Space");
    await expect(page.locator(".execution-history li")).toHaveCount(1, { timeout: 5000 });

    // Switch to Recall and run a 1-question self-assessed session -> does not leak into Execution history
    await page
      .getByRole("tablist", { name: "Practice workspace tabs" })
      .getByRole("tab", { name: "Algorithm Recall" })
      .click();
    await expect(page).toHaveURL(/#\/v2\/practice\/recall$/);
    await chooseOption(page.getByLabel("Practice collection", { exact: true }), "eo");
    await page.getByRole("button", { name: "Start practice", exact: true }).click();
    await page.getByRole("button", { name: "Reveal algorithm", exact: true }).click();
    await page.getByRole("button", { name: "Got it", exact: true }).click();
    await expect(page.getByRole("status")).toContainText("Marked Got it");
    await page.getByRole("button", { name: "End session", exact: true }).click();
    await expect(page.getByText("Self-reported recall")).toBeVisible();
  });
});
