import { chooseOption } from "./chooseOption";
import { test, expect } from "@playwright/test";

test("overlays standardize Tab containment, topmost Escape, accessible names, deleted-opener fallback, and Settings persistence", async ({
  page,
}) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto("/#/v2/timer");

  const solo = page.locator("#timer");
  await expect(solo).toHaveAttribute("aria-disabled", "false", { timeout: 30000 });

  // 1. Keyboard-opened Settings restores focus to Settings button on Escape and persists changes
  const settingsBtn = page.getByRole("button", { name: "Settings", exact: true }).first();
  await settingsBtn.focus();
  await page.keyboard.press("Enter");

  const settingsDialog = page.getByRole("dialog", { name: "Settings" });
  await expect(settingsDialog).toBeVisible();
  await expect(settingsDialog).toHaveAccessibleName("Settings");

  // Underlying timer cannot arm via Space while Settings is open
  await page.locator(".settings-body").click();
  await page.keyboard.down("Space");
  await page.waitForTimeout(350);
  await page.keyboard.up("Space");
  await expect(solo).toHaveClass(/idle/);

  // Tab and Shift+Tab remain strictly inside Settings dialog
  for (let i = 0; i < 16; i++) {
    await page.keyboard.press("Tab");
    const inside = await page.evaluate(() =>
      Boolean(document.activeElement?.closest("dialog.settings-dialog")),
    );
    expect(inside).toBe(true);
  }
  await page.keyboard.press("Shift+Tab");
  expect(
    await page.evaluate(() =>
      Boolean(document.activeElement?.closest("dialog.settings-dialog")),
    ),
  ).toBe(true);

  // Persist a setting and close with Escape -> restores focus to Settings button
  await chooseOption(settingsDialog.getByLabel("Hold to start"), "500");
  await page.keyboard.press("Escape");
  await expect(settingsDialog).not.toBeVisible();
  await expect(settingsBtn).toBeFocused();

  await page.reload();
  await expect(solo).toHaveAttribute("aria-disabled", "false", { timeout: 30000 });
  await settingsBtn.click();
  await expect(page.getByLabel("Hold to start")).toHaveAttribute("data-value", "500");
  await page.getByRole("button", { name: "Close settings" }).click();

  // 2. Popover (PuzzleSelector) traps Tab, blocks timer, and restores trigger focus on Escape
  const puzzleTrigger = page.getByRole("button", { name: /Select puzzle/i });
  await puzzleTrigger.focus();
  await page.keyboard.press("Enter");
  const puzzlePopover = page.getByRole("dialog", { name: "Select puzzle" });
  await expect(puzzlePopover).toBeVisible();
  for (let i = 0; i < 6; i++) {
    await page.keyboard.press("Tab");
    const insidePopover = await page.evaluate(() =>
      Boolean(document.activeElement?.closest(".puzzle-popover")),
    );
    expect(insidePopover).toBe(true);
  }
  await page.keyboard.press("Escape");
  await expect(puzzlePopover).not.toBeVisible();
  await expect(puzzleTrigger).toBeFocused();

  // 3. Complete a solve, open Delete dialog via keyboard, delete solve -> deleted opener falls back safely
  await solo.focus();
  await page.keyboard.down("Space");
  await page.waitForTimeout(550);
  await page.keyboard.up("Space");
  await page.waitForTimeout(80);
  await page.keyboard.press("Space");
  await expect(page.locator(".solve-list > li")).toHaveCount(1);

  await page.locator(".timer-history-row-btn").first().click();
  const detailDialog = page.getByRole("dialog", { name: "Solve #1" });
  await expect(detailDialog).toBeVisible();
  const deleteBtn = detailDialog.getByRole("button", { name: /Delete solve/i });
  await deleteBtn.focus();
  await page.keyboard.press("Enter");
  const deleteDialog = page.getByRole("dialog", { name: "Delete solve?" });
  await expect(deleteDialog).toBeVisible();
  await deleteDialog.getByRole("button", { name: "Delete solve" }).focus();
  await page.keyboard.press("Enter");
  await expect(page.locator(".solve-list > li")).toHaveCount(0);
  // Opener was removed from DOM; focus falls back cleanly to history title or timer (never lost to body)
  const focusAfterDelete = await page.evaluate(
    () => document.activeElement?.id || document.activeElement?.tagName,
  );
  expect(["history-title", "timer"]).toContain(focusAfterDelete);

  // 4. Analytics SessionManagerModal uses accessible native Dialog
  await page.getByRole("button", { name: "Progress", exact: true }).first().click();
  const manageBtn = page.getByRole("button", { name: /Manage Sessions/i });
  await manageBtn.focus();
  await page.keyboard.press("Enter");
  const sessionDialog = page.getByRole("dialog", { name: /Sessions/i });
  await expect(sessionDialog).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(sessionDialog).not.toBeVisible();
  await expect(manageBtn).toBeFocused();

  // 5. Algorithms Roux 3D Demo modal uses accessible native Dialog and closes on Escape
  await page.getByRole("button", { name: "Algorithms", exact: true }).first().click();
  await page.getByRole("button", { name: /^Roux\b/ }).click();
  await page.locator(".method-workspace").getByRole("button", { name: /1\. First Block/ }).click();
  const demoBtn = page.locator(".method-workspace").getByRole("button", { name: "Watch 3D Demo" }).first();
  await demoBtn.focus();
  await page.keyboard.press("Enter");
  const demoDialog = page.getByRole("dialog");
  await expect(demoDialog).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(demoDialog).not.toBeVisible();
  await expect(demoBtn).toBeFocused();
});
