import { expect, test } from "@playwright/test";

const sample =
  "(0, 2) / (-3, 0) / (3, 0) / (0, 6) / (-5, -5) / (0, -3) / (0, 3) / (-4, 0) / (3, 0) / (-5, 3) / (-1, 0) / (0, 2) / (0, -2) / (0, 2)";

for (const width of [1440, 320]) {
  test(`Square-1 stays readable and matches its scramble at ${width}px`, async ({ page }) => {
    await page.setViewportSize({ width, height: width === 320 ? 720 : 900 });
    await page.goto("/#/solve");
    await page.getByRole("button", { name: "Select puzzle" }).click();
    await page.getByRole("option", { name: /Square-1/ }).click();

    await page.getByRole("button", { name: "Scramble options" }).click();
    const dialog = page.getByRole("dialog", { name: "Import Scrambles" });
    await dialog.locator("textarea").fill(sample);
    await dialog.getByRole("button", { name: "Import Scrambles" }).click();
    await dialog.getByRole("button", { name: "Close modal" }).click();

    const notation = page.getByTestId("v3-scramble-text");
    await expect(notation).toHaveText(sample);
    expect(await notation.textContent()).toBe(sample);
    const moves = notation.locator(".square1-move");
    await expect(moves).toHaveCount(14);
    await expect(moves.nth(10)).toHaveText("(-1, 0) /");
    await expect(moves.last()).toHaveText("(0, 2)");
    expect(await moves.evaluateAll((elements) =>
      elements.every((move) => {
        const range = document.createRange();
        range.selectNodeContents(move);
        return range.getClientRects().length === 1;
      }),
    )).toBe(true);
    expect(await notation.evaluate((node) =>
      node.scrollHeight <= node.clientHeight && node.scrollWidth <= node.clientWidth,
    )).toBe(true);

    if (width === 320) await page.getByRole("button", { name: "Show cube preview" }).click();
    const preview = page.getByRole("img", { name: "Square-1 scramble preview" });
    const svg = preview.locator("svg");
    await expect(svg).toBeVisible();
    await expect(svg.locator("text")).toHaveText(["Top", "Bottom"]);

    // Known facelets in this case, not colors sampled from whichever scramble was generated.
    await expect(svg.locator('[id="WEDGES-l0-o0"]')).toHaveCSS("fill", "rgb(34, 102, 255)");
    await expect(svg.locator('[id="WEDGES-l12-o0"]')).toHaveCSS("fill", "rgb(255, 165, 0)");
    await expect(svg.locator('[id="EQUATOR-l1-o3"]')).toHaveCSS("fill", "rgb(255, 165, 0)");
    await expect(svg.locator('[id="WEDGES-l0-o7"]')).toHaveCount(0); // unused facelet in this pattern

    const card = await page.locator(".v3-cube-companion").boundingBox();
    const diagram = await svg.boundingBox();
    expect(card && diagram).toBeTruthy();
    expect(diagram!.width).toBeGreaterThan(card!.width * .8);
    expect(diagram!.x).toBeGreaterThan(card!.x);
    expect(diagram!.y).toBeGreaterThan(card!.y);
    expect(diagram!.x + diagram!.width).toBeLessThan(card!.x + card!.width);
    expect(diagram!.y + diagram!.height).toBeLessThan(card!.y + card!.height);
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(width);
  });
}
