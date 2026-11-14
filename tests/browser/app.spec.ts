import { test, expect } from "@playwright/test";
test("keyboard timer, repeat protection, persistence, exact scramble, theme and confirmed deletion", async ({
  page,
}) => {
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(e.message));
  await page.goto("/");
  await expect(
    page.getByRole("button", { name: "Copy scramble", exact: true }),
  ).toBeEnabled({ timeout: 30000 });
  const scramble = await page.locator(".scramble-text").textContent();
  await page.keyboard.down("Space");
  await expect(page.locator(".timer-area")).toHaveClass(/arming/);
  await page.waitForTimeout(350);
  await expect(page.locator(".timer-area")).toHaveClass(/ready/);
  await page.keyboard.down("Space");
  await page.keyboard.up("Space");
  await expect(page.locator(".timer-area")).toHaveClass(/running/);
  await expect(
    page.getByRole("button", { name: "New scramble" }),
  ).toBeDisabled();
  await page.waitForTimeout(250);
  await page.keyboard.down("Space");
  await page.keyboard.up("Space");
  await expect(page.locator(".solve-list>li")).toHaveCount(1);
  await page.locator(".solve-list summary").click();
  await expect(page.locator(".solve-list details p")).toHaveText(scramble!);
  await page.getByRole("button", { name: "Switch to dark theme" }).click();
  await page.reload();
  await expect(page.locator("html")).toHaveAttribute("data-theme", "dark");
  await expect(page.locator(".solve-list>li")).toHaveCount(1);
  await page.getByRole("button", { name: /Delete solve/ }).click();
  await page.getByRole("button", { name: "Keep solve" }).click();
  await expect(page.locator(".solve-list>li")).toHaveCount(1);
  await page.getByRole("button", { name: /Delete solve/ }).click();
  await page
    .getByRole("dialog")
    .getByRole("button", { name: "Delete solve" })
    .click();
  await expect(page.locator(".solve-list>li")).toHaveCount(0);
  await page.reload();
  await expect(page.locator(".empty")).toContainText("No solves yet");
  expect(errors).toEqual([]);
});
test("pointer hold, cancellation, focus interruption, fast taps and history clear", async ({
  page,
}) => {
  await page.goto("/");
  await expect(
    page.getByRole("button", { name: "Copy scramble", exact: true }),
  ).toBeEnabled({ timeout: 30000 });
  const timer = page.locator(".timer-area");
  const rect = (await timer.boundingBox())!;
  await page.mouse.move(rect.x + rect.width / 2, rect.y + rect.height / 2);
  await page.mouse.down();
  await page.mouse.up();
  await expect(timer).toHaveClass(/idle/);
  await page.mouse.down();
  await page.waitForTimeout(350);
  await page.mouse.up();
  await expect(timer).toHaveClass(/running/);
  await page.waitForTimeout(100);
  await page.mouse.down();
  await page.mouse.up();
  await expect(page.locator(".solve-list>li")).toHaveCount(1);
  await page.waitForTimeout(400);
  await page.mouse.down();
  await timer.dispatchEvent("pointercancel");
  await page.mouse.up();
  await expect(timer).toHaveClass(/idle/);
  await page.keyboard.down("Space");
  await page.waitForTimeout(350);
  await page.keyboard.up("Space");
  await expect(timer).toHaveClass(/running/);
  // Window blur must NEVER interrupt an active solve
  await page.evaluate(() => window.dispatchEvent(new Event("blur")));
  await page.waitForTimeout(80);
  await expect(timer).toHaveClass(/running/);
  await page.keyboard.press("Escape");
  await expect(timer).toHaveClass(/idle/);
  await expect(page.locator(".solve-list>li")).toHaveCount(1);
  await page
    .getByRole("button", { name: "Clear history", exact: true })
    .click();
  await page
    .getByRole("dialog")
    .getByRole("button", { name: "Clear history" })
    .click();
  await expect(page.locator(".solve-list>li")).toHaveCount(0);
});
test("responsive captures and overflow in both themes", async ({ page }) => {
  await page.goto("/");
  await expect(
    page.getByRole("button", { name: "Copy scramble", exact: true }),
  ).toBeEnabled({ timeout: 30000 });
  for (const width of [360, 390, 768, 1280, 1440]) {
    await page.setViewportSize({ width, height: 900 });
    expect(
      await page.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth,
      ),
    ).toBeTruthy();
    await page.evaluate(() => document.fonts.ready);
    await page.waitForTimeout(150);
    await page.screenshot({
      path: `outputs/light-${width}.png`,
      fullPage: true,
    });
  }
  await page.getByRole("button", { name: "Switch to dark theme" }).click();
  for (const width of [390, 1440]) {
    await page.setViewportSize({ width, height: 900 });
    await page.evaluate(() => document.fonts.ready);
    await page.waitForTimeout(150);
    await page.screenshot({
      path: `outputs/dark-${width}.png`,
      fullPage: true,
    });
  }
});
test("refreshing a running attempt never creates a valid solve", async ({
  page,
}) => {
  await page.goto("/");
  await expect(
    page.getByRole("button", { name: "Copy scramble", exact: true }),
  ).toBeEnabled({ timeout: 30000 });
  await page.keyboard.down("Space");
  await page.waitForTimeout(350);
  await page.keyboard.up("Space");
  await expect(page.locator(".timer-area")).toHaveClass(/running/);
  await page.reload();
  await expect(page.locator(".empty")).toContainText("No solves yet");
  await expect(page.locator(".timer-area")).toHaveClass(/idle/);
});
test("emulated touch input and mobile instruction", async ({ browser }) => {
  const context = await browser.newContext({
    viewport: { width: 390, height: 844 },
    hasTouch: true,
    isMobile: true,
  });
  const page = await context.newPage();
  await page.goto("http://localhost:6001/");
  await expect(
    page.getByRole("button", { name: "Copy scramble", exact: true }),
  ).toBeEnabled({ timeout: 30000 });
  await expect(page.locator(".touch-hint")).toBeVisible();
  const cdp = await context.newCDPSession(page);
  const rect = (await page.locator(".timer-area").boundingBox())!;
  const point = { x: rect.x + rect.width / 2, y: rect.y + rect.height / 2 };
  await cdp.send("Input.dispatchTouchEvent", {
    type: "touchStart",
    touchPoints: [point],
  });
  await page.waitForTimeout(350);
  await cdp.send("Input.dispatchTouchEvent", {
    type: "touchEnd",
    touchPoints: [],
  });
  await expect(page.locator(".timer-area")).toHaveClass(/running/);
  await page.waitForTimeout(120);
  await page.touchscreen.tap(point.x, point.y);
  await expect(page.locator(".solve-list>li")).toHaveCount(1);
  await page.evaluate(() => document.fonts.ready);
  await page.waitForTimeout(150);
  await page.screenshot({ path: "outputs/mobile-touch.png", fullPage: true });
  await context.close();
});
test("storage failure retains stopped solve for retry", async ({ page }) => {
  await page.goto("/");
  await expect(
    page.getByRole("button", { name: "Copy scramble", exact: true }),
  ).toBeEnabled({ timeout: 30000 });
  await page.evaluate(() => {
    IDBObjectStore.prototype.put = function () {
      throw new DOMException("Quota exceeded", "QuotaExceededError");
    };
  });
  await page.keyboard.down("Space");
  await page.waitForTimeout(350);
  await page.keyboard.up("Space");
  await page.waitForTimeout(80);
  await page.keyboard.press("Space");
  await expect(page.getByRole("alert")).toContainText("could not be saved");
  await expect(
    page.getByRole("button", { name: "Retry saving solve" }),
  ).toBeVisible();
  await expect(page.locator(".solve-list>li")).toHaveCount(0);
});
test("Space operates history disclosures without arming the timer", async ({
  page,
}) => {
  await page.goto("/");
  await expect(
    page.getByRole("button", { name: "Copy scramble", exact: true }),
  ).toBeEnabled({ timeout: 30000 });
  await page.keyboard.down("Space");
  await page.waitForTimeout(350);
  await page.keyboard.up("Space");
  await page.waitForTimeout(50);
  await page.keyboard.press("Space");
  await expect(page.locator(".solve-list>li")).toHaveCount(1);
  await page.locator(".solve-list summary").focus();
  await page.keyboard.press("Space");
  await expect(page.locator(".solve-list details")).toHaveAttribute("open", "");
  await expect(page.locator(".timer-area")).toHaveClass(/stopped/);
});
