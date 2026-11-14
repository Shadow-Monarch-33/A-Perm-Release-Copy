import {toggleInspection, lastPenalty} from "./timer-helpers";
import { test, expect, type Page } from "@playwright/test";
async function ready(page: Page) {
  await page.goto("/");
  await expect(
    page.getByRole("button", { name: "Copy scramble", exact: true }),
  ).toBeEnabled({ timeout: 30000 });
}
async function start(page: Page, hold = 350) {
  await page.locator(".timer-area").focus();
  await page.keyboard.down("Space");
  await page.waitForTimeout(hold);
  await page.keyboard.up("Space");
}
async function stop(page: Page) {
  await page.keyboard.press("Space");
  await expect(page.locator(".solve-list>li")).toHaveCount(1);
}
test("shared settings, persisted preferences, legacy theme, form shortcuts and manual penalties", async ({
  page,
}) => {
  await page.addInitScript(() => {
    if (!localStorage.getItem("initialized")) {
      localStorage.setItem("cubelab-theme", "dark");
      localStorage.setItem("initialized", "yes");
    }
  });
  await ready(page);
  await expect(page.locator("html")).toHaveAttribute("data-theme", "dark");
  await expect.poll(()=>page.evaluate(()=>JSON.parse(localStorage.getItem("cubelab-preferences")??"{}").inspectionEnabled??false)).toBe(false);
  await toggleInspection(page);
  await page.getByRole("button", { name: "Settings", exact: true }).click();
  const settings = page.getByRole("dialog");
  await expect(
    settings.getByRole("switch", { name: "Inspection enabled", exact: true }),
  ).toHaveAttribute("aria-checked", "true");
  await settings
    .getByRole("switch", { name: "Inspection enabled", exact: true })
    .click();
  await expect.poll(()=>page.evaluate(()=>JSON.parse(localStorage.getItem("cubelab-preferences")??"{}").inspectionEnabled??false)).toBe(false);
  await settings.getByLabel("Hold to start").selectOption("200");
  await settings
    .getByRole("switch", { name: "Hide running time", exact: true })
    .click();
  await settings.getByLabel("Theme", { exact: true }).selectOption("light");
  await settings
    .getByRole("switch", { name: "Hide running time", exact: true })
    .focus();
  await page.keyboard.press("Space");
  await expect(page.locator(".timer-area")).toHaveClass(/idle/);
  await settings
    .getByRole("switch", { name: "Hide running time", exact: true })
    .click();
  await settings.getByRole("button", { name: "Close settings" }).click();
  await page.reload();
  await expect(page.locator("html")).toHaveAttribute("data-theme", "light");
  await page.getByRole("button", { name: "Settings", exact: true }).click();
  await expect(page.getByLabel("Hold to start")).toHaveValue("200");
  await expect(
    settings.getByRole("switch", { name: "Hide running time", exact: true }),
  ).toHaveAttribute("aria-checked", "true");
  await page.getByRole("button", { name: "Close settings" }).click();
  await expect(page.locator(".timer-area")).not.toHaveAttribute("aria-disabled", "true");
  await start(page, 250);
  await expect(page.getByTestId("timer-digits")).toHaveText("Solving");
  await expect(
    page.getByRole("button", { name: "Settings", exact: true }),
  ).toBeDisabled();
  await stop(page);
  const raw = await page.getByTestId("timer-digits").textContent();
  await (await lastPenalty(page))
    .selectOption("+2");
  await expect(page.locator(".solve-list strong")).toContainText("+");
  await expect(page.getByTestId("timer-digits")).toContainText("+");
  await page.reload();
  await expect(
    (await lastPenalty(page)),
  ).toHaveValue("+2");
  await (await lastPenalty(page))
    .selectOption("dnf");
  await expect(page.locator(".solve-list strong")).toHaveText("DNF");
  await page.locator(".solve-list summary").click();
  await expect(page.locator(".solve-detail")).toContainText(`Measured ${raw}`);
});
test("inspection countdown, cumulative penalties, exact scramble, cancel and continue after DNF", async ({
  page,
}) => {
  await page.clock.install();
  await page.clock.pauseAt(new Date());
  await ready(page);
  await toggleInspection(page);
  const scramble = await page.locator(".scramble-text").textContent();
  await page.locator(".timer-area").focus();
  await page.keyboard.press("Space");
  await expect(page.locator(".timer-area")).toHaveClass(/inspecting/);
  await page.clock.runFor(8016);
  await expect(page.locator(".inspection-warning")).toHaveText(
    "8 seconds elapsed",
  );
  await page.clock.runFor(4000);
  await expect(page.locator(".inspection-warning")).toHaveText(
    "12 seconds elapsed",
  );
  await page.clock.runFor(2684);
  await page.keyboard.down("Space");
  await page.clock.runFor(300);
  await page.keyboard.up("Space");
  await expect(page.locator(".timer-area")).toHaveClass(/running/);
  await page.clock.runFor(1234);
  await stop(page);
  await expect(page.locator(".solve-list strong")).toHaveText("3.23+");
  await page.locator(".solve-list summary").click();
  await expect(page.locator(".solve-list details p")).toHaveText(scramble!);
  await expect(page.locator(".solve-detail")).toContainText(
    "Inspection 15.000s",
  );
  await (await lastPenalty(page))
    .selectOption("+2");
  await expect(page.locator(".solve-list strong")).toHaveText("5.23+");
  await (await lastPenalty(page))
    .selectOption("none");
  await expect(page.locator(".solve-list strong")).toHaveText("3.23+");
  await page.clock.runFor(400);
  await expect(
    page.getByRole("button", { name: "Copy scramble", exact: true }),
  ).toBeEnabled();
  await page.locator(".timer-area").focus();
  await page.keyboard.press("Space");
  await page.clock.runFor(17016);
  await expect(page.getByTestId("timer-digits")).toHaveText("DNF");
  await page.keyboard.down("Space");
  await page.clock.runFor(300);
  await page.keyboard.up("Space");
  await page.clock.runFor(1000);
  await page.keyboard.press("Space");
  await expect(page.locator(".solve-list>li")).toHaveCount(2);
  await expect(page.locator(".solve-list strong").first()).toHaveText("DNF");
  await page.clock.runFor(400);
  await expect(
    page.getByRole("button", { name: "Copy scramble", exact: true }),
  ).toBeEnabled();
  await page.locator(".timer-area").focus();
  await page.keyboard.press("Space");
  await page.keyboard.press("Escape");
  await expect(page.locator(".timer-area")).toHaveClass(/idle/);
  await expect(page.locator(".solve-list>li")).toHaveCount(2);
});
test("inspection interruption paths never save a solve and invalid settings fall back", async ({
  page,
}) => {
  await page.addInitScript(() =>
    localStorage.setItem(
      "cubelab-preferences",
      JSON.stringify({
        version: 1,
        holdMs: "bad",
        inspectionEnabled: true,
        theme: "invalid",
      }),
    ),
  );
  await ready(page);
  await page.locator(".timer-area")
    .click();
  await page.locator(".timer-area").dispatchEvent("pointercancel");
  await expect(page.locator(".timer-area")).toHaveClass(/idle/);
  await expect(page.locator(".solve-list>li")).toHaveCount(0);
  await page.locator(".timer-area").click();
  await expect(page.locator(".timer-area")).toHaveClass(/inspecting/);
  // Tab visibility change must NEVER interrupt inspection
  await page.evaluate(() => {
    Object.defineProperty(document, "hidden", {
      configurable: true,
      get: () => true,
    });
    document.dispatchEvent(new Event("visibilitychange"));
  });
  await expect(page.locator(".timer-area")).toHaveClass(/inspecting/);
  await page.evaluate(() => {
    Object.defineProperty(document, "hidden", {
      configurable: true,
      get: () => false,
    });
    document.dispatchEvent(new Event("visibilitychange"));
  });
  await page.keyboard.press("Escape");
  await expect(page.locator(".timer-area")).toHaveClass(/idle/);
  await expect(page.locator(".solve-list>li")).toHaveCount(0);
  await page.reload();
  await page.locator(".timer-area")
    .click();
  await page.reload();
  await expect(page.locator(".timer-area")).toHaveClass(/idle/);
  await expect(page.locator(".solve-list>li")).toHaveCount(0);
});
test("version 1 database survives a browser upgrade and penalty editing", async ({
  page,
}) => {
  await page.goto("/");
  await page.evaluate(async () => {
    await new Promise<void>((resolve, reject) => {
      const req = indexedDB.open("cubelab", 1);
      req.onsuccess = () => {
        const tx = req.result.transaction("solves", "readwrite");
        tx.objectStore("solves").put({
          id: "phase-one",
          duration: 12349.876,
          scramble: "R U R' U'",
          completedAt: 1700000000000,
        });
        tx.oncomplete = () => {
          req.result.close();
          resolve();
        };
      };
      req.onerror = () => reject(req.error);
    });
  });
  await page.reload();
  await expect(page.locator(".solve-list strong")).toHaveText("12.34");
  await (await lastPenalty(page))
    .selectOption("+2");
  // The repository publishes the result only after the IndexedDB transaction commits.
  await expect(page.locator(".solve-list strong")).toHaveText("14.34+");
  await page.reload();
  await expect(page.locator(".solve-list strong")).toHaveText("14.34+");
  await page.locator(".solve-list summary").click();
  await expect(page.locator(".solve-list details p")).toHaveText("R U R' U'");
  await expect(page.locator(".solve-detail")).toContainText("Measured 12.34");
});
test("touch inspection entry, pointer cancellation, and hold to solve", async ({
  browser,
}) => {
  const context = await browser.newContext({
    viewport: { width: 390, height: 844 },
    hasTouch: true,
    isMobile: true,
  });
  const page = await context.newPage();
  await ready(page);
  await toggleInspection(page);
  const timer = page.locator(".timer-area");
  await timer.tap();
  await expect(timer).toHaveClass(/inspecting/);
  await timer.dispatchEvent("pointercancel");
  await expect(timer).toHaveClass(/idle/);
  await timer.tap();
  await expect(timer).toHaveClass(/inspecting/);
  const rect = (await timer.boundingBox())!;
  const cdp = await context.newCDPSession(page);
  const point = { x: rect.x + rect.width / 2, y: rect.y + rect.height / 2 };
  await cdp.send("Input.dispatchTouchEvent", {
    type: "touchStart",
    touchPoints: [point],
  });
  await page.waitForTimeout(350);
  await cdp.send("Input.dispatchTouchEvent", {
    type: "touchEnd",
    touchPoints: [],
  });
  await expect(timer).toHaveClass(/running/);
  await page.touchscreen.tap(point.x, point.y);
  await expect(page.locator(".solve-list>li")).toHaveCount(1);
  await context.close();
});
test("responsive visual matrix and timer states in both themes", async ({
  page,
}) => {
  test.setTimeout(60000);
  await ready(page);
  const capture = async (name: string) => {
    await page.evaluate(() => document.fonts.ready);
    await page.waitForTimeout(180);
    await page.screenshot({
      path: `outputs/phase2/${name}.png`,
      fullPage: !name.startsWith("settings-"),
    });
    expect(
      await page.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth,
      ),
    ).toBeTruthy();
  };
  for (const theme of ["light", "dark"]) {
    await page.getByRole("button", { name: "Settings", exact: true }).click();
    await page.getByLabel("Theme", { exact: true }).selectOption(theme);
    await page.getByRole("button", { name: "Close settings" }).click();
    for (const width of [360, 390, 768, 1280, 1440]) {
      await page.setViewportSize({ width, height: width < 500 ? 780 : 900 });
      await page.waitForTimeout(32);
      await capture(`${theme}-${width}`);
      await page.getByRole("button", { name: "Settings", exact: true }).click();
      await page.waitForTimeout(32);
      await capture(`settings-${theme}-${width}`);
      await page.getByRole("button", { name: "Close settings" }).click();
    }
  }
  await page.locator(".timer-area").focus();
  await page.keyboard.down("Space");
  await page.waitForTimeout(100);
  await capture("arming-desktop");
  await page.waitForTimeout(200);
  await page.keyboard.up("Space");
  await page.waitForTimeout(4321);
  await capture("running-desktop");
  await stop(page);
  await (await lastPenalty(page))
    .selectOption("+2");
  await page.locator(".solve-list summary").click();
  await capture("stopped-desktop");
  await page.waitForTimeout(400);
  await expect(
    page.getByRole("button", { name: "Copy scramble", exact: true }),
  ).toBeEnabled();
  await toggleInspection(page);
  await page.locator(".timer-area").focus();
  await page.keyboard.press("Space");
  await page.waitForTimeout(12016);
  await capture("inspection-desktop");
  await page.setViewportSize({ width: 390, height: 780 });
  await page.waitForTimeout(32);
  await capture("inspection-mobile");
  await page.keyboard.press("Escape");
});
test("unavailable optional audio falls back to visual warnings", async ({
  page,
}) => {
  await page.addInitScript(() => {
    localStorage.setItem(
      "cubelab-preferences",
      JSON.stringify({
        version: 1,
        inspectionEnabled: true,
        inspectionWarnings: true,
        warningSound: true,
      }),
    );
    Object.defineProperty(window, "AudioContext", {
      value: class {
        constructor() {
          throw new Error("audio unavailable");
        }
      },
    });
  });
  await page.clock.install();
  await page.clock.pauseAt(new Date());
  await ready(page);
  await page.locator(".timer-area").focus();
  await page.keyboard.down("Space");
  await page.clock.runFor(1500);
  await page.keyboard.up("Space");
  await page.clock.runFor(8016);
  await expect(page.locator(".inspection-warning")).toHaveText(
    "8 seconds elapsed",
  );
  await expect(page.locator(".interruption")).toContainText(
    "Sound unavailable",
  );
});
test('failed manual edit preserves the saved penalty and raw result',async({page})=>{
 await ready(page);await start(page);await stop(page);const result=await page.locator('.solve-list strong').textContent();
 await page.evaluate(()=>{const original=IDBObjectStore.prototype.put;Object.assign(window,{restorePut:()=>{IDBObjectStore.prototype.put=original;}});IDBObjectStore.prototype.put=function(){throw new DOMException('Quota exceeded','QuotaExceededError');};});
 await (await lastPenalty(page)).selectOption('+2');await expect(page.getByRole('alert')).toContainText('Could not update the penalty');await expect((await lastPenalty(page))).toHaveValue('none');await expect(page.locator('.solve-list strong')).toHaveText(result!);
 await page.reload();await expect(page.locator('.solve-list strong')).toHaveText(result!);
});
test('captures arming without advancing into ready',async({page})=>{
 await page.setViewportSize({width:1440,height:900});await page.clock.install();await page.clock.pauseAt(new Date());await ready(page);await page.locator('.timer-area').focus();await page.keyboard.down('Space');await page.clock.runFor(100);await expect(page.locator('.timer-area')).toHaveClass(/arming/);await page.screenshot({path:'outputs/phase2/arming-desktop.png',fullPage:true});await page.keyboard.press('Escape');
});
