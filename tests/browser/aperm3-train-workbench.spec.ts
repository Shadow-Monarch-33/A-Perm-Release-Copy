import { expect, test } from "@playwright/test";

for (const [width, height] of [[1280, 720], [390, 844], [320, 720]]) {
  test(`Train workbench fits its drill controls at ${width}×${height}`, async ({ page }) => {
    await page.setViewportSize({ width, height });
    for (const [mode, selector] of [
      ["recognition", ".v3-choice-grid"],
      ["recall", '[data-testid="v3-recall-reveal-btn"]'],
      ["execution", ".v3-exec-stats-block"],
    ]) {
      await page.goto(`/#/train/${mode}`);
      await expect(page.getByTestId(`v3-train-tab-${mode}`)).toHaveAttribute("aria-selected", "true");
      const control = page.locator(selector);
      await expect(control).toBeVisible();
      expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(width);
      expect(await page.locator(".v3-main").evaluate(el => el.scrollWidth - el.clientWidth)).toBeLessThanOrEqual(1);
      const phoneNav = page.locator(".v3-mobile-nav");
      const bottom = (await phoneNav.isVisible()) ? (await phoneNav.boundingBox())!.y : height;
      const bounds = (await control.boundingBox())!;
      expect(bounds.y + bounds.height).toBeLessThanOrEqual(bottom + 1);
      expect(await page.locator(".v3-main").evaluate((el) => el.scrollHeight - el.clientHeight)).toBeLessThanOrEqual(2);
    }
  });
}

test("Review progress reflects a keyboard answer and execution saves a timed attempt", async ({ page }) => {
  await page.goto("/#/train/recognition");
  await page.getByTestId("v3-train-review-10q").click();
  const track = page.locator(".v3-train-review-track");
  await expect(track.locator("[data-state=current]")).toHaveCount(1);
  await page.keyboard.press("1");
  await expect(track.locator("[data-state=correct], [data-state=missed]")).toHaveCount(1);

  await page.goto("/#/train/execution?family=oll&case=oll-27");
  const timer = page.locator(".v3-exec-timer-wrap .timer-area");
  await expect(timer).toHaveAttribute("data-timer-ready", "true");
  await timer.focus();
  await page.keyboard.down("Space");
  await expect(timer).toHaveAttribute("data-phase", "ready");
  await page.keyboard.up("Space");
  await expect(timer).toHaveAttribute("data-phase", "running");
  await page.keyboard.press("Space");
  await expect(page.locator(".v3-baseline-metrics dd").last()).toHaveText("1");
  await page.getByText("Recent attempts", { exact: true }).click();
  await expect(page.getByRole("list", { name: "Recent execution attempts" }).getByRole("listitem")).toHaveCount(1);
});

test("Recall still reveals, grades, and keeps a completed answer", async ({ page }) => {
  await page.goto("/#/train/recall");
  await page.getByTestId("v3-recall-input").fill("R U R'");
  await page.getByTestId("v3-recall-reveal-btn").click();
  await expect(page.getByTestId("v3-recall-answer")).toBeVisible();
  await page.getByTestId("v3-recall-got-btn").click();
  await expect(page.getByTestId("v3-recall-reveal-btn")).toBeVisible();
  await expect(page.locator(".v3-train-meta-strip")).toContainText("1 answered");
  await page.reload();
  await expect(page.locator(".v3-train-meta-strip")).toContainText("1 answered");
});

test("Train fills a large desktop without tinting the diagram before or after an answer", async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.emulateMedia({ colorScheme: "dark" });
  await page.goto("/#/train/recognition");

  const stage = page.locator(".v3-train-stage");
  const frame = stage.locator(".v3-train-cube-mat");
  const cube = frame.locator("svg");
  await expect(cube).toBeVisible();
  await expect(frame).toHaveCSS("background-color", "rgba(0, 0, 0, 0)");
  await expect(frame).toHaveCSS("border-top-color", "rgb(63, 81, 103)");
  const stageBox = (await stage.boundingBox())!;
  const frameBox = (await frame.boundingBox())!;
  const cubeBox = (await cube.boundingBox())!;
  expect(stageBox.width).toBeGreaterThan(1360);
  expect(stageBox.y + stageBox.height).toBeGreaterThan(870);
  expect(cubeBox.width).toBeLessThan(frameBox.width - 16);
  expect(cubeBox.height).toBeLessThan(frameBox.height - 16);

  const colors = () => cube.locator("[data-sticker]").evaluateAll((stickers) =>
    stickers.map((sticker) => getComputedStyle(sticker).fill),
  );
  const before = await colors();
  await page.keyboard.press("1");
  await expect(stage.locator(".v3-train-verdict")).toBeVisible();
  await expect(frame).toHaveCSS("background-color", "rgba(0, 0, 0, 0)");
  expect(await colors()).toEqual(before);
});

test("Recognition colors use the actual OLL facelets, preserving two-look focus masks", async ({ page }) => {
  await page.goto("/#/train/recognition?collection=full-oll");
  const diagram = page.locator(".v3-train-cube-mat .case-diagram");
  const tiles = diagram.locator("[data-sticker]");
  await expect(tiles).toHaveCount(21);
  const check = () => tiles.evaluateAll(nodes => nodes.map(n => ({
    face: n.getAttribute("data-sticker"), paint: n.getAttribute("fill")
  })));
  const full = await check();
  expect(new Set(full.map(n => n.face)).size).toBeGreaterThan(3);
  for (const n of full) expect(n.paint).toContain("--train-sticker-" + n.face);
  await page.goto("/#/train/recognition?collection=eo");
  await expect(tiles).toHaveCount(21);
  await expect(diagram.locator('[fill="var(--cube-unoriented)"]')).toHaveCount(12);
  await page.goto("/#/train/recognition?collection=cp");
  await expect(tiles).toHaveCount(21);
  await expect(diagram.locator('[fill="var(--cube-unoriented)"]')).toHaveCount(4);
  await page.goto("/#/train/recall?collection=full-oll");
  await expect(tiles).toHaveCount(21);
  await expect(diagram.locator('[fill*="--train-sticker"]')).toHaveCount(0);
});

test("unpublished CMLL and COLL sets are unavailable in Train Execution", async ({ page }) => {
  for (const family of ["cmll", "coll"]) {
    await page.goto(`/#/train/execution?family=${family}&case=old-case`);
    await expect(page.getByTestId("v3-exec-family-oll")).toHaveAttribute("aria-pressed", "true");
    await expect(page.getByTestId("v3-exec-family-pll")).toBeVisible();
    await expect(page.getByTestId("v3-exec-family-f2l")).toBeVisible();
    await expect(page.getByTestId("v3-exec-case-select")).toBeVisible();
    await expect(page.getByTestId("v3-exec-family-cmll")).toHaveCount(0);
    await expect(page.getByTestId("v3-exec-family-coll")).toHaveCount(0);
  }
});
