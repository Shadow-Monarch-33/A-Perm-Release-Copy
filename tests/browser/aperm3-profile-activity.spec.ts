import { expect, test } from "@playwright/test";

test("Profile activity follows input, idling, and browser connectivity", async ({ page, context }) => {
  await page.setViewportSize({ width: 320, height: 800 });
  await page.clock.install();
  await page.goto("/#/profile");
  const status = page.getByTestId("v3-profile-activity");
  const dot = page.locator(".v3-profile-activity-dot");
  await expect(status).toContainText("Online");
  await expect(dot).toHaveAttribute("data-activity", "online");
  await page.clock.fastForward(300_100);
  await expect(status).toContainText("Idle");
  await expect(dot).toHaveAttribute("data-activity", "idle");
  await page.mouse.move(80, 80);
  await expect(status).toContainText("Online");
  await context.setOffline(true);
  await expect(status).toContainText("Offline");
  await expect(dot).toHaveAttribute("data-activity", "offline");
  await context.setOffline(false);
  await expect(status).toContainText("Online");
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(320);
});
