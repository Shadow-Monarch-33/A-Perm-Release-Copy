import { test, expect, type Page } from "@playwright/test";
import { ollCases } from "../../src/algorithms/data/oll";
async function library(page: Page) {
  await page.goto("/");
  await expect(page.locator(".timer-area")).toHaveAttribute(
    "aria-disabled",
    "false",
    { timeout: 30000 },
  );
  await page
    .getByRole("button", { name: "Algorithms", exact: true })
    .first()
    .click();
  await page.getByRole("button", { name: "Browse OLL" }).click();
  await expect(page.locator(".case-tile")).toHaveCount(57);
}
const search = (page: Page) => page.getByRole("searchbox");
const open = (page: Page, n: number) =>
  page.getByRole("button", { name: `Open OLL ${n}`, exact: true }).click();
async function state(page: Page) {
  return page.locator("twisty-player").evaluate(async (el) => {
    const p = el as HTMLElement & {
      experimentalModel: {
        currentPattern: {
          get: () => Promise<{
            patternData: Record<
              string,
              { pieces: number[]; orientation: number[] }
            >;
            experimentalIsSolved: (o: unknown) => boolean;
          }>;
        };
        detailedTimelineInfo: { get: () => Promise<{ timestamp: number }> };
      };
      experimentalCurrentCanvases: () => Promise<HTMLCanvasElement[]>;
    };
    const pattern = await p.experimentalModel.currentPattern.get();
    return {
      data: pattern.patternData,
      solved: pattern.experimentalIsSolved({
        ignorePuzzleOrientation: false,
        ignoreCenterOrientation: true,
      }),
      time: (await p.experimentalModel.detailedTimelineInfo.get()).timestamp,
      canvases: (await p.experimentalCurrentCanvases()).length,
    };
  });
}
test("CFOP OLL link, numeric/nickname search, groups, sorting and family browsing state", async ({
  page,
}) => {
  await page.goto("/");
  await page
    .getByRole("button", { name: "Algorithms", exact: true })
    .first()
    .click();
  await page
    .locator(".method-row")
    .filter({ has: page.getByText("CFOP", { exact: true }) })
    .click();
  await page.getByRole("button", { name: "OLL 57 cases", exact: true }).click();
  await expect(page.locator(".case-tile")).toHaveCount(57);
  await expect(page.getByLabel("Algorithm family")).toHaveValue("oll");
  await page.getByLabel("Case subgroup").selectOption("Cross");
  await expect(page.locator(".case-tile")).toHaveCount(7);
  await expect(page.locator(".case-tile strong").first()).toHaveText("OLL 21");
  await page.getByLabel("Case subgroup").selectOption("all");
  for (const q of ["27", "OLL 27", "Sune"]) {
    await search(page).fill(q);
    await expect(page.locator(".case-tile")).toHaveCount(1);
    await expect(page.locator(".case-tile strong")).toHaveText("OLL 27");
  }
  await search(page).fill("Antisune");
  await expect(page.locator(".case-tile strong")).toHaveText("OLL 26");
  await search(page).fill("");
  await page.getByLabel("Sort cases").selectOption("group");
  await expect(page.locator(".case-tile strong").first()).toHaveText("OLL 29");
  await page.getByLabel("Sort cases").selectOption("number");
  await search(page).fill("1");
  await expect(page.locator(".case-tile")).toHaveCount(1);
  await expect(page.locator(".case-tile strong")).toHaveText("OLL 1");
  await page.getByLabel("Algorithm family").selectOption("pll");
  await expect(page.locator(".case-tile")).toHaveCount(21);
  await page.getByLabel("Case subgroup").selectOption("Edges only");
  await expect(page.locator(".case-tile")).toHaveCount(4);
  await page.getByLabel("Algorithm family").selectOption("oll");
  await expect(search(page)).toHaveValue("1");
  await page.getByLabel("Algorithm family").selectOption("pll");
  await expect(page.getByLabel("Case subgroup")).toHaveValue("Edges only");
  await expect(page.locator(".case-tile")).toHaveCount(4);
});
test("legacy PLL favorites survive OLL edits, refresh, empty filters and exact clipboard copy", async ({
  page,
  context,
}) => {
  await context.grantPermissions(["clipboard-read", "clipboard-write"]);
  await page.addInitScript(() => {
    if (!localStorage.getItem("favorite-fixture")) {
      localStorage.setItem(
        "cubelab-algorithm-favorites",
        JSON.stringify({ version: 1, caseIds: ["pll-t"] }),
      );
      localStorage.setItem("favorite-fixture", "yes");
    }
  });
  await library(page);
  await search(page).fill("27");
  await open(page, 27);
  await page.getByRole("button", { name: "Add OLL 27 to favorites" }).click();
  await page.getByRole("button", { name: "Copy algorithm" }).click();
  expect(await page.evaluate(() => navigator.clipboard.readText())).toBe(
    ollCases[26].variants[0].notation,
  );
  await page.getByRole("button", { name: "OLL cases" }).click();
  await page.getByRole("button", { name: "Favorites", exact: true }).click();
  await expect(page.locator(".case-tile")).toHaveCount(1);
  await page.getByLabel("Algorithm family").selectOption("pll");
  await expect(page.locator(".case-tile strong")).toHaveText("T");
  await page.reload();
  await page
    .getByRole("button", { name: "Algorithms", exact: true })
    .first()
    .click();
  await page.getByRole("button", { name: "Browse OLL" }).click();
  await page.getByRole("button", { name: "Favorites", exact: true }).click();
  await expect(page.locator(".case-tile strong")).toHaveText("OLL 27");
  await open(page, 27);
  await page
    .getByRole("button", { name: "Remove OLL 27 from favorites" })
    .click();
  await page.getByRole("button", { name: "OLL cases" }).click();
  await expect(page.locator(".library-empty")).toContainText(
    "No matching cases",
  );
  expect(
    await page.evaluate(() =>
      JSON.parse(localStorage.getItem("cubelab-algorithm-favorites")!),
    ),
  ).toEqual({ version: 1, caseIds: ["pll-t"] });
  await page.locator("h1").last().focus();
  await page.keyboard.down("Space");
  await page.waitForTimeout(350);
  await page.keyboard.up("Space");
  await expect(page.locator(".timer-area")).toHaveClass(/idle/);
});
test("numbered OLL viewers match state, preserve orientation goals, reset and switch without autoplay", async ({
  page,
}) => {
  test.setTimeout(60000);
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(e.message));
  await library(page);
  for (const n of [1, 3, 26, 27, 33, 52, 57]) {
    await search(page).fill(String(n));
    await open(page, n);
    await expect(
      page.getByRole("button", { name: "Play", exact: true }),
    ).toBeEnabled({ timeout: 15000 });
    await expect
      .poll(async () => (await state(page)).canvases)
      .toBeGreaterThan(0);
    const s = await state(page);
    const record = ollCases[n - 1];
    expect(s.data.CORNERS.orientation.slice(0, 4)).toEqual(
      record.cornerOrientation,
    );
    expect(s.data.EDGES.orientation.slice(0, 4)).toEqual(
      record.edgeOrientation,
    );
    expect(s.data.CORNERS.pieces.slice(0, 4)).toEqual(record.corners);
    expect(s.time).toBe(0);
    await page.waitForTimeout(100);
    expect((await state(page)).time).toBe(0);
    await expect(page.locator("twisty-player")).toHaveCount(1);
    await expect(
      page.locator('.recognition-diagram [data-sticker="U"]'),
    ).toHaveCount(9);
    if (n === 27) {
      await page.getByLabel("Playback speed").selectOption("2");
      await page.getByRole("button", { name: "Play", exact: true }).click();
      await expect
        .poll(async () => (await state(page)).time)
        .toBeGreaterThan(0);
      await page.getByRole("button", { name: "Pause", exact: true }).click();
      await page.waitForTimeout(80);
      const t = (await state(page)).time;
      await page.waitForTimeout(120);
      expect((await state(page)).time).toBe(t);
      await page.getByRole("button", { name: "Reset", exact: true }).click();
      await expect.poll(async () => (await state(page)).data).toEqual(s.data);
      await page.getByRole("button", { name: "Replay", exact: true }).click();
      await expect(page.locator(".viewer-status")).toContainText(
        "Last layer oriented",
        { timeout: 15000 },
      );
      const result = await state(page);
      expect(result.data.CORNERS.orientation.every((n) => n === 0)).toBe(true);
      expect(result.data.EDGES.orientation.every((n) => n === 0)).toBe(true);
      expect(result.data.CORNERS.pieces.slice(4)).toEqual([4, 5, 6, 7]);
      expect(result.data.EDGES.pieces.slice(4)).toEqual([
        4, 5, 6, 7, 8, 9, 10, 11,
      ]);
      expect(result.solved).toBe(false);
    }
    await page.getByRole("button", { name: "OLL cases" }).click();
  }
  expect(errors).toEqual([]);
});
test("mobile touch browsing restores the large grid position and keeps timer input isolated", async ({
  browser,
}) => {
  const context = await browser.newContext({
    viewport: { width: 360, height: 800 },
    isMobile: true,
    hasTouch: true,
  });
  const page = await context.newPage();
  await library(page);
  await page
    .getByRole("button", { name: "Open OLL 57", exact: true })
    .scrollIntoViewIfNeeded();
  const position = await page.evaluate(() => scrollY);
  expect(position).toBeGreaterThan(1000);
  await page.getByRole("button", { name: "Open OLL 57", exact: true }).tap();
  await expect.poll(() => page.evaluate(() => scrollY)).toBe(0);
  await expect(page.locator(".case-detail-heading")).toBeVisible();
  await page.getByRole("button", { name: "Previous case" }).tap();
  await expect(page.locator(".case-detail-heading h2")).toContainText("OLL 56");
  await page.getByRole("button", { name: "Next case" }).tap();
  await expect(page.locator(".case-detail-heading h2")).toContainText("OLL 57");
  await page.getByRole("button", { name: "OLL cases" }).tap();
  await expect.poll(() => page.evaluate(() => scrollY)).toBeGreaterThan(1000);
  await page.evaluate(() => scrollTo(0, 0));
  await page.getByRole("button", { name: "Timer", exact: true }).last().tap();
  await expect(page.locator(".timer-area")).toHaveClass(/idle/);
  await context.close();
});
test("OLL visual matrix, shape filter, playback, PLL and timer captures", async ({
  page,
}) => {
  test.setTimeout(120000);
  await library(page);
  for (const theme of ["light", "dark"]) {
    if (theme === "dark")
      await page.getByRole("button", { name: "Switch to dark theme" }).click();
    for (const width of [360, 390, 768, 1280, 1440]) {
      await page.setViewportSize({ width, height: 900 });
      await page.evaluate(() => scrollTo(0, 0));
      await page.evaluate(() => document.fonts.ready);
      await page.waitForTimeout(200);
      expect(
        await page.evaluate(
          () => document.documentElement.scrollWidth <= innerWidth,
        ),
      ).toBe(true);
      await page.screenshot({
        path: `outputs/phase4a/oll-${theme}-${width}.png`,
        fullPage: true,
      });
    }
    await search(page).fill("27");
    await open(page, 27);
    await expect(
      page.getByRole("button", { name: "Play", exact: true }),
    ).toBeEnabled();
    await expect
      .poll(async () => (await state(page)).canvases)
      .toBeGreaterThan(0);
    for (const width of [360, 390, 768, 1280, 1440]) {
      await page.setViewportSize({ width, height: 900 });
      await page.evaluate(() => scrollTo(0, 0));
      await page.waitForTimeout(250);
      expect(
        await page.evaluate(
          () => document.documentElement.scrollWidth <= innerWidth,
        ),
      ).toBe(true);
      await page.screenshot({
        path: `outputs/phase4a/detail-${theme}-${width}.png`,
        fullPage: true,
      });
    }
    await page.getByRole("button", { name: "Play", exact: true }).click();
    await page.waitForTimeout(600);
    await page.getByRole("button", { name: "Pause", exact: true }).click();
    await page.screenshot({
      path: `outputs/phase4a/playback-${theme}-1440.png`,
      fullPage: true,
    });
    await page.getByRole("button", { name: "OLL cases" }).click();
    await search(page).fill("");
  }
  await page.getByLabel("Case subgroup").selectOption("Lightning bolts");
  for (const width of [390, 1440]) {
    await page.setViewportSize({ width, height: 900 });
    await page.evaluate(() => scrollTo(0, 0));
    await page.waitForTimeout(150);
    await page.screenshot({
      path: `outputs/phase4a/group-${width}.png`,
      fullPage: true,
    });
  }
  await page.getByLabel("Algorithm family").selectOption("pll");
  await page.screenshot({
    path: "outputs/phase4a/pll-1440.png",
    fullPage: true,
  });
  await page
    .getByRole("button", { name: "Timer", exact: true })
    .first()
    .click();
  await page.screenshot({
    path: "outputs/phase4a/timer-1440.png",
    fullPage: true,
  });
  await page.setViewportSize({ width: 390, height: 844 });
  await page.waitForTimeout(150);
  await page.screenshot({
    path: "outputs/phase4a/timer-390.png",
    fullPage: true,
  });
});
test("OLL and PLL diagrams and actual viewer materials use yellow U and white D", async ({
  page,
}) => {
  await library(page);
  const palette = () =>
    page.locator("twisty-player").evaluate(async (el) => {
      const p = el as HTMLElement & {
        experimentalCurrentThreeJSPuzzleObject: () => Promise<{
          kpuzzleFaceletInfo: {
            CENTERS: {
              facelet: { material: { color: { getHexString: () => string } } };
            }[][];
          };
        }>;
      };
      const puzzle = await p.experimentalCurrentThreeJSPuzzleObject();
      return puzzle.kpuzzleFaceletInfo.CENTERS.map((piece) =>
        piece[0].facelet.material.color.getHexString(),
      );
    });
  for (const family of ["oll", "pll"]) {
    if (family === "pll")
      await page.getByLabel("Algorithm family").selectOption("pll");
    await page
      .getByRole("button", {
        name: family === "oll" ? "Open OLL 27" : "Open T PLL",
        exact: true,
      })
      .click();
    await expect(
      page.getByRole("button", { name: "Play", exact: true }),
    ).toBeEnabled({ timeout: 15000 });
    const colors = await palette();
    expect(colors[0]).toBe("ffff00");
    expect(colors[5]).toBe("ffffff");
    expect(colors[2]).toBe("00ff00");
    expect(colors[3]).toBe("ff0000");
    expect(new Set(colors).size).toBe(6);
    const rgb = (hex: string) =>
      [0, 2, 4].map((i) => Number.parseInt(hex.slice(i, i + 2), 16));
    expect(rgb(colors[4])[2]).toBeGreaterThan(rgb(colors[4])[0]);
    expect(rgb(colors[4])[2]).toBeGreaterThan(rgb(colors[4])[1]);
    expect(rgb(colors[1])[0]).toBe(255);
    expect(rgb(colors[1])[1]).toBeGreaterThan(0);
    expect(rgb(colors[1])[1]).toBeLessThan(255);
    expect(rgb(colors[1])[2]).toBe(0);
    await expect(page.locator(".recognition-diagram svg")).toHaveAttribute(
      "aria-label",
      /yellow up/,
    );
    const stickers = page.locator('.recognition-diagram [data-sticker="U"]');
    await expect(stickers).toHaveCount(9);
    for (const sticker of await stickers.all())
      await expect(sticker).toHaveAttribute("fill", "#ffff00");
    await page.getByRole("button", { name: "Play", exact: true }).click();
    await page.waitForTimeout(150);
    await page.getByRole("button", { name: "Pause", exact: true }).click();
    expect(await palette()).toEqual(colors);
    await page.getByRole("button", { name: "Reset", exact: true }).click();
    expect(await palette()).toEqual(colors);
    await page
      .getByRole("button", {
        name: family === "oll" ? "OLL cases" : "PLL cases",
        exact: true,
      })
      .click();
  }
});
