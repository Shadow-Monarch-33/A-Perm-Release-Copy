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
    await expect(svg.locator("text")).toHaveCount(0);
    await expect(svg.locator("[data-layer=top]")).toHaveAttribute("aria-label", "Top view");
    await expect(svg.locator("[data-layer=bottom]")).toHaveAttribute("aria-label", "Bottom view");
    await expect(page.getByRole("complementary", { name: "Scramble cube state" })).toHaveCSS("background-color", "rgb(18, 0, 0)");
    await expect(svg.locator("filter, title, [id=DIAGONALS]")).toHaveCount(0);
    await expect(svg.locator("[data-sq1-piece]")).toHaveCount(16);
    await expect(svg.locator("[data-sq1-sticker]")).toHaveCount(40); // 8 × 3 + 8 × 2 actual stickers
    await expect(svg.locator("[data-sq1-sticker]").first()).toHaveCSS("stroke", "rgb(0, 0, 0)");
    for (const [face, hex] of Object.entries({
      U: "#ffff00", D: "#ffffff", F: "#ff0000", B: "#ff8800", R: "#02ff00", L: "#0000ff",
    })) {
      await expect(svg.locator(`[data-face=${face}]`).first()).toHaveAttribute("fill", hex);
    }

    // All clockwise physical pieces and their stickers in this independently
    // worked fixture, starting at the slice. Top reds face the viewer in home
    // position; bottom reds face the top of the diagram when viewed from below.
    const faces = ["FL", "L", "LB", "B", "BR", "R", "RF", "F", "F", "FR", "R", "RB", "B", "BL", "L", "LF"];
    for (const [index, ids] of [[15,3,11,10,9,13,1,14], [12,5,4,0,6,7,2,8]].entries()) {
      const layer = svg.locator("[data-layer]").nth(index);
      const pieces = await layer.locator("[data-sq1-piece]").evaluateAll(nodes => nodes.map(n => ({
        id: Number(n.getAttribute("data-sq1-piece")),
        stickers: [...n.children].map(s => s.getAttribute("data-face")).join(""),
      })));
      expect(pieces).toEqual(ids.map(id => ({ id, stickers: (id < 8 ? "U" : "D") + faces[id] })));
      await expect(layer.locator("[data-sq1-middle=flipped] rect")).toHaveCount(2);
      await expect(layer.locator("rect").first()).toHaveAttribute("data-face", "F");
      await expect(layer.locator("rect").last()).toHaveAttribute("data-face", "B");
    }

    const card = await page.locator(".v3-cube-companion").boundingBox();
    const diagram = await svg.boundingBox();
    expect(card && diagram).toBeTruthy();
    expect(diagram!.width).toBeGreaterThan(210);
    expect(diagram!.width).toBeGreaterThan(card!.width * .8);
    if (width === 320) {
      const timer = await page.getByTestId("timer-digits").boundingBox();
      const nav = await page.locator(".v3-mobile-nav").boundingBox();
      expect(card!.y + card!.height).toBeLessThan(timer!.y);
      expect(timer!.y + timer!.height).toBeLessThan(nav!.y);
    }
    expect(diagram!.x).toBeGreaterThan(card!.x);
    expect(diagram!.y).toBeGreaterThan(card!.y);
    expect(diagram!.x + diagram!.width).toBeLessThan(card!.x + card!.width);
    expect(diagram!.y + diagram!.height).toBeLessThan(card!.y + card!.height);
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(width);
    if (width === 320) {
      const surface = page.locator(".v3-solve-stage .timer-area");
      await surface.focus();
      await page.keyboard.down("Space");
      await expect(surface).toHaveAttribute("data-phase", "ready");
      await page.keyboard.up("Space");
      await expect(surface).toHaveAttribute("data-phase", "running");
      await page.keyboard.press("Space");
      await expect(surface).toHaveAttribute("data-phase", "stopped");
    }
  });
}

test("Square-1 keeps changed shape-shifts and colored edges inside its preview", async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto("/#/solve");
  await page.getByRole("button", { name: "Select puzzle" }).click();
  await page.getByRole("option", { name: "Square-1", exact: true }).click();
  const svg = page.getByRole("img", { name: "Square-1 scramble preview" }).locator("svg");
  const notation = page.getByTestId("v3-scramble-text");
  const next = page.getByRole("button", { name: "New scramble" });
  for (let i = 0; i < 4; i++) {
    await expect(svg).toBeVisible();
    const fills = await svg.locator("[data-sq1-sticker]").evaluateAll(nodes => {
      const frame = nodes[0]?.closest("svg")?.getBoundingClientRect();
      return {
        count: nodes.length,
        inside: !!frame && nodes.every(node => {
          const b = node.getBoundingClientRect();
          return b.left >= frame.left - 1 && b.right <= frame.right + 1 &&
            b.top >= frame.top - 1 && b.bottom <= frame.bottom + 1;
        }),
      };
    });
    expect(fills.count).toBeGreaterThan(35);
    expect(fills.inside).toBe(true);
    if (i < 3) {
      const previous = await notation.innerText();
      await next.click();
      await expect(notation).not.toHaveText(previous);
    }
  }
});

test("Square-1 solved diagram has the front at the near edge in both physical views", async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto("/#/solve");
  await page.getByRole("button", { name: "Select puzzle" }).click();
  await page.getByRole("option", { name: "Square-1", exact: true }).click();
  await page.getByRole("button", { name: "Scramble options" }).click();
  const dialog = page.getByRole("dialog", { name: "Import Scrambles" });
  await dialog.locator("textarea").fill("/ /");
  await dialog.getByRole("button", { name: "Import Scrambles" }).click();
  await dialog.getByRole("button", { name: "Close modal" }).click();
  const layers = page.getByRole("img", { name: "Square-1 scramble preview" }).locator("svg [data-layer]");
  await expect(layers.locator("[data-sq1-middle=square]")).toHaveCount(2);
  // Hit-test the *drawn* SVG in page coordinates, not the generator's IDs or
  // order. The front is south on the top view, north when looking up at bottom.
  for (const [i, expected] of [["B","R","F","L","U"], ["F","R","B","L","D"]].entries()) {
    const faces = await layers.nth(i).evaluate(g => {
      const matrix = (g as SVGGraphicsElement).getScreenCTM()!;
      return [[2,-50],[50,2],[-2,50],[-50,-2],[7,11]].map(([x,y]) => {
        const p = new DOMPoint(x,y).matrixTransform(matrix);
        return document.elementFromPoint(p.x,p.y)?.getAttribute("data-face");
      });
    });
    expect(faces).toEqual(expected);
  }
});
