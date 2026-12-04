import { expect, test } from "@playwright/test";

test("V3 compact event picker groups all events and supports arrow selection and Escape", async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 720 });
  await page.goto("/#/solve");
  const trigger = page.getByRole("button", { name: /select puzzle/i });
  await trigger.click();
  const picker = page.getByRole("dialog", { name: "Select puzzle" });
  const options = picker.getByRole("listbox");
  await expect(options.getByRole("option")).toHaveCount(18);
  await expect(options.getByRole("group", { name: "Blindfolded" })).toBeVisible();
  await expect(options.getByRole("option", { name: /3×3 FMC/ })).toBeDisabled();
  await expect(options.getByRole("option", { name: "3×3×3", exact: true })).toBeFocused();

  const rect = await picker.boundingBox();
  expect(Math.round(rect?.height ?? 0)).toBeLessThanOrEqual(420);
  expect((rect?.y ?? 0) + (rect?.height ?? 0)).toBeLessThanOrEqual(720);

  await page.keyboard.press("ArrowDown");
  await expect(options.getByRole("option", { name: "2×2×2", exact: true })).toBeFocused();
  await page.keyboard.press("Enter");
  await expect(picker).toHaveCount(0);
  await expect(trigger).toHaveAccessibleName(/2×2×2/);

  await trigger.click();
  await page.keyboard.press("Escape");
  await expect(picker).toHaveCount(0);
  await expect(trigger).toBeFocused();
});

test("V3 pickers and Account menu stay inside a narrow phone", async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 568 });
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto("/#/solve");
  await page.getByRole("button", { name: /select puzzle/i }).click();
  const picker = page.getByRole("dialog", { name: "Select puzzle" });
  await expect(picker).toBeVisible();
  const body = picker.getByRole("listbox");
  expect(await body.evaluate((el) => el.scrollHeight > el.clientHeight)).toBe(true);
  const rect = await picker.boundingBox();
  expect(rect?.x).toBeGreaterThanOrEqual(8);
  expect((rect?.x ?? 0) + (rect?.width ?? 0)).toBeLessThanOrEqual(312);
  expect((rect?.y ?? 0) + (rect?.height ?? 0)).toBeLessThanOrEqual(560);
  await picker.getByRole("button", { name: "Close puzzle selector" }).click();

  await page.getByRole("button", { name: /select session/i }).click();
  const sessions = page.getByRole("dialog", { name: /recording sessions/i });
  await expect(sessions).toBeVisible();
  await sessions.getByRole("textbox", { name: "New session name" }).fill("Dropdown test");
  await sessions.getByRole("button", { name: "Create", exact: true }).click();
  await expect(sessions.getByRole("option", { name: /Dropdown test/ })).toBeVisible();
  await sessions.getByRole("option", { name: /Dropdown test/ }).click();
  await expect(sessions).toHaveCount(0);
  await expect(page.getByRole("button", { name: /select session/i })).toHaveAccessibleName(/Dropdown test/);

  await page.getByTestId("v3-topbar-account-btn").click();
  const accountMenu = page.getByRole("menu");
  await expect(accountMenu).toBeVisible();
  const menuRect = await accountMenu.boundingBox();
  expect((menuRect?.x ?? 0) + (menuRect?.width ?? 0)).toBeLessThanOrEqual(320);
  await expect(accountMenu.getByRole("menuitem", { name: "Profile" })).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(accountMenu).toHaveCount(0);
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(320);

  await page.setViewportSize({ width: 390, height: 844 });
  await page.getByRole("button", { name: /select puzzle/i }).click();
  await expect(picker).toBeVisible();
  expect(await picker.locator(".puzzle-event-list").first().evaluate((el) =>
    getComputedStyle(el).gridTemplateColumns.split(" ").length,
  )).toBe(2);
});

test("V3 form dropdowns retain native selection and receive shared styling", async ({ page }) => {
  await page.goto("/#/train/execution");
  const picker = page.getByTestId("v3-exec-case-select");
  await expect(picker).toBeVisible();
  await expect(picker).toHaveCSS("border-radius", "8px");
  const option = await picker.locator("option").nth(1).getAttribute("value");
  expect(option).toBeTruthy();
  await picker.selectOption(option!);
  await expect(picker).toHaveValue(option!);
  const canStylePicker = await page.evaluate(() =>
    CSS.supports("appearance", "base-select") && CSS.supports("selector(::picker(select))"),
  );
  if (canStylePicker) {
    await expect(picker).toHaveCSS("appearance", "base-select");
    await picker.click();
    await expect.poll(() => picker.evaluate((el) => el.matches(":open"))).toBe(true);
    await page.keyboard.press("Escape");
    await expect.poll(() => picker.evaluate((el) => el.matches(":open"))).toBe(false);
  }
});
