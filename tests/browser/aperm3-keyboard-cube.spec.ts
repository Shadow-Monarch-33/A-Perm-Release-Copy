import { expect, test, type Page } from "@playwright/test";
import type { TwistyPlayer } from "cubing/twisty";

test.use({ launchOptions: { args: ["--enable-unsafe-swiftshader"] } });
const faceKeys: Record<string, string[]> = {
  R:["KeyI","KeyK"], L:["KeyD","KeyE"], U:["KeyJ","KeyF"], D:["KeyS","KeyL"],
  F:["KeyH","KeyG"], B:["KeyW","KeyO"],
};
const state = (page:Page) => page.locator(".keyboard-stage");
const inverseCodes = (scramble:string) => scramble.split(/\s+/).reverse().flatMap(s => s.endsWith("2") ? [faceKeys[s[0]][0],faceKeys[s[0]][0]] : [faceKeys[s[0]][s.endsWith("'") ? 0 : 1]]);
const renderMatches = (page: Page, alg: string) => page.locator(".keyboard-cube-viewport twisty-player").evaluate(async (p, notation) => {
  const cube = p as TwistyPlayer;
  const pattern = await cube.experimentalModel.currentPattern.get();
  return pattern.isIdentical(pattern.kpuzzle.defaultPattern().applyAlg(notation));
}, alg);

test("keyboard solves use the actual 3D state, keep rapid moves, and leave physical solves alone", async ({page}) => {
  const errors:string[]=[]; page.on("pageerror",e=>errors.push(e.message));
  await page.goto("/#/solve");
  const timer=page.locator("#timer");
  await expect(timer).toHaveAttribute("data-timer-ready","true",{timeout:25000});
  await page.keyboard.down("Space");
  await expect(timer).toHaveAttribute("data-phase","ready");
  await page.keyboard.up("Space");
  await expect(timer).toHaveAttribute("data-phase","running");
  await page.keyboard.press("KeyX");
  await expect(page.getByTestId("v3-open-history-btn")).toHaveAccessibleName("Solve History (1 solves)");
  const physical=page.getByTestId("v3-scramble-text");
  await expect(timer).toHaveAttribute("data-timer-ready","true");
  const savedScramble=await physical.innerText();
  await page.getByRole("button",{name:"Keyboard Cube",exact:true}).click();
  await expect(page).toHaveURL(/#\/solve\/keyboard$/);
  await expect(page.getByRole("button",{name:"Scramble",exact:true})).toBeEnabled({timeout:22000});
  await expect(timer).not.toBeVisible();
  await page.keyboard.press("Space");
  await expect(state(page)).toHaveAttribute("data-state","scrambling",{timeout:22000});
  const text=await page.getByLabel("Keyboard scramble").innerText();
  await page.keyboard.press("KeyI");
  await expect(page.locator(".keyboard-clock small")).toHaveText("0 turns");
  await expect.poll(async () => {
    return !(await renderMatches(page,"")) && !(await renderMatches(page,text));
  }, { timeout:2600 }).toBe(true);
  await expect(state(page)).toHaveAttribute("data-state","ready",{timeout:22000});
  await expect.poll(()=>renderMatches(page,text)).toBe(true);
  await page.keyboard.press("Semicolon");
  await expect(state(page)).toHaveAttribute("data-state","ready");
  await expect.poll(()=>renderMatches(page,`${text} y`)).toBe(true);
  await page.keyboard.press("KeyA");

  const inverse=inverseCodes(text);
  await page.evaluate((codes) => {
    for(const code of codes)window.dispatchEvent(new KeyboardEvent("keydown",{code,key:code[3].toLowerCase(),bubbles:true,cancelable:true}));
  },inverse.slice(0,4));
  await expect(state(page)).toHaveAttribute("data-state","running");
  await page.evaluate((codes) => {
    for(const code of codes)window.dispatchEvent(new KeyboardEvent("keydown",{code,key:code[3].toLowerCase(),bubbles:true,cancelable:true}));
  },inverse.slice(4));
  await expect(state(page)).toHaveAttribute("data-state","finished");
  await expect(page.locator(".keyboard-clock small")).toContainText(`${inverse.length} turns`);
  await expect.poll(()=>renderMatches(page,"")).toBe(true);
  const historyButton = page.getByRole("button", {name: "Keyboard history (1 solve)"});
  await historyButton.click();
  const drawer = page.getByRole("dialog", {name: "Keyboard history"});
  await expect(drawer.locator(".keyboard-history li")).toHaveCount(1);
  await page.keyboard.press("Escape");
  await expect(drawer).toBeHidden();
  await expect(historyButton).toBeFocused();
  await page.getByRole("button",{name:"Back to timer",exact:true}).click();
  await expect(page.getByTestId("v3-open-history-btn")).toHaveAccessibleName("Solve History (1 solves)");
  await expect(physical).toHaveText(savedScramble);

  await page.goto("/#/solve/keyboard");
  await expect(page.getByRole("button", {name: "Keyboard history (1 solve)"})).toBeVisible();
  expect(errors).toEqual([]);
});

test("compact keyboard mode protects shortcuts and can cancel inspection", async ({page}) => {
  await page.setViewportSize({width:390,height:844});
  await page.goto("/#/solve/keyboard");
  await expect(page.getByRole("button",{name:"Scramble",exact:true})).toBeEnabled({timeout:22000});
  expect(await page.evaluate(()=>document.documentElement.scrollWidth)).toBe(390);
  await page.getByRole("button",{name:"Inspection off"}).click();
  await page.getByRole("button",{name:"Scramble",exact:true}).click();
  await expect(state(page)).toHaveAttribute("data-state","inspection",{timeout:22000});
  await page.keyboard.press("Control+i");
  await expect(state(page)).toHaveAttribute("data-state","inspection");
  await page.keyboard.press("Escape");
  await expect(state(page)).toHaveAttribute("data-state","idle");
  const historyButton = page.getByRole("button", {name: "Keyboard history (0 solves)"});
  await historyButton.click();
  const drawer = page.getByRole("dialog", {name: "Keyboard history"});
  await expect(drawer.getByText("No keyboard solves yet.")).toBeVisible();
  expect(await page.evaluate(()=>document.documentElement.scrollWidth)).toBe(390);
  await drawer.getByRole("button", {name: "Close keyboard history"}).click();
  await expect(drawer).toBeHidden();
});

test("the always-visible Keymap stays separate from the centered cube and timer", async ({page}) => {
  await page.goto("/#/solve/keyboard");
  const keymap = page.getByRole("region", {name: "Keymap"});
  const groups = page.locator(".keyboard-key-groups");
  await expect(page.getByRole("button", {name:"Scramble", exact:true})).toBeEnabled();

  for (const viewport of [
    {width:1440,height:900}, {width:1024,height:650}, {width:820,height:740},
    {width:390,height:844}, {width:320,height:640}, {width:568,height:320},
  ]) {
    await page.setViewportSize(viewport);
    const layout = () => page.locator(".keyboard-solve").evaluate(root => {
      const selectors = [".keyboard-board", ".keyboard-cube-viewport", ".keyboard-clock", ".keyboard-keymap-title", ".keyboard-clock strong", ".keyboard-stage", ".keyboard-heading"];
      return [root, ...selectors.map(selector => root.querySelector(selector)!)].map(el => {
        const {x,y,width,height} = el.getBoundingClientRect();
        return [x,y,width,height];
      });
    });
    const before = await layout();
    const [root, boardFrame, cube, , , readout, stage, heading] = before;
    const centerX = (rect: number[]) => rect[0] + rect[2] / 2;
    expect(Math.abs(centerX(cube)-centerX(stage))).toBeLessThan(1);
    expect(Math.abs(centerX(readout)-centerX(cube))).toBeLessThan(1);
    expect(Math.abs(centerX(heading)-centerX(boardFrame))).toBeLessThan(1);
    expect(boardFrame[0]-root[0]).toBeLessThanOrEqual(25);
    const historyButton = (await page.getByRole("button", {name: "Keyboard history (0 solves)"}).boundingBox())!;
    expect(historyButton.x + historyButton.width).toBeLessThanOrEqual(heading[0] + heading[2] + 1);
    expect(historyButton.y + historyButton.height).toBeLessThan(boardFrame[1]);
    expect(cube[3]).toBeGreaterThan(75);
    await page.locator("html").evaluate(el => el.setAttribute("data-theme", "dark"));
    await expect(groups).toBeVisible();
    await expect(groups.locator("kbd").first()).toHaveCSS("color", "rgb(247, 251, 248)");
    await expect(groups.locator("kbd").first()).toHaveCSS("font-size", "14px");
    await expect(groups.locator("button").first()).toHaveCSS("opacity", "1");
    expect(await layout()).toEqual(before);
    const panel = (await groups.boundingBox())!;
    const board = (await page.locator(".keyboard-board").boundingBox())!;
    const dock = (await keymap.boundingBox())!;
    if (viewport.width >= 930 || (viewport.width >= 490 && viewport.height <= 450)) {
      expect(dock.x).toBeGreaterThan(board.x + board.width);
      expect(dock.y).toBe(board.y);
      expect(dock.height).toBe(board.height);
    }
    expect(panel.y).toBeGreaterThanOrEqual(0);
    expect(panel.y + panel.height).toBeLessThanOrEqual(dock.y + dock.height);
    expect(panel.x >= board.x + board.width || panel.y >= board.y + board.height).toBe(true);
    expect(await page.locator("main").evaluate(el => el.scrollHeight - el.clientHeight)).toBeLessThanOrEqual(1);
  }
});

test("Keyboard Cube text does not select on double-click", async ({page}) => {
  await page.goto("/#/solve/keyboard");
  const routeTitle = page.getByRole("heading", { name: "Keyboard Cube", exact: true });
  await expect(routeTitle).toHaveCSS("width", "1px");
  await expect(page.getByRole("button", { name: "Scramble", exact: true })).toBeEnabled();
  await page.getByRole("heading", { name: "Keymap", exact: true }).dblclick();
  expect(await page.evaluate(() => window.getSelection()?.toString())).toBe("");
  const historyButton = page.getByRole("button", {name: "Keyboard history (0 solves)"});
  await historyButton.focus();
  await page.keyboard.press("Enter");
  await expect(page.getByRole("dialog", {name: "Keyboard history"})).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(historyButton).toBeFocused();
  expect(await page.evaluate(() => window.getSelection()?.toString())).toBe("");
});

test("Keymap is visible on refresh and its title cannot collapse it", async ({page}) => {
  await page.addInitScript(() => sessionStorage.setItem("aperm.keyboard.keymap-open", "false"));
  await page.goto("/#/solve/keyboard");
  const keymap = page.getByRole("region", { name: "Keymap" });
  const title = keymap.getByRole("heading", { name: "Keymap", exact: true });
  const firstKey = keymap.locator("kbd").first();
  await expect(firstKey).toBeVisible();
  await expect(keymap.locator("summary")).toHaveCount(0);
  await title.click();
  await expect(firstKey).toBeVisible();
  await page.reload();
  await expect(firstKey).toBeVisible();
});

for (const warningSound of [false, true]) {
  test(`keyboard inspection turns red at six seconds and warning sound is ${warningSound ? "on" : "off"}`, async ({page}) => {
    await page.addInitScript((warningSound) => {
      localStorage.setItem("cubelab-preferences", JSON.stringify({version:1, theme:"dark", inspectionWarnings:true, warningSound, warningVolume:40}));
      let chimes = 0;
      const automation = {setValueAtTime(){}, linearRampToValueAtTime(){}, exponentialRampToValueAtTime(){}, cancelScheduledValues(){}};
      Object.defineProperty(window, "AudioContext", {value: class {
        state = "running";
        currentTime = 0;
        resume() { return Promise.resolve(); }
        close() { return Promise.resolve(); }
        createOscillator() {
          return {frequency: automation, connect(){}, disconnect(){}, stop(){},
            start(){ document.documentElement.dataset.testChimes = String(++chimes); }};
        }
        createGain() { return {gain: {...automation, value:1}, connect(){}, disconnect(){}}; }
      }});
    }, warningSound);
    await page.emulateMedia({reducedMotion:"reduce"});
    await page.clock.install();
    await page.goto("/#/solve/keyboard");
    await page.getByRole("button", {name: "Inspection off"}).click();
    await page.getByRole("button", {name: "Scramble", exact:true}).click();
    await expect(state(page)).toHaveAttribute("data-inspection-tone", "normal");
    const digits = page.locator(".keyboard-clock strong");
    await expect(digits).toHaveCSS("color", "rgb(52, 211, 153)");
    await page.clock.fastForward(9_050);
    await expect(state(page)).toHaveAttribute("data-inspection-tone", "late");
    await expect(digits).toHaveText("6");
    await expect(digits).toHaveCSS("color", "rgb(248, 113, 113)");
    await expect.poll(() => page.locator("html").getAttribute("data-test-chimes")).toBe(warningSound ? "1" : null);
    await page.clock.fastForward(1_000);
    expect(await page.locator("html").getAttribute("data-test-chimes")).toBe(warningSound ? "1" : null);
    await page.keyboard.press("Escape");
    await expect(state(page)).toHaveAttribute("data-state", "idle");
  });
}

test("Solve inspection shares the green-to-red countdown without changing penalties", async ({page}) => {
  await page.addInitScript(() => localStorage.setItem("cubelab-preferences", JSON.stringify({version:1, theme:"dark", inspectionEnabled:true})));
  await page.clock.install();
  await page.goto("/#/solve");
  const timer = page.locator("#timer");
  await expect(timer).toHaveAttribute("data-timer-ready","true");
  await timer.focus();
  await page.keyboard.press("Space");
  await expect(timer).toHaveAttribute("data-inspection-tone","normal");
  const digits = page.getByTestId("timer-digits");
  await expect(digits).toHaveCSS("color", "rgb(52, 211, 153)");
  await page.clock.fastForward(9_050);
  await expect(timer).toHaveAttribute("data-inspection-tone","late");
  await expect(digits).toHaveText("6");
  await expect(digits).toHaveCSS("color", "rgb(248, 113, 113)");
  await page.keyboard.down("Space");
  await expect(timer).toHaveAttribute("data-phase", "arming");
  await expect(digits).toHaveCSS("opacity", "0.78");
  await page.clock.fastForward(6_050);
  await expect(timer).toHaveAttribute("data-phase", "ready");
  await expect(digits).toHaveText("+2");
  await expect(digits).toHaveCSS("color", "rgb(248, 113, 113)");
  await expect(digits).toHaveCSS("opacity", "1");
  await page.clock.fastForward(2_000);
  await expect(digits).toHaveText("DNF");
});
