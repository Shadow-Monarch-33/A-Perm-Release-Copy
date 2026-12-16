import { expect, test } from "@playwright/test";

for (const width of [320, 390]) {
  test(`Solve keeps complete readable scrambles at ${width}px`, async ({ page, context }, info) => {
    await context.grantPermissions(["clipboard-read", "clipboard-write"]);
    await page.setViewportSize({ width, height: 740 });
    await page.goto("/#/solve");
    const scramble = page.getByTestId("v3-scramble-text");
    const fresh = page.getByRole("button", { name: "New scramble" });
    const copy = page.getByRole("button", { name: "Copy scramble" });
    await expect(fresh).toBeEnabled({ timeout: 20000 });
    const initial = (await scramble.textContent())!;
    expect(initial.match(/\S+/g)?.length).toBeGreaterThan(12);
    await expect(scramble.locator(".v3-scramble-phrase").first()).toBeVisible();
    await expect(scramble).toHaveCSS("text-align", "start");
    await copy.click();
    expect(await page.evaluate(() => navigator.clipboard.readText())).toBe(initial);
    await fresh.click();
    await expect(scramble).not.toHaveText(initial);
    await expect(fresh).toBeEnabled();
    await page.screenshot({ path: info.outputPath("3x3.png") });

    await page.getByRole("button", { name: /^Select puzzle/ }).click();
    await page.getByText("Square-1", { exact: true }).last().click();
    await expect(scramble.locator(".square1-move").first()).toBeVisible({ timeout: 20000 });
    await expect(fresh).toBeEnabled();
    const unusual = (await scramble.textContent())!;
    expect(unusual).toContain("/");
    await copy.click();
    expect(await page.evaluate(() => navigator.clipboard.readText())).toBe(unusual);
    expect(await scramble.evaluate((el) => el.scrollWidth <= el.clientWidth &&
      [...el.querySelectorAll("span")].every(span => span.getBoundingClientRect().right <= el.getBoundingClientRect().right + 1),
    )).toBe(true);
    await expect(page.locator("#timer")).toBeInViewport();
    await page.screenshot({ path: info.outputPath("square-1.png") });
  });
}
