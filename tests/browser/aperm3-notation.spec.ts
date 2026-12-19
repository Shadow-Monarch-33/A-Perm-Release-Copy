import { expect, test } from "@playwright/test";

test("notation keeps a stable desktop layout and replays each group", async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 850 });
  await page.goto("/#/learn");
  await page.getByRole("link", { name: "Cube Notation" }).click();
  const guide = page.getByTestId("v3-learn-notation");
  await expect(guide.getByRole("heading", { name: "Cube notation" })).toBeVisible();
  await expect(guide.getByRole("complementary", { name: "3D preview" })).toBeVisible();
  const faces = guide.getByTestId("v3-notation-group-faces");
  const before = await faces.boundingBox();
  const prime = guide.getByTestId("v3-notation-move-R'");
  await prime.click();
  const player = guide.getByTestId("v3-cube-alg-player");
  await expect(player).toHaveAttribute("data-alg", "R'");
  await expect(prime).toHaveAttribute("aria-pressed", "true");
  expect((await faces.boundingBox())?.width).toBe(before?.width);
  await expect(guide.getByTestId("v3-notation-replay")).toBeEnabled();
  await prime.click();
  await expect(guide.getByTestId("v3-notation-replay")).toBeDisabled();
  await guide.getByRole("button", { name: "Slices", exact: true }).click();
  await expect(player).toHaveCount(0);
  await guide.getByTestId("v3-notation-move-M2").click();
  await expect(player).toHaveAttribute("data-alg", "M2");
  await page.keyboard.press("Escape");
  await expect(player).toHaveCount(0);
  await expect(guide.getByTestId("v3-notation-move-M2")).toBeFocused();
});

test("all notation families keep Face Turns tile size and the full reference border", async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 850 });
  await page.goto("/#/learn/notation");
  const guide = page.getByTestId("v3-learn-notation");
  const panel = guide.locator(".v3-notation-reference");
  const tiles = panel.locator(".v3-notation-move");
  await expect(tiles).toHaveCount(18);
  const facePanel = (await panel.boundingBox())!;
  const faceTile = (await tiles.first().boundingBox())!;
  for (const family of ["Slices", "Wide turns", "Rotations"]) {
    await guide.getByRole("button", { name: family, exact: true }).click();
    const panelBox = (await panel.boundingBox())!;
    expect(panelBox.height).toBeCloseTo(facePanel.height, 0);
    expect(panelBox.width).toBeCloseTo(facePanel.width, 0);
    for (const tile of await tiles.all()) {
      const box = (await tile.boundingBox())!;
      expect(box.height).toBeCloseTo(faceTile.height, 0);
      expect(box.width).toBeCloseTo(faceTile.width, 0);
    }
    if (family !== "Wide turns") {
      const bottomTile = (await tiles.last().boundingBox())!;
      expect(panelBox.y + panelBox.height - (bottomTile.y + bottomTile.height)).toBeGreaterThan(100);
    }
  }
});

test("notation fits a narrow mobile view", async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 740 });
  await page.goto("/#/learn/notation");
  const guide = page.getByTestId("v3-learn-notation");
  await guide.getByRole("button", { name: "Wide turns", exact: true }).click();
  await guide.getByTestId("v3-notation-move-r").click();
  await expect(guide.getByTestId("v3-cube-alg-player")).toBeInViewport();
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(360);
  await guide.getByRole("button", { name: "Close 3D cube" }).click();
  await guide.getByRole("button", { name: "Rotations", exact: true }).click();
  await expect(guide.getByTestId("v3-notation-move-z2")).toBeVisible();
});

test("compact laptop notation fits a three-column desk with an inline back arrow", async ({ page }) => {
  await page.setViewportSize({ width: 1024, height: 600 });
  await page.goto("/#/learn/notation");
  const guide = page.getByTestId("v3-learn-notation");
  const [left, center, right, back, heading] = await Promise.all([
    guide.getByRole("region", { name: "Move families" }).boundingBox(),
    guide.getByRole("complementary", { name: "3D preview" }).boundingBox(),
    guide.getByRole("region", { name: "Face turns" }).boundingBox(),
    guide.getByRole("button", { name: "Back to Learn" }).boundingBox(),
    guide.getByRole("heading", { name: "Cube notation" }).boundingBox(),
  ]);
  expect(left!.x + left!.width).toBeLessThan(center!.x);
  expect(center!.x + center!.width).toBeLessThan(right!.x);
  expect(center!.width).toBeGreaterThan(right!.width);
  expect(Math.abs(back!.y + back!.height / 2 - heading!.y - heading!.height / 2)).toBeLessThan(2);
  await guide.getByTestId("v3-notation-move-B2").click();
  await expect(guide.getByTestId("v3-cube-alg-player")).toHaveAttribute("data-alg", "B2");
  expect(await page.locator(".v3-main").evaluate(el => el.scrollHeight - el.clientHeight)).toBeLessThanOrEqual(1);
  await guide.getByRole("button", { name: "Back to Learn" }).click();
  await expect(page.getByRole("link", { name: "Cube Notation" })).toBeVisible();
});
