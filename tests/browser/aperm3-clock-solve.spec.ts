import { expect, test, type Locator } from "@playwright/test";

const scramble = "UR2+ DR1- DL4+ UL3- U1+ R2- D3+ L4- ALL2+ y2 U1+ R2- D3+ L4- ALL1-";
const expectedAngles = [
  [150, 180, 60, 330, 270, 30, 240, 240, 210],
  [300, 240, 210, 90, 60, 150, 150, 60, 120],
];

function faceAngles(preview: Locator) {
  return preview.locator("svg[data-side]").evaluateAll((faces) =>
    faces.map((face) => [...face.querySelectorAll("[data-dial]")].map((dial) => Number(dial.getAttribute("data-angle")))),
  );
}

for (const width of [1440, 390]) {
  test(`Clock shows both exact faces and rotates a thick body at ${width}px`, async ({ page }) => {
    await page.setViewportSize({ width, height: width < 500 ? 844 : 900 });
    await page.goto("/#/solve");
    await page.getByRole("button", { name: "Select puzzle" }).click();
    await page.getByRole("option", { name: "Clock", exact: true }).click();
    await page.getByRole("button", { name: "Scramble options" }).click();
    const dialog = page.getByRole("dialog", { name: "Import Scrambles" });
    await dialog.locator("textarea").fill(scramble);
    await dialog.getByRole("button", { name: "Import Scrambles" }).click();
    await dialog.getByRole("button", { name: "Close modal" }).click();
    await expect(page.getByTestId("v3-scramble-text")).toHaveText(scramble);
    if (width < 500) await page.getByRole("button", { name: "Show cube preview" }).click();

    const preview = page.getByTestId("v3-clock-preview");
    await expect(preview).toHaveAttribute("data-mode", "2d");
    await expect.poll(() => faceAngles(preview)).toEqual(expectedAngles);
    await expect(preview.locator('[data-side="front"]')).toHaveAttribute("data-shell", "light");
    await expect(preview.locator('[data-side="back"]')).toHaveAttribute("data-shell", "dark");
    await expect(preview.locator('[data-side="front"] [data-pin="down"]')).toHaveCount(4);
    await expect(preview.locator('[data-side="back"] [data-pin="up"]')).toHaveCount(4);

    const modeToggle = page.getByRole("button", { name: "Switch to interactive 3D puzzle" });
    await modeToggle.click();
    await expect(preview).toHaveAttribute("data-mode", "3d");
    await expect.poll(() => faceAngles(preview)).toEqual(expectedAngles);
    await expect(preview.locator('[data-side="front"] [data-pin="down"]')).toHaveCount(4);
    await expect(preview.locator('[data-side="back"] [data-pin="up"]')).toHaveCount(4);
    const body = preview.locator(".v3-clock-body");
    await expect(body.locator(".v3-clock-case-wall")).toHaveCount(8);

    const stage = preview.getByRole("img", { name: /^Rotatable Clock scramble/ });
    await stage.scrollIntoViewIfNeeded();
    const box = (await stage.boundingBox())!;
    const card = (await page.locator(".v3-cube-companion").boundingBox())!;
    const sides = await body.locator(".v3-clock-body-face").evaluateAll((els) =>
      els.map((el) => ({ left: el.getBoundingClientRect().left, right: el.getBoundingClientRect().right })),
    );
    expect(sides.every((side) => side.left > card.x && side.right < card.x + card.width)).toBe(true);
    const initial = await body.getAttribute("style");
    await page.mouse.move(box.x + box.width / 3, box.y + box.height / 2);
    await page.mouse.down();
    await page.mouse.move(box.x + box.width * 2 / 3, box.y + box.height * 2 / 3, { steps: 7 });
    await page.mouse.up();
    await expect(body).not.toHaveAttribute("style", initial!);
    const dragged = await body.getAttribute("style");
    await preview.getByRole("button", { name: "Flip Clock" }).click();
    await expect(body).not.toHaveAttribute("style", dragged!);
    expect(await faceAngles(preview)).toEqual(expectedAngles);
    await expect(preview.locator('[data-side="front"] [data-pin="down"]')).toHaveCount(4);
    await expect(preview.locator('[data-side="back"] [data-pin="up"]')).toHaveCount(4);
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(width);
  });
}
