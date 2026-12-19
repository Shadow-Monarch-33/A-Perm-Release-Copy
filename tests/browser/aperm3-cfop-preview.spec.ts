import { expect, test } from "@playwright/test";

const learnUrl = "/#/learn";
test.use({ reducedMotion: "reduce" });

for (const width of [1280, 320]) {
  test(`CFOP choices and keyboard lesson at ${width}px`, async ({ page }) => {
    await page.setViewportSize({ width, height: 830 });
    await page.goto(learnUrl);
    const learn = page.getByTestId("v3-screen-learn");
    await expect(learn.getByRole("link")).toHaveCount(3);
    const startingSection = learn.getByRole("region", { name: "Start here" });
    const methodsSection = learn.getByRole("region", { name: "Methods" });
    const notationLink = startingSection.getByRole("link", { name: "Cube Notation" });
    const guide = startingSection.getByRole("link", { name: "Layer by Layer" });
    await expect(guide).toContainText("first solve in seven steps");
    const notationBounds = await notationLink.boundingBox(), guideBounds = await guide.boundingBox();
    expect(notationBounds!.y + notationBounds!.height).toBeLessThan(guideBounds!.y);
    expect(await learn.evaluate(el => el.scrollWidth - el.clientWidth)).toBeLessThanOrEqual(1);
    await expect(methodsSection.getByRole("link", { name: "CFOP", exact: true })).toBeVisible();
    const startBounds = await startingSection.boundingBox(), methodBounds = await methodsSection.boundingBox();
    expect(startBounds!.y + startBounds!.height).toBeLessThan(methodBounds!.y);
    await notationLink.press("Enter");
    await expect(page).toHaveURL(/#\/learn\/notation$/);
    const notation = learn.getByTestId("v3-learn-notation");
    await expect(notation.getByRole("link")).toHaveCount(0);
    const move = notation.getByTestId("v3-notation-move-R");
    await move.click();
    await expect(move).toHaveAttribute("aria-pressed", "true");
    await notation.getByRole("button", { name: "Back to Learn" }).click();
    await expect(page).toHaveURL(/#\/learn$/);
    await notationLink.press("Tab");
    await expect(guide).toBeFocused();
    await guide.press("Enter");
    await expect(page).toHaveURL(/#\/learn\/layer-by-layer$/);
    const stages = learn.getByRole("navigation").getByRole("link");
    await expect(stages).toHaveCount(7);
    await stages.nth(5).click();
    await expect(page).toHaveURL(/#\/learn\/layer-by-layer\/yellow-face$/);
    await expect(learn.getByRole("heading", { name: "Turn every yellow sticker down" })).toBeVisible();
    await stages.last().click();
    await expect(page).toHaveURL(/#\/learn\/layer-by-layer\/position-corners$/);
    await expect(learn.getByRole("heading", { name: "Move the yellow corners home" })).toBeVisible();
    await learn.getByLabel("Back to Learn").click();
    await expect(page).toHaveURL(/#\/learn$/);
    const method = learn.getByRole("link", { name: "CFOP", exact: true });
    await method.focus();
    await expect(method).toBeFocused();
    await method.press("Enter");
    const cards = learn.getByRole("link", { name: /^(Beginner|Advanced) CFOP$/ });
    await expect(learn.getByRole("link")).toHaveCount(3);
    await expect(cards).toHaveCount(2);
    const [a, b] = await cards.evaluateAll(nodes => nodes.map(node => node.getBoundingClientRect().toJSON()));
    expect(a.width).toBeCloseTo(b.width, 0);
    if (width === 320) expect(b.top).toBeGreaterThan(a.bottom);
    else expect(b.top).toBe(a.top);
    expect(await learn.evaluate(el => el.scrollWidth - el.clientWidth)).toBeLessThanOrEqual(1);
    await cards.first().press("Enter");
    await expect(learn.getByRole("heading", { name: "Beginner CFOP", exact: true })).toBeFocused();
    await expect(learn.getByRole("navigation").getByRole("link")).toHaveCount(4);
    await expect(learn.getByText(/Hold white down/)).toBeVisible();
    await expect(learn.locator("code")).toBeHidden();
    await learn.getByText("Move sequence").press("Enter");
    await expect(learn.locator("code")).toBeVisible();
    await learn.getByRole("combobox").selectOption({ index: 1 });
    await expect(learn.locator("code")).toBeHidden();
    await learn.getByRole("link", { name: /Intuitive F2L/ }).press("Enter");
    await expect(learn.getByText(/Join them on top/)).toBeVisible();
    await learn.getByRole("link", { name: /2-Look OLL/ }).click();
    await learn.getByRole("link", { name: /Orient corners/ }).click();
    await learn.getByRole("combobox").selectOption("oll-27");
    await expect(learn.getByText(/Only the front-left corner/)).toBeVisible();
    await learn.getByTestId("v3-stage-view-2d").click();
    await expect(learn.getByTestId("v3-stage-play-3d")).toHaveCount(0);
    await page.goBack();
    await expect(learn.getByRole("combobox")).toHaveValue("oll-21");
    await learn.getByRole("link", { name: /2-Look PLL/ }).click();
    await learn.getByRole("link", { name: /Permute edges/ }).click();
    await expect(learn.locator("option")).toHaveCount(4);
    expect(await learn.evaluate(el => el.scrollWidth - el.clientWidth)).toBeLessThanOrEqual(1);
    await expect(learn.locator('a[href*="first-solve"], a[href*="layer-by-layer"]')).toHaveCount(0);
    await learn.getByLabel("Back to CFOP").click();
    await learn.getByLabel("Back to Learn").click();
    await expect(page).toHaveURL(/#\/learn$/);
  });
}

test("legacy first solve links retain the stage and return directly to Learn", async ({ page }) => {
  const learn = page.getByTestId("v3-screen-learn");
  for (const suffix of ["", "/corners", "/yellow-face", "/position-corners"]) {
    await page.goto(learnUrl + "/cfop/beginner/first-solve" + suffix);
    await expect(page).toHaveURL(learnUrl + "/layer-by-layer" + suffix);
    await expect(learn.locator('[aria-current="step"]')).toHaveAttribute("href", "#/learn/layer-by-layer" + (suffix || "/cross"));
    await learn.getByLabel("Back to Learn").click();
    await expect(page).toHaveURL(/#\/learn$/);
  }
});

for (const [id, count] of [["f2l", 41], ["oll", 57], ["pll", 21]] as const) {
  test(`advanced ${id} opens only its cases and returns to the active stage`, async ({ page }) => {
    await page.goto(learnUrl + "/cfop/advanced");
    const learn = page.getByTestId("v3-screen-learn");
    await learn.getByRole("link", { name: new RegExp(id, "i") }).click();
    await learn.getByRole("link", { name: /Explore/ }).click();
    const tiles = learn.locator('button[data-testid^="v3-case-tile-"]');
    await expect(tiles).toHaveCount(count);
    await expect(tiles.locator("code")).toHaveCount(0);
    await tiles.first().click();
    await expect(learn.getByTestId("v3-case-primary-alg")).toBeVisible();
    await learn.locator(".v3-case-detail-head .v3-back-btn").click();
    await learn.getByRole("button", { name: "Advanced CFOP" }).click();
    await expect(learn.locator('[aria-current="step"]')).toContainText(id.toUpperCase());
  });
}

test("Learn blocks other methods and ignores forged collection parents", async ({ page }) => {
  for (const path of ["learn/algorithm-basics", "v2/learn/notation", "learn/method/roux", "learn/2look-oll", "algorithms/zz", "v2/algorithms/roux"]) {
    await page.goto("/#/" + path);
    await expect(page.locator(".cfop-wide")).toBeVisible();
  }
  await page.goto(learnUrl + "/oll?from=zz/ocll");
  await page.getByRole("button", { name: "Advanced CFOP" }).click();
  await expect(page).toHaveURL(/#\/learn\/cfop\/advanced\/oll$/);
  await page.goto("/?cfop=1#/learn");
  await expect(page.getByTestId("v3-screen-learn").getByRole("link")).toHaveCount(3);
});

for (const width of [320, 1280]) {
  test(`corner walkthrough keeps keyboard focus and fits at ${width}px`, async ({ page }) => {
    await page.setViewportSize({ width, height: 830 });
    await page.goto(learnUrl + "/layer-by-layer/position-corners");
    const learn = page.getByTestId("v3-screen-learn");
    const next = learn.getByRole("button", { name: "Next", exact: true });
    const previous = learn.getByRole("button", { name: "Previous", exact: true });
    const select = learn.getByRole("combobox", { name: "Example" });
    const progress = learn.getByTestId("v3-stage-move-progress");
    const cue = learn.locator(".cfop-corner-action");
    await expect(select).toHaveValue("reverse");
    await expect(previous).toBeDisabled();
    await expect(cue).toContainText("green and orange");
    await expect(progress).toHaveAttribute("data-total", "3");
    await learn.getByRole("button", { name: "Play step" }).click();
    await next.press("Enter");
    await expect(next).toBeFocused();
    await expect(cue).toContainText("Match");
    await expect(progress).toHaveAttribute("data-total", "1");
    await expect(progress).toHaveAttribute("data-completed", "0");
    await previous.press("Enter");
    await expect(previous).toBeFocused();
    await expect(previous).toBeDisabled();
    for (const [id, total] of [["one", 7], ["none", 12], ["reverse", 7]] as const) {
      await select.selectOption(id);
      await expect(cue).toContainText("Look · 1 of");
      for (let i = 1; i <= total; i++) {
        await expect(cue).toContainText(`${i} of ${total}`);
        await expect(learn.locator("article")).not.toContainText(/R' D/);
        expect(await learn.evaluate(el => el.scrollWidth - el.clientWidth)).toBeLessThanOrEqual(1);
        if (id === "none" && i === 6) await expect(cue).toContainText("second pair");
        if (id === "none" && i === 7) await expect(cue).toContainText("Keep alternating");
        if (i < total) await next.press("Enter");
      }
      await expect(next).toBeDisabled();
      await expect(next).toBeFocused();
    }
  });
}
