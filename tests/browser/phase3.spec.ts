import {toggleInspection} from "./timer-helpers";
import { test, expect, type Page } from "@playwright/test";
async function openLibrary(page: Page) {
  await page.goto("/");
  await expect(
    page.getByRole("button", { name: "Copy scramble", exact: true }),
  ).toBeEnabled({ timeout: 30000 });
  await page
    .getByRole("button", { name: "Algorithms", exact: true })
    .first()
    .click();
  await expect(page.locator(".method-row")).toHaveCount(15);
}
async function openPLL(page: Page) {
  await page.getByRole("button", { name: "Browse PLL" }).click();
  await expect(page.locator(".case-tile")).toHaveCount(21);
}
test("safe navigation preserves scramble, timing, preferences and keyboard ownership", async ({
  page,
}) => {
  await page.goto("/");
  await expect(page.locator(".timer-area")).toHaveAttribute(
    "aria-disabled",
    "false",
    { timeout: 30000 },
  );
  const scramble = await page.locator(".scramble-text").textContent();
  await page.keyboard.down("Space");
  await page.waitForTimeout(350);
  await page.keyboard.up("Space");
  await expect(page.locator(".timer-area")).toHaveClass(/running/);
  await expect(
    page.getByRole("button", { name: "Algorithms", exact: true }).first(),
  ).toBeDisabled();
  await expect(page.locator(".navigation-lock")).toContainText(
    "Finish or cancel",
  );
  await page.keyboard.press("Space");
  await expect(page.locator(".solve-list>li")).toHaveCount(1);
  await expect(
    page.getByRole("button", { name: "Copy scramble", exact: true }),
  ).toBeEnabled();
  const nextScramble = await page.locator(".scramble-text").textContent();
  expect(nextScramble).not.toBe(scramble);
  const time = await page.getByTestId("timer-digits").textContent();
  await page
    .getByRole("button", { name: "Algorithms", exact: true })
    .first()
    .click();
  await expect(page.locator(".method-row")).toHaveCount(15);
  await page.locator("h1").last().focus();
  await page.keyboard.down("Space");
  await page.waitForTimeout(400);
  await page.keyboard.up("Space");
  await expect(page.locator(".timer-area")).toHaveClass(/stopped/);
  await page.getByRole("searchbox").fill("Roux ");
  await page.keyboard.press("Space");
  await expect(page.locator(".timer-area")).toHaveClass(/stopped/);
  await page
    .getByRole("button", { name: "Timer", exact: true })
    .first()
    .click();
  await expect(page.locator(".scramble-text")).toHaveText(nextScramble!);
  await expect(page.getByTestId("timer-digits")).toHaveText(time!);
  await expect(page.locator(".solve-list>li")).toHaveCount(1);
  await toggleInspection(page);
  await page.locator(".timer-area").focus();
  await page.keyboard.press("Space");
  await expect(page.locator(".timer-area")).toHaveClass(/inspecting/);
  await expect(
    page.getByRole("button", { name: "Algorithms", exact: true }).first(),
  ).toBeDisabled();
  await page.keyboard.press("Escape");
  await page
    .getByRole("button", { name: "Algorithms", exact: true })
    .first()
    .click();
  await page
    .getByRole("button", { name: "Timer", exact: true })
    .first()
    .click();
  await expect.poll(()=>page.evaluate(()=>JSON.parse(localStorage.getItem("cubelab-preferences")??"{}").inspectionEnabled??false)).toBe(true);
});
test("method stages, family overviews, searching, filters and case navigation", async ({
  page,
}) => {
  await openLibrary(page);
  await page.getByRole("searchbox").fill("Roux");
  await expect(page.locator(".method-row")).toHaveCount(2);
  await page
    .locator(".method-row")
    .filter({ has: page.getByText("Roux", { exact: true }) })
    .click();
  await expect(page.locator(".stage-list>li")).toHaveCount(4);
  await expect(page.locator(".stage-list")).toContainText("Last six edges");
  await page.getByRole("button", { name: /CMLL.*Overview only/ }).click();
  await expect(page.locator(".family-overview")).toContainText(
    "Documented, not populated",
  );
  await page.getByLabel("Algorithm family").selectOption("pll");
  await expect(page.locator(".case-tile")).toHaveCount(21);
  await page.getByLabel("Case subgroup").selectOption("Edges only");
  await expect(page.locator(".case-tile")).toHaveCount(4);
  await page.getByRole("searchbox").fill("zz");
  await expect(page.locator(".case-tile")).toHaveCount(4);
  await page.getByRole("searchbox").fill("nonesuch");
  await expect(page.locator(".library-empty")).toContainText(
    "No matching cases",
  );
  await page.getByRole("button", { name: "Reset filters" }).click();
  await page.getByRole("button", { name: "Open Aa PLL", exact: true }).click();
  await expect(page.locator(".case-detail-heading h2")).toContainText("Aa");
  await page.getByRole("button", { name: "Next case" }).click();
  await expect(page.locator(".case-detail-heading h2")).toContainText("Ab");
  await page.getByRole("button", { name: "Previous case" }).click();
  await expect(page.locator(".case-detail-heading h2")).toContainText("Aa");
  await page.getByRole("button", { name: "PLL cases" }).click();
  await expect(page.locator(".case-tile")).toHaveCount(21);
  await page.getByRole("searchbox").fill("Aa");
  await expect(page.locator(".case-tile")).toHaveCount(1);
});
test("favorites and copy persist independently of solve storage, with failure feedback", async ({
  page,
  context,
}) => {
  await context.grantPermissions(["clipboard-read", "clipboard-write"]);
  await openLibrary(page);
  await openPLL(page);
  await page.getByRole("button", { name: "Open T PLL", exact: true }).click();
  const notation = await page.getByTestId("algorithm-notation").textContent();
  await page.getByRole("button", { name: "Copy algorithm" }).click();
  expect(await page.evaluate(() => navigator.clipboard.readText())).toBe(
    notation,
  );
  await page.getByRole("button", { name: "Add T to favorites" }).click();
  await page.reload();
  await page
    .getByRole("button", { name: "Algorithms", exact: true })
    .first()
    .click();
  await openPLL(page);
  await page.getByRole("button", { name: "Favorites", exact: true }).click();
  await expect(page.locator(".case-tile")).toHaveCount(1);
  await page.getByRole("button", { name: "Open T PLL", exact: true }).click();
  await page.getByRole("button", { name: "Remove T from favorites" }).click();
  await page.getByRole("button", { name: "PLL cases" }).click();
  await expect(page.locator(".library-empty")).toContainText(
    "No matching cases",
  );
  await page.getByRole("button", { name: "Reset filters" }).click();
  await page.getByRole("button", { name: "Open H PLL", exact: true }).click();
  await page.evaluate(() => {
    Storage.prototype.setItem = () => {
      throw new DOMException("Storage full", "QuotaExceededError");
    };
  });
  await page.getByRole("button", { name: "Add H to favorites" }).click();
  await expect(page.locator(".library-note").first()).toContainText(
    "could not save",
  );
  await expect(
    page.getByRole("button", { name: "Remove H from favorites" }),
  ).toHaveAttribute("aria-pressed", "true");
});
test("real cube playback, pause, reset, speed, solved state and lazy loading", async ({
  page,
}) => {
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(e.message));
  const requests: string[] = [];
  page.on("request", (r) => requests.push(r.url()));
  await openLibrary(page);
  expect(requests.some((url) => url.includes("cubing_twisty"))).toBe(false);
  await openPLL(page);
  expect(await page.locator("twisty-player").count()).toBe(0);
  await page.getByRole("button", { name: "Open T PLL", exact: true }).click();
  await expect(
    page.getByRole("button", { name: "Play", exact: true }),
  ).toBeEnabled({ timeout: 30000 });
  const snapshot = () =>
    page.locator("twisty-player").evaluate(async (el) => {
      const p = el as HTMLElement & {
        experimentalModel: {
          currentPattern: {
            get: () => Promise<{
              patternData: unknown;
              experimentalIsSolved: (o: unknown) => boolean;
            }>;
          };
          detailedTimelineInfo: { get: () => Promise<{ timestamp: number }> };
        };
        experimentalCurrentCanvases: () => Promise<HTMLCanvasElement[]>;
      };
      const pattern = await p.experimentalModel.currentPattern.get();
      return {
        data: JSON.stringify(pattern.patternData),
        solved: pattern.experimentalIsSolved({
          ignorePuzzleOrientation: false,
          ignoreCenterOrientation: true,
        }),
        time: (await p.experimentalModel.detailedTimelineInfo.get()).timestamp,
        canvas: (await p.experimentalCurrentCanvases()).map((c) => [
          c.width,
          c.height,
        ]),
      };
    });
  await expect.poll(async () => (await snapshot()).canvas.length).toBeGreaterThan(0);
  const start = await snapshot();
  expect(start.solved).toBe(false);
  expect(start.canvas[0][0]).toBeGreaterThan(0);
  await page.waitForTimeout(300);
  expect((await snapshot()).time).toBe(0);
  await page.getByLabel("Playback speed").selectOption("2");
  await page.getByRole("button", { name: "Play", exact: true }).click();
  await expect.poll(async () => (await snapshot()).time).toBeGreaterThan(0);
  await page.getByRole("button", { name: "Pause", exact: true }).click();
  await page.waitForTimeout(100);
  const paused = await snapshot();
  await page.waitForTimeout(250);
  expect((await snapshot()).time).toBe(paused.time);
  await page.getByRole("button", { name: "Reset", exact: true }).click();
  await expect.poll(async () => (await snapshot()).data).toBe(start.data);
  await page.getByRole("button", { name: "Replay", exact: true }).click();
  await expect
    .poll(async () => (await snapshot()).solved, { timeout: 20000 })
    .toBe(true);
  await expect(page.locator(".viewer-status")).toContainText("Solved");
  await page.getByRole("button", { name: "Next case" }).click();
  await expect(page.locator(".viewer-status")).toContainText("Starting case");
  await expect(page.locator("twisty-player")).toHaveCount(1);
  await page.getByRole("button", { name: "Play", exact: true }).click();
  await page.waitForTimeout(300);
  await page
    .getByRole("button", { name: "Timer", exact: true })
    .first()
    .click();
  await page.waitForTimeout(100);
  const hiddenTime = (await snapshot()).time;
  await page.waitForTimeout(300);
  expect((await snapshot()).time).toBe(hiddenTime);
  await expect(page.locator(".timer-area")).toHaveClass(/idle/);
  expect(errors).toEqual([]);
});
test("responsive library, methods and viewer screenshots in both themes", async ({
  page,
}) => {
  test.setTimeout(120000);
  await openLibrary(page);
  for (const theme of ["light", "dark"]) {
    if (theme === "dark")
      await page.getByRole("button", { name: "Switch to dark theme" }).click();
    for (const width of [360, 390, 768, 1280, 1440]) {
      await page.setViewportSize({ width, height: 900 });
      await page
        .getByRole("button", { name: "Method explorer", exact: true })
        .click();
      await page.evaluate(() => window.scrollTo(0, 0));
      await page.evaluate(() => document.fonts.ready);
      await page.waitForTimeout(200);
      expect(
        await page.evaluate(
          () => document.documentElement.scrollWidth <= innerWidth,
        ),
      ).toBe(true);
      await page.screenshot({
        path: `outputs/phase3/methods-${theme}-${width}.png`,
        fullPage: true,
      });
      await page.getByRole("button", { name: "Browse PLL" }).click();
      await page.evaluate(() => window.scrollTo(0, 0));
      await page.waitForTimeout(200);
      expect(
        await page.evaluate(
          () => document.documentElement.scrollWidth <= innerWidth,
        ),
      ).toBe(true);
      await page.screenshot({
        path: `outputs/phase3/pll-${theme}-${width}.png`,
        fullPage: true,
      });
    }
  }
  await page.getByRole("button", { name: "Open T PLL", exact: true }).click();
  await expect(
    page.getByRole("button", { name: "Play", exact: true }),
  ).toBeEnabled();
  await page.waitForTimeout(1500);
  for (const width of [360, 390, 768, 1280, 1440]) {
    await page.setViewportSize({ width, height: 900 });
    await page.evaluate(() => window.scrollTo(0, 0));
    await page.waitForTimeout(300);
    expect(
      await page.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth,
      ),
    ).toBe(true);
    await page.screenshot({
      path: `outputs/phase3/detail-dark-${width}.png`,
      fullPage: true,
    });
  }
  await page.getByRole("button", { name: "Switch to light theme" }).click();
  for (const width of [360, 390, 768, 1280, 1440]) {
    await page.setViewportSize({ width, height: 1000 });
    await page.evaluate(() => window.scrollTo(0, 0));
    await page.waitForTimeout(300);
    expect(
      await page.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth,
      ),
    ).toBe(true);
    await page.screenshot({
      path: `outputs/phase3/detail-light-${width}.png`,
      fullPage: true,
    });
  }
  await page.getByRole("button", { name: "Play", exact: true }).click();
  await page.waitForTimeout(1000);
  await page.getByRole("button", { name: "Pause", exact: true }).click();
  await page.screenshot({
    path: "outputs/phase3/animation-1440.png",
    fullPage: true,
  });
  await page
    .getByRole("button", { name: "Timer", exact: true })
    .first()
    .click();
  await page.screenshot({
    path: "outputs/phase3/timer-1440.png",
    fullPage: true,
  });
  await page.setViewportSize({ width: 390, height: 844 });
  await page.evaluate(() => window.scrollTo(0, 0));
  await page.waitForTimeout(200);
  await page.screenshot({
    path: "outputs/phase3/timer-390.png",
    fullPage: true,
  });
  await page
    .getByRole("button", { name: "Algorithms", exact: true })
    .last()
    .click();
  await page.getByRole("button", { name: "PLL cases" }).click();
  await page.getByRole("searchbox").fill("NoSuchCase");
  await page.screenshot({
    path: "outputs/phase3/empty-390.png",
    fullPage: true,
  });
  await page.getByRole("searchbox").fill("");
  await page
    .getByRole("button", { name: "Method explorer", exact: true })
    .click();
  await page
    .locator(".method-row")
    .filter({ has: page.getByText("CFOP", { exact: true }) })
    .click();
  for (const width of [390, 1440]) {
    await page.setViewportSize({ width, height: 900 });
    await page.evaluate(() => window.scrollTo(0, 0));
    await page.waitForTimeout(200);
    await page.screenshot({
      path: `outputs/phase3/method-detail-${width}.png`,
      fullPage: true,
    });
  }
});
test("touch emulation browses and plays without triggering the timer", async ({
  browser,
}) => {
  const context = await browser.newContext({
    viewport: { width: 390, height: 844 },
    isMobile: true,
    hasTouch: true,
  });
  const page = await context.newPage();
  await openLibrary(page);
  await page.getByRole("button", { name: "Browse PLL" }).tap();
  await page.getByRole("button", { name: "Open Ua PLL", exact: true }).tap();
  await expect(
    page.getByRole("button", { name: "Play", exact: true }),
  ).toBeEnabled();
  await page.getByRole("button", { name: "Play", exact: true }).tap();
  await page.waitForTimeout(250);
  await page.getByRole("button", { name: "Pause", exact: true }).tap();
  await page.getByRole("button", { name: "Add Ua to favorites" }).tap();
  await page.getByRole("button", { name: "Timer", exact: true }).last().tap();
  await expect(page.locator(".timer-area")).toHaveClass(/idle/);
  await page.locator(".timer-area").tap();
  await expect(page.locator(".timer-area")).toHaveClass(/idle/);
  await context.close();
});
