import { expect, test } from "@playwright/test";

for (const narrow of [false, true]) {
  test(`deleting the last solve keeps History closable (${narrow ? "phone" : "desktop"})`, async ({ page }) => {
    await page.setViewportSize(narrow ? { width: 390, height: 740 } : { width: 1280, height: 800 });
    await page.emulateMedia({ reducedMotion: narrow ? "reduce" : "no-preference" });
    await page.goto("/#/solve");
    const timer = page.locator("#timer");
    async function start() {
      await expect(timer).toHaveAttribute("data-timer-ready", "true", { timeout: 15000 });
      await page.keyboard.down("Space");
      await expect(timer).toHaveClass(/ready/);
      await page.keyboard.up("Space");
      await expect(timer).toHaveClass(/running/);
    }
    await timer.focus();
    await start();
    await page.keyboard.press("a");
    if (!narrow) {
      await start();
      await page.keyboard.press("a");
    }
    const open = page.getByTestId("v3-open-history-btn");
    await open.click();
    const drawer = page.locator(".v3-drawer");
    const close = drawer.getByRole("button", { name: "Close session drawer" });
    await close.press("Enter");
    await expect(drawer).toBeHidden();
    await open.click();
    const deletes = drawer.getByRole("button", { name: /^Delete solve / });
    await expect(deletes).toHaveCount(narrow ? 1 : 2);
    await deletes.first().click();
    await page.getByRole("button", { name: "Cancel", exact: true }).click();
    await close.click();
    await expect(drawer).toBeHidden();
    await open.click();
    for (let count = narrow ? 1 : 2; count > 0; count--) {
      await deletes.first().click();
      await page.getByRole("button", { name: "Delete solve", exact: true }).click();
      await expect(deletes).toHaveCount(count - 1);
    }
    await expect(drawer.getByText("No solves yet")).toBeVisible();
    await close.click();
    await expect(drawer).toBeHidden();
    await open.click();
    await expect(drawer.getByText("No solves yet")).toBeVisible();
    await close.press("Enter");
    await expect(drawer).toBeHidden();
    await open.click();
    await close.click();
    await expect(drawer).toBeHidden();
    await start();
    await page.keyboard.press("a");
    await expect(open).toContainText("1");
    if (narrow) await open.click();
    else await open.press("Enter");
    await expect(drawer).toBeVisible();
    await page.keyboard.press("Escape");
    await expect(drawer).toBeHidden();
  });
}
