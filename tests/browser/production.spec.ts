import { chooseOption } from "./chooseOption";
import { test, expect, type Page } from "@playwright/test";
import { readFileSync } from "node:fs";
const policy = readFileSync("public/_headers", "utf8")
  .split("Content-Security-Policy: ")[1]
  .trim();
test.beforeEach(async ({ page }) => {
  await page.route("**/*", async (route) => {
    if (route.request().resourceType() === "document") {
      const response = await route.fetch();
      await route.fulfill({
        response,
        headers: { ...response.headers(), "content-security-policy": policy },
      });
    } else await route.continue();
  });
});
test("production scramble worker and persistent solve work without loading lesson or viewer code", async ({
  page,
}) => {
  test.setTimeout(45000);
  const errors: string[] = [];
  const requests: string[] = [];
  page.on("pageerror", (e) => errors.push(e.message));
  page.on("console", (m) => {
    if (m.type() === "error") errors.push(m.text());
  });
  page.on("request", (r) => requests.push(r.url()));
  await page.goto("/#/v2/timer");
  await expect(page.locator(".timer-area")).toHaveAttribute(
    "aria-disabled",
    "false",
    { timeout: 30000 },
  );
  expect(
    requests.some((url) =>
      /Algorithms-|CubeViewer-|twisty-dynamic-3d|cubing-twisty-index/.test(url),
    ),
  ).toBe(false);
  const scramble = await page.locator(".scramble-text").textContent();
  await page.locator(".timer-area").focus();
  await page.keyboard.down("Space");
  await page.waitForTimeout(350);
  await page.keyboard.up("Space");
  await expect(page.locator(".timer-area")).toHaveClass(/running/);
  await page.waitForTimeout(200);
  await page.keyboard.press("Space");
  await expect(page.locator(".solve-list>li")).toHaveCount(1);
  await page.locator(".timer-history-row-btn").first().click();
  await expect(page.getByTestId("solve-detail-scramble")).toHaveText(scramble!);
  await page.getByRole("button", { name: "Done", exact: true }).click();
  await expect(page.getByRole("button", { name: "Algorithms", exact: true })).toHaveCount(0);
  await page.reload();
  await expect(page.locator(".solve-list>li")).toHaveCount(1);
  expect(errors).toEqual([]);
});

test("Space times a solve after pointer-opened History, while keyboard History restores its trigger", async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 800 });
  await page.goto("/#/solve");
  const timer = page.locator("#timer");
  const history = page.getByTestId("v3-open-history-btn");
  const drawer = page.getByRole("dialog", { name: "Main Session", exact: true });
  const close = drawer.getByRole("button", { name: "Close session drawer" });
  await expect(timer).toHaveAttribute("data-timer-ready", "true");

  await history.click();
  await expect(drawer).toBeVisible();
  await close.click();
  await expect(drawer).toBeHidden();
  await page.keyboard.down("Space");
  await expect(timer).toHaveAttribute("data-phase", "ready");
  await page.keyboard.up("Space");
  await expect(timer).toHaveAttribute("data-phase", "running");
  await page.keyboard.press("Space");
  await expect(timer).toHaveAttribute("data-phase", "stopped");
  await expect(drawer).toBeHidden();
  await expect(history).toHaveAccessibleName("Solve History (1 solves)");
  await expect(timer).toHaveAttribute("data-timer-ready", "true");

  const stats = page.getByTestId("v3-baseline-strip");
  await stats.click();
  await expect(drawer).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(drawer).toBeHidden();
  await expect(timer).toBeFocused();

  await history.click();
  await expect(drawer).toBeVisible();
  await page.mouse.click(8, 300);
  await expect(drawer).toBeHidden();
  await expect(timer).toBeFocused();

  await history.focus();
  await page.keyboard.press("Space");
  await expect(drawer).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(drawer).toBeHidden();
  await expect(history).toBeFocused();
  await expect(history).toHaveAttribute("aria-expanded", "false");
  await page.keyboard.press("Space");
  await expect(drawer).toBeVisible();
  await expect(timer).toHaveAttribute("data-phase", "stopped");
});

async function setSolveInspection(page: Page, enabled: boolean) {
  await page.getByTestId("v3-topbar-account-btn").click();
  await page.getByRole("menuitem", { name: "Settings", exact: true }).click();
  const settings = page.getByRole("dialog", { name: "Settings", exact: true });
  const inspection = settings.getByRole("switch", { name: "Inspection enabled", exact: true });
  await expect(inspection).toBeVisible();
  if ((await inspection.getAttribute("aria-checked")) !== String(enabled)) {
    await inspection.click();
  }
  await expect(inspection).toHaveAttribute("aria-checked", String(enabled));
  await settings.getByRole("button", { name: "Close settings" }).click();
}

async function expectInspectionHoldOverlay(page: Page, result: string) {
  const timer = page.locator("#timer");
  const digits = timer.getByTestId("timer-digits");
  await expect(timer).toHaveAttribute("data-phase", "inspection-start");
  await expect(timer).toHaveAttribute("data-immersive", "true");
  await expect(digits).toHaveText(result);
  await expect(timer.locator(".timer-status")).toHaveText("Release to inspect");
  await expect(timer.locator(".timer-status")).toHaveClass(/sr-only/);
  await expect(timer.locator(".timer-hint")).toHaveCount(0);
  const geometry = await timer.evaluate((el) => {
    const rect = el.getBoundingClientRect();
    const value = el.querySelector(".timer-digits")!.getBoundingClientRect();
    const corners = [[1, 1], [innerWidth - 2, 1], [1, innerHeight - 2], [innerWidth - 2, innerHeight - 2]];
    return {
      overlay: rect.toJSON(),
      value: value.toJSON(),
      viewport: [innerWidth, innerHeight],
      uncovered: corners.flatMap(([x, y]) => {
        const target = document.elementFromPoint(x, y);
        return el.contains(target) ? [] : [`${x},${y}: ${target?.outerHTML.slice(0, 240)}`];
      }),
    };
  });
  const { overlay, value, viewport: [width, height] } = geometry;
  expect(overlay.x).toBeCloseTo(0, 0);
  expect(overlay.y).toBeCloseTo(0, 0);
  expect(overlay.width).toBeCloseTo(width, 0);
  expect(overlay.height).toBeCloseTo(height, 0);
  expect(value.left).toBeGreaterThanOrEqual(0);
  expect(value.right).toBeLessThanOrEqual(width);
  expect(geometry.uncovered).toEqual([]);
}

test("Solve inspection holds the previous time fullscreen until Space release", async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 800 });
  await page.emulateMedia({ colorScheme: "dark" });
  await page.goto("/#/solve");
  const timer = page.locator("#timer");
  const digits = timer.getByTestId("timer-digits");
  await expect(timer).toHaveAttribute("data-timer-ready", "true");
  await setSolveInspection(page, true);
  await timer.focus();

  await page.keyboard.down("Space");
  await expect(timer).toHaveAttribute("data-phase", "inspection-start");
  await page.keyboard.press("Escape");
  await page.keyboard.up("Space");
  await expect(timer).toHaveAttribute("data-phase", "idle");

  await page.keyboard.down("Space");
  await page.waitForTimeout(1100);
  await expectInspectionHoldOverlay(page, "0.00");
  await page.keyboard.up("Space");
  await expect(timer).toHaveAttribute("data-phase", "inspecting");
  await expect(digits).toHaveText("15");
  await expect(digits).toHaveCSS("color", "rgb(52, 211, 153)");

  await page.keyboard.down("Space");
  await expect(timer).toHaveAttribute("data-phase", "arming");
  await expect(digits).toHaveCSS("color", "rgb(144, 150, 161)");
  await expect(timer).toHaveAttribute("data-phase", "ready");
  await expect(digits).toHaveCSS("color", "rgb(52, 211, 153)");
  await page.keyboard.up("Space");
  await expect(timer).toHaveAttribute("data-phase", "running");
  await page.keyboard.press("A");
  await expect(timer).toHaveAttribute("data-phase", "stopped");
  const history = page.getByTestId("v3-open-history-btn");
  await expect(history).toHaveAccessibleName("Solve History (1 solves)");
  await page.getByRole("group", { name: "Result penalty" }).getByRole("button", { name: "+2", exact: true }).click();
  await expect(digits).toHaveText(/\d+\.\d{2}\+$/);
  const lastResult = await digits.innerText();
  // The short post-stop guard is independent of inspection.
  await page.waitForTimeout(320);
  await expect(timer).toHaveAttribute("data-timer-ready", "true");
  await timer.focus();
  await page.keyboard.down("Space");
  await expectInspectionHoldOverlay(page, lastResult);
  await page.keyboard.press("Escape");
  await page.keyboard.up("Space");
  await expect(timer).toHaveAttribute("data-phase", "stopped");
  await expect(digits).toHaveText(lastResult);

  await page.getByRole("button", { name: /^Select session \(recording\)/ }).click();
  await page.getByRole("textbox", { name: "New session name" }).fill("Empty beta session");
  await page.getByRole("button", { name: "Create", exact: true }).click();
  await expect(history).toHaveAccessibleName("Solve History (0 solves)");
  await page.getByRole("button", { name: "Close session selector" }).click();
  await timer.focus();
  await page.keyboard.down("Space");
  await expectInspectionHoldOverlay(page, "0.00");
  await page.keyboard.up("Space");
  await expect(digits).toHaveText("15");
});

test.describe("Solve timer touch at phone size", () => {
  test.use({ hasTouch: true, isMobile: true, viewport: { width: 390, height: 844 } });

  test("touch starts inspection only on lift and keeps the inspection-off Ready cue", async ({ page, context }) => {
    await page.goto("/#/solve");
    const timer = page.locator("#timer");
    await expect(timer).toHaveAttribute("data-timer-ready", "true");
    await setSolveInspection(page, true);

    const cdp = await context.newCDPSession(page);
    async function touch(type: "touchStart" | "touchEnd" | "touchCancel") {
      const box = await timer.boundingBox();
      if (!box) throw new Error("Timer surface is not visible");
      await cdp.send("Input.dispatchTouchEvent", {
        type,
        touchPoints: type === "touchStart" ? [{ x: box.x + box.width / 2, y: box.y + box.height / 2 }] : [],
      });
    }

    await touch("touchStart");
    await expect(timer).toHaveAttribute("data-phase", "inspection-start");
    await touch("touchCancel");
    await expect(timer).toHaveAttribute("data-phase", "idle");

    await touch("touchStart");
    await page.waitForTimeout(1100);
    await expectInspectionHoldOverlay(page, "0.00");
    await touch("touchEnd");
    await expect(timer).toHaveAttribute("data-phase", "inspecting");
    await expect(timer.getByTestId("timer-digits")).toHaveText("15");
    await touch("touchStart");
    await expect(timer).toHaveAttribute("data-phase", "ready");
    await touch("touchEnd");
    await expect(timer).toHaveAttribute("data-phase", "running");
    await timer.tap();
    await expect(timer).toHaveAttribute("data-phase", "stopped");
    await expect(page.getByTestId("v3-open-history-btn")).toHaveAccessibleName("Solve History (1 solves)");
    await page.getByRole("group", { name: "Result penalty" }).getByRole("button", { name: "DNF", exact: true }).tap();
    await expect(timer.getByTestId("timer-digits")).toHaveText("DNF");
    await page.waitForTimeout(320);
    await touch("touchStart");
    await expectInspectionHoldOverlay(page, "DNF");
    await touch("touchCancel");
    await expect(timer).toHaveAttribute("data-phase", "stopped");
    await expect(timer.getByTestId("timer-digits")).toHaveText("DNF");

    await setSolveInspection(page, false);
    await touch("touchStart");
    await expect(timer).toHaveAttribute("data-phase", "ready");
    await expect(timer.getByText("Ready. Release to start", { exact: true })).toBeVisible();
    await touch("touchEnd");
    await expect(timer).toHaveAttribute("data-phase", "running");
    await timer.tap();
    await expect(timer).toHaveAttribute("data-phase", "stopped");
    await expect(page.getByTestId("v3-open-history-btn")).toHaveAccessibleName("Solve History (2 solves)");
  });
});

test.describe("Settings after a stale bundle", () => {
  // Exercise the server's fallback response directly, without a prior PWA cache hit.
  test.use({ serviceWorkers: "block" });

  test("keeps Settings usable and recovers backup tools on deliberate refresh", async ({ page }) => {
    let staleBundle = true;
    let staleAssetResponses = 0;
    let navigations = 0;
    const pageErrors: string[] = [];
    page.on("pageerror", (error) => pageErrors.push(error.message));
    page.on("request", (request) => {
      if (request.isNavigationRequest() && request.frame() === page.mainFrame()) navigations += 1;
    });
    await page.route("**/assets/DataTransfer-*.js", (route) => {
      if (!staleBundle) return route.continue();
      staleAssetResponses += 1;
      return route.fulfill({
        contentType: "text/html",
        body: "<!doctype html><title>SPA fallback instead of the previous asset</title>",
      });
    });

    await page.setViewportSize({ width: 1280, height: 800 });
    await page.goto("/#/solve");
    const timer = page.locator("#timer");
    await expect(timer).toHaveAttribute("data-timer-ready", "true");
    await timer.focus();
    await page.keyboard.down("Space");
    await expect(timer).toHaveAttribute("data-phase", "ready");
    await page.keyboard.up("Space");
    await expect(timer).toHaveAttribute("data-phase", "running");
    await page.keyboard.press("Space");
    const history = page.getByTestId("v3-open-history-btn");
    await expect(history).toHaveAccessibleName("Solve History (1 solves)");

    const openSettings = async () => {
      await page.getByTestId("v3-topbar-account-btn").click();
      await page.getByRole("menuitem", { name: "Settings", exact: true }).click();
    };
    await openSettings();
    const settings = page.getByRole("dialog", { name: "Settings", exact: true });
    await expect(settings.getByRole("alert")).toHaveText("Backup tools couldn’t load.");
    expect(staleAssetResponses).toBe(1);
    await expect(settings.getByRole("heading", { name: "Appearance" })).toBeVisible();
    await chooseOption(settings.getByLabel("Theme", { exact: true }), "dark");
    await expect(page.locator("html")).toHaveAttribute("data-theme", "dark");
    expect(navigations).toBe(1);
    expect(pageErrors).toEqual([]);

    staleBundle = false;
    await settings.getByRole("button", { name: "Refresh A Perm" }).click();
    await expect.poll(() => navigations).toBe(2);
    await expect(settings).toBeHidden();
    await expect(history).toHaveAccessibleName("Solve History (1 solves)");
    await expect(page.locator("html")).toHaveAttribute("data-theme", "dark");
    await openSettings();
    await expect(settings.getByTestId("backup-export-btn")).toBeEnabled();
    await expect(settings.getByTestId("backup-import-btn")).toBeVisible();
    await expect(settings.getByRole("alert")).toHaveCount(0);
    expect(pageErrors).toEqual([]);
  });
});

test("practice keeps its case diagram and notation if the optional viewer chunk cannot load", async ({ page }) => {
  await page.route("**/CubeViewer-*.js", (route) => route.abort());
  await page.goto("/#/v2/practice/recall");
  await chooseOption(page.getByLabel("Practice collection", { exact: true }), "eo");
  await page.getByRole("button", { name: "Start practice", exact: true }).click();
  await page.getByRole("button", { name: "Reveal algorithm", exact: true }).click();
  await page.getByText("Holding & playback", { exact: true }).click();
  await page.getByRole("button", { name: "Show playback", exact: true }).click();
  await expect(page.getByText("Cube could not load. The verified notation remains available.")).toBeVisible();
  await expect(page.locator(".practice-diagram svg")).toBeVisible();
  await expect(page.locator(".algorithm-notation")).not.toBeEmpty();
  await page.getByRole("button", { name: "Timer", exact: true }).first().click();
  await expect(page.locator(".timer-area")).toBeVisible();
});

test('production timer preview, statistics and pointer Space ownership work under CSP',async({page})=>{
 const errors:string[]=[];const requests:string[]=[];page.on('pageerror',e=>errors.push(e.message));page.on('request',r=>requests.push(r.url()));await page.goto('/#/v2/timer');await expect(page.locator('.timer-area')).toHaveAttribute('aria-disabled','false',{timeout:30000});await expect(page.locator('.scramble-preview rect')).toHaveCount(54);expect(requests.some(url=>/CubeViewer-|twisty-dynamic-3d/.test(url))).toBe(false);
 await page.getByRole('button',{name:'New scramble',exact:true}).click();await expect(page.locator('.timer-area')).toHaveAttribute('aria-disabled','false');await page.keyboard.down('Space');await expect(page.locator('.timer-area')).toHaveClass(/ready/);await page.keyboard.up('Space');await expect(page.locator('.timer-area')).toHaveClass(/running/);await page.keyboard.press('Space');await expect(page.locator('.post-solve-actions')).toBeVisible();await page.getByRole('button',{name:'+2',exact:true}).click();await expect(page.getByTestId('timer-digits')).toContainText('+');await expect(page.locator('.timer-statistics dd').last()).not.toHaveText('—');expect(errors).toEqual([]);
});
test('production Practice stays lazy, saves both modes and plays randomized stage setups under CSP',async({page})=>{
 test.setTimeout(60000);const requests:string[]=[],errors:string[]=[];page.on('request',r=>requests.push(r.url()));page.on('pageerror',e=>errors.push(e.message));
 await page.goto('/#/v2/timer');await expect(page.locator('.timer-area')).toHaveAttribute('aria-disabled','false',{timeout:30000});expect(requests.some(url=>/Practice-|Question-|CubeViewer-|twisty-dynamic-3d/.test(url))).toBe(false);
 await page.getByRole('button',{name:'Practice',exact:true}).first().click();await chooseOption(page.getByLabel('Practice collection',{exact:true}), 'cp');await page.getByRole('button',{name:'Start practice',exact:true}).click();await expect(page.locator('.practice-answers button').first()).toBeEnabled();await expect(page.locator('.practice-answers button')).toHaveCount(2);expect(requests.some(url=>/CubeViewer-|twisty-dynamic-3d/.test(url))).toBe(false);
 await page.locator('.practice-answers button').first().click();await expect(page.locator('.practice-feedback')).toBeVisible();await page.getByRole('button',{name:'End session',exact:true}).click();await expect(page.locator('.practice-results dd').first()).toHaveText('1');
 await page.getByRole('button',{name:'New session',exact:true}).click();await chooseOption(page.getByLabel('Practice mode',{exact:true}), 'recall');await chooseOption(page.getByLabel('Practice collection',{exact:true}), 'eo');await page.getByRole('button',{name:'Start practice',exact:true}).click();await page.getByRole('button',{name:'Reveal algorithm',exact:true}).click();await page.getByText('Holding & playback',{exact:true}).click();await page.getByRole('button',{name:'Show playback',exact:true}).click();await expect(page.locator('.viewer-status')).toContainText('Starting case',{timeout:15000});await chooseOption(page.getByLabel('Playback speed'), '2');await page.getByRole('button',{name:'Play',exact:true}).click();await expect(page.locator('.viewer-status')).toContainText('Edges oriented',{timeout:20000});
 await page.getByRole('button',{name:'Got it',exact:true}).click();await expect(page.locator('.practice-feedback')).toContainText('Marked Got it');await page.reload();await page.getByRole('button',{name:'Practice',exact:true}).first().click();await expect(page.locator('.practice-feedback')).toContainText('Marked Got it');await expect(page.locator('.timer-area')).toHaveClass(/idle/);expect(errors).toEqual([]);
});

test("production Train can load shared case data under the release CSP", async ({ page, request }) => {
  const requests: string[] = [];
  const errors: string[] = [];
  page.on("request", (req) => requests.push(req.url()));
  page.on("pageerror", (error) => errors.push(error.message));
  await page.goto("/#/solve");
  await expect(page.locator("#timer")).toHaveAttribute("data-timer-ready", "true", { timeout: 30000 });
  expect(requests.some((url) => url.includes("/algorithms/"))).toBe(false);

  await page.goto("/#/train/execution?family=f2l");
  const figure = page.getByTestId("v3-exec-case-figure");
  await expect(figure).toBeVisible();
  const previewFormat = page.getByRole("group", { name: "Execution preview format" });
  await previewFormat.getByRole("button", { name: "2D", exact: true }).click();
  await expect(figure.locator("svg.f2l-case-diagram")).toBeVisible();
  expect(requests.some((url) => url.endsWith("/algorithms/f2l-v1.json"))).toBe(true);

  for (const [family, label] of [["coll", "COLL"], ["cmll", "CMLL"], ["oll", "OLL"], ["pll", "PLL"]]) {
    await page.getByRole("group", { name: "Execution family" }).getByRole("button", { name: label, exact: true }).click();
    await expect(page).toHaveURL(new RegExp("[?&]family=" + family + "(?:&|$)"));
    await expect(page.getByTestId("v3-exec-case-select")).toBeEnabled();
    await previewFormat.getByRole("button", { name: "2D", exact: true }).click();
    await expect(figure.locator("svg")).toBeVisible();
  }
  const dataset = await request.get("/algorithms/f2l-v1.json");
  expect(dataset.headers()["content-type"]).toContain("json");
  expect((await dataset.json()).cases).toHaveLength(41);
  const license = await request.get("/algorithms/LICENSE-Logiqx.txt");
  expect(await license.text()).toContain("GNU GENERAL PUBLIC LICENSE");
  expect(errors).toEqual([]);
});

test('production Execution stays lazy and saves an isolated self-timed variant under CSP',async({page})=>{
 const urls:string[]=[],errors:string[]=[];page.on('request',r=>urls.push(r.url()));page.on('pageerror',e=>errors.push(e.message));await page.goto('/#/v2/timer');await expect(page.locator('.timer-page .timer-area')).toHaveAttribute('aria-disabled','false',{timeout:30000});expect(urls.some(u=>/Execution-/.test(u))).toBe(false);
 await page.getByRole('button',{name:'Practice',exact:true}).first().click();await chooseOption(page.getByLabel('Practice mode').filter({visible:true}), 'execution');await expect(page.locator('#execution-timer')).toHaveAttribute('aria-disabled','false');expect(urls.some(u=>/twisty-dynamic-3d/.test(u))).toBe(false);await page.keyboard.down('Space');await expect(page.locator('#execution-timer')).toHaveClass(/ready/);await page.keyboard.up('Space');await expect(page.locator('#execution-timer')).toHaveClass(/running/);await expect(page.getByRole('button',{name:'Timer',exact:true}).first()).toBeDisabled();await page.keyboard.press('Space');await expect(page.locator('.execution-history li')).toHaveCount(1);await expect(page.getByLabel('Execution variant')).toHaveCount(0);await chooseOption(page.getByLabel('Execution case'), {index:2});await expect(page.locator('.execution-history li')).toHaveCount(0);await expect(page.locator('.timer-page .timer-area')).toHaveClass(/idle/);expect(errors).toEqual([]);
});

test('production Challenges create a fixed daily entry and recover it without a free retry',async({page})=>{
 const errors:string[]=[];page.on('pageerror',e=>errors.push(e.message));await page.goto('/#/v2/timer');await page.getByRole('button',{name:'Compete',exact:true}).first().click();await page.getByLabel('Compete sections').getByRole('button',{name:'Challenges',exact:true}).click();await page.getByRole('button',{name:'Start Daily'}).click();await expect(page.locator('.challenge-arena .timer-area')).toHaveAttribute('aria-disabled','false');await page.reload();await page.getByRole('button',{name:'Continue',exact:true}).click();await expect(page.locator('.challenge-arena')).toContainText('DNF');await page.getByTestId('mp-result-ok').click();await expect(page.locator('.challenge-arena')).toContainText('Attempt 2 of 5');expect(errors).toEqual([]);
});

test("unknown hash links, including the dev gallery, show a friendly missing page instead of silently opening the timer", async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 640 });
  for (const path of ["/#/obsolete-screen", "/#/dev/primitives"]) {
    await page.goto(path);
    const heading = page.getByRole("heading", { name: "Page not found", exact: true });
    await expect(heading).toBeVisible();
    await expect(heading).toBeFocused();
    await expect(page).toHaveURL(url => url.hash === path.slice(1));
    await expect(page.getByText(/Design Primitives/i)).toHaveCount(0);
    await expect(page.locator("#timer")).toHaveCount(0);
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(320);
  }
  await page.getByRole("link", { name: "Go to Solve" }).press("Enter");
  await expect(page).toHaveURL(/#\/solve$/);
  await expect(page.locator("#timer")).toHaveAttribute("data-timer-ready", "true");
});

test("standalone production 404 document offers Solve with scripting disabled", async ({ browser, baseURL }) => {
  const context = await browser.newContext({ baseURL, javaScriptEnabled: false, colorScheme: "dark", viewport: { width: 320, height: 640 } });
  try {
    const page = await context.newPage();
    await page.goto("/404.html");
    await expect(page.getByRole("heading", { name: "Page not found" })).toBeVisible();
    await expect(page.getByRole("link", { name: "Go to Solve" })).toHaveAttribute("href", "/#/solve");
    await expect(page.locator("script")).toHaveCount(0);
    await expect(page.locator('meta[name="robots"]')).toHaveAttribute("content", "noindex");
  } finally {
    await context.close();
  }
});

test("a failed screen download has an explicit refresh and preserves a completed solve", async ({ page }) => {
  await page.goto("/#/solve");
  const timer = page.locator("#timer");
  await expect(timer).toHaveAttribute("data-timer-ready", "true");
  await timer.focus();
  await page.keyboard.down("Space");
  await expect(timer).toHaveAttribute("data-phase", "ready");
  await page.keyboard.up("Space");
  await expect(timer).toHaveAttribute("data-phase", "running");
  await page.keyboard.press("Space");
  await expect(page.getByTestId("v3-open-history-btn")).toHaveAccessibleName("Solve History (1 solves)");

  const missingKeyboard = "**/assets/KeyboardSolve-*.js";
  await page.route(missingKeyboard, route => route.abort("failed"));
  await page.goto("/#/solve/keyboard");
  const recovery = page.getByRole("heading", { name: "This screen couldn’t open" });
  await expect(recovery).toBeFocused();
  await expect(page.getByText(/Failed to fetch dynamically imported module|Unexpected Application Error/i)).toHaveCount(0);
  await page.unroute(missingKeyboard);
  await page.getByRole("button", { name: "Refresh page" }).click();
  await expect(page.getByRole("heading", { name: "Keyboard Cube", exact: true })).toHaveCount(1);
  await page.goto("/#/solve");
  await expect(page.getByTestId("v3-open-history-btn")).toHaveAccessibleName("Solve History (1 solves)");
});

for (const viewport of [{ width: 320, height: 640 }, { width: 640, height: 360 }, { width: 1440, height: 900 }]) {
  for (const colorScheme of ["light", "dark"] as const) {
    test("beta Learn is centered and links to Train at " + viewport.width + "px in " + colorScheme, async ({ page }, info) => {
      await page.setViewportSize(viewport);
      await page.emulateMedia({ colorScheme, reducedMotion: "reduce" });
      await page.goto("/");
      await page.getByRole("button", { name: "Learn, coming soon" }).press("Enter");
      await expect(page).toHaveURL(/#\/learn$/);
      await expect(page.locator("html")).toHaveAttribute("data-theme", colorScheme);
      const placeholder = page.getByRole("region", { name: "Learn", exact: true });
      const title = placeholder.getByRole("heading", { name: "Coming soon", exact: true });
      const cta = placeholder.getByRole("button", { name: "Go to Train", exact: true });
      await expect(title).toBeVisible();
      await expect(title).toBeFocused();
      await expect(title).toHaveCSS("outline-style", "none");
      await expect(cta).toBeVisible();
      const readLayout = () => title.evaluate((heading) => {
        const title = heading.getBoundingClientRect();
        const workspace = heading.closest("main")!.getBoundingClientRect();
        const nav = document.querySelector(".v3-mobile-nav");
        const mobileNavTop = nav?.getBoundingClientRect().top || workspace.bottom;
        const button = heading.nextElementSibling!.getBoundingClientRect();
        return {
          xOff: Math.abs((title.left + title.right) / 2 - (workspace.left + workspace.right) / 2),
          yOff: Math.abs((title.top + title.bottom) / 2 - window.innerHeight / 2),
          fontSize: parseFloat(getComputedStyle(heading).fontSize),
          headlineHeight: title.height,
          labelFontSize: parseFloat(getComputedStyle(heading.previousElementSibling!).fontSize),
          buttonHeight: button.height,
          buttonBottom: button.bottom,
          visibleBottom: mobileNavTop,
          scrollWidth: document.documentElement.scrollWidth,
        };
      });
      await expect.poll(async () => {
        const { xOff, yOff } = await readLayout();
        return Math.max(xOff, yOff);
      }).toBeLessThanOrEqual(2);
      const layout = await readLayout();
      expect(layout.fontSize).toBeGreaterThanOrEqual(viewport.width < 768 ? 46 : 110);
      expect(layout.headlineHeight).toBeLessThanOrEqual(layout.fontSize * 1.1);
      expect(layout.labelFontSize).toBeGreaterThanOrEqual(viewport.width < 768 ? 16 : 20);
      expect(layout.buttonHeight).toBeGreaterThanOrEqual(44);
      expect(layout.buttonBottom).toBeLessThan(layout.visibleBottom);
      expect(layout.scrollWidth).toBeLessThanOrEqual(viewport.width);
      if (process.env.CAPTURE_VISUALS === "1") {
        await page.screenshot({ path: info.outputPath("learn-coming-soon.png") });
      }

      await page.keyboard.press("Tab");
      await expect(cta).toBeFocused();
      await expect(cta).toHaveCSS("outline-style", "solid");
      await page.keyboard.press("Enter");
      await expect(page).toHaveURL(/#\/train/);
      await expect(title).toHaveCount(0);
    });
  }
}

test("modern and legacy lesson links open only the closed beta page", async ({ page }) => {
  const requests: string[] = [];
  const errors: string[] = [];
  page.on("request", (req) => requests.push(req.url()));
  page.on("pageerror", (error) => errors.push(error.message));
  for (const link of [
    "/#/learn/notation",
    "/#/learn/algorithm-basics",
    "/#/learn/method/petrus?stage=belt",
    "/#/learn/oll/oll-27",
    "/#/algorithms",
    "/#/algorithms/library/oll/two",
    "/#/v2/algorithms",
    "/#/v2/algorithms/cfop/pll/full/T",
    "/#/v2/learn/notation",
    "/learn/notation",
    "/algorithms/cfop/pll",
    "/v2/algorithms/roux/cmll",
  ]) {
    await page.goto(link);
    await expect(page.locator("#root")).toHaveText("Lmao nice try");
    await expect(page.getByRole("heading", { name: "Lmao nice try", exact: true })).toBeVisible();
    await expect(page.getByTestId("v3-screen-learn")).toHaveCount(0);
  }
  await page.reload();
  await expect(page.locator("#root")).toHaveText("Lmao nice try");
  await page.goto("/learn");
  await expect(page.getByText("Coming soon", { exact: true })).toBeVisible();
  expect(requests.some((url) => /\/(?:LearnView|Algorithms|ImportedCollection)-|\/algorithms\/[^#/]+\.json/i.test(url))).toBe(false);
  expect(errors).toEqual([]);
});
