import { expect, test } from "@playwright/test";

test("shared primitives route supports light/dark themes, keyboard Tabs roving focus, and overlays", async ({
  page,
}) => {
  await page.setViewportSize({ width: 1280, height: 860 });
  await page.goto("/#/dev/primitives");

  await expect(page.getByRole("heading", { name: "Design primitives" })).toBeVisible();

  const tablist = page.getByRole("tablist", { name: "Primitive categories" });
  const controlsTab = tablist.getByRole("tab", { name: "Controls" });
  const feedbackTab = tablist.getByRole("tab", { name: "Feedback & Results" });
  const overlaysTab = tablist.getByRole("tab", { name: "Overlays" });

  await expect(controlsTab).toHaveAttribute("aria-selected", "true");
  await expect(controlsTab).toHaveAttribute("tabindex", "0");
  await expect(feedbackTab).toHaveAttribute("tabindex", "-1");

  // Roving keyboard navigation across Tabs
  await controlsTab.focus();
  await page.keyboard.press("ArrowRight");
  await expect(feedbackTab).toBeFocused();
  await expect(feedbackTab).toHaveAttribute("aria-selected", "true");
  await expect(page.getByRole("status").first()).toBeVisible();

  // PenaltyActions inside Feedback & Results updates ResultValue cleanly
  await page.getByRole("button", { name: "+2", exact: true }).click();
  await expect(page.locator(".ui-result-plus2")).toBeVisible();

  await feedbackTab.focus();
  await page.keyboard.press("End");
  await expect(overlaysTab).toBeFocused();
  await expect(overlaysTab).toHaveAttribute("aria-selected", "true");

  // Open & Escape-close sample dialog restores opener focus
  const openDialogBtn = page.getByRole("button", { name: "Open sample dialog" });
  await openDialogBtn.click();
  const dialog = page.getByRole("dialog", { name: "Sample modal dialog" });
  await expect(dialog).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(dialog).not.toBeVisible();
  await expect(openDialogBtn).toBeFocused();

  // Switch between light and dark preview themes cleanly without horizontal overflow
  await page.getByRole("button", { name: /Switch to dark preview/i }).click();
  expect(await page.evaluate(() => document.documentElement.dataset.theme)).toBe("dark");
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);

  await page.setViewportSize({ width: 360, height: 740 });
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
});
