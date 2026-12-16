import { chooseOption } from "./chooseOption";
import { openCollection } from "./library-helpers";
import { test, expect } from "@playwright/test";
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
test("production worker, lazy viewer and complete solve work under the deployment CSP", async ({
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
  await page
    .getByRole("button", { name: "Algorithms", exact: true })
    .first()
    .click();
  await openCollection(page, "pll");
  await expect(page.locator(".case-tile")).toHaveCount(21);
  expect(requests.some((url) => url.includes("twisty-dynamic-3d"))).toBe(false);
  await page.getByRole("button", { name: "Open T PLL", exact: true }).click();
  await expect(
    page.getByRole("button", { name: "Play", exact: true }),
  ).toBeEnabled({ timeout: 15000 });
  const canvasSnapshot = () =>
    page.locator("twisty-player").evaluate(async (el) => {
      const p = el as HTMLElement & {
        experimentalCurrentCanvases: () => Promise<HTMLCanvasElement[]>;
      };
      return (await p.experimentalCurrentCanvases()).map((c) => [
        c.width,
        c.height,
      ]);
    });
  await expect
    .poll(async () => (await canvasSnapshot()).length)
    .toBeGreaterThan(0);
  const canvas = await canvasSnapshot();
  expect(canvas[0][0]).toBeGreaterThan(0);
  await chooseOption(page.getByLabel("Playback speed"), "2");
  await page.getByRole("button", { name: "Play", exact: true }).click();
  await expect(page.locator(".viewer-status")).toContainText("Solved", {
    timeout: 20000,
  });
  if (process.env.CAPTURE_VISUALS === "1") {
    await page.screenshot({
      path: "outputs/phase3/production-csp-solved.png",
      fullPage: true,
    });
  }
  await page
    .getByRole("button", { name: "Timer", exact: true })
    .first()
    .click();
  await expect(page.locator(".solve-list>li")).toHaveCount(1);
  await page.reload();
  await expect(page.locator(".solve-list>li")).toHaveCount(1);
  expect(errors).toEqual([]);
});
test("failed viewer chunk keeps the case diagram, notation and timer available", async ({
  page,
}) => {
  await page.route("**/CubeViewer-*.js", (route) => route.abort());
  await page.goto("/#/v2/timer");
  await page
    .getByRole("button", { name: "Algorithms", exact: true })
    .first()
    .click();
  await openCollection(page, "pll");
  await page.getByRole("button", { name: "Open H PLL", exact: true }).click();
  await expect(page.locator(".viewer-loading")).toContainText(
    "Cube could not load",
  );
  await expect(page.getByTestId("algorithm-notation")).not.toBeEmpty();
  await expect(page.locator(".recognition-diagram svg")).toBeVisible();
  await page
    .getByRole("button", { name: "Timer", exact: true })
    .first()
    .click();
  await expect(page.locator(".timer-area")).toBeVisible();
});
test("production OLL data, family switching and oriented playback remain CSP-safe", async ({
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
  await page
    .getByRole("button", { name: "Algorithms", exact: true })
    .first()
    .click();
  await openCollection(page, "oll");
  await expect(page.locator(".case-tile")).toHaveCount(57);
  expect(await page.locator("twisty-player").count()).toBe(0);
  await page.getByRole("searchbox").fill("27");
  await page.getByRole("button", { name: "Open OLL 27", exact: true }).click();
  await expect(
    page.getByRole("button", { name: "Play", exact: true }),
  ).toBeEnabled();
  await chooseOption(page.getByLabel("Playback speed"), "2");
  await page.getByRole("button", { name: "Play", exact: true }).click();
  await expect(page.locator(".viewer-status")).toContainText(
    "Last layer oriented",
    { timeout: 20000 },
  );
  if (process.env.CAPTURE_VISUALS === "1") {
    await page.screenshot({
      path: "outputs/phase4a/production-oriented.png",
      fullPage: true,
    });
  }
  await page.getByRole("button", { name: "OLL cases" }).click();
  await page.getByRole("button", { name: /4\. PLL/ }).click();
  await expect(page.locator(".case-tile")).toHaveCount(21);
  await page.getByRole("button", { name: "Open T PLL", exact: true }).click();
  await expect(page.locator(".viewer-status")).toContainText("Starting case");
  expect(errors).toEqual([]);
});
test("production two-look stages load lazily and preserve partial-goal playback under CSP", async ({page})=>{
  test.setTimeout(45000);
  const errors:string[]=[];const requests:string[]=[];
  page.on('pageerror',e=>errors.push(e.message));page.on('request',r=>requests.push(r.url()));
  await page.goto('/#/v2/timer');await expect(page.locator('.timer-area')).toHaveAttribute('aria-disabled','false',{timeout:30000});
  expect(requests.some(url=>/Algorithms-|CubeViewer-|twisty-dynamic-3d/.test(url))).toBe(false);
  await page.getByRole('button',{name:'Algorithms',exact:true}).first().click();await openCollection(page, "oll");await page.getByRole('tab', {name:/2-Look OLL/}).click();await expect(page.locator('.case-tile')).toHaveCount(3);await expect(page.locator('twisty-player')).toHaveCount(0);
  await page.getByRole('button',{name:'Open Line',exact:true}).click();await expect(page.locator('.viewer-status')).toContainText('Starting case',{timeout:15000});await chooseOption(page.getByLabel('Playback speed'), '2');await page.getByRole('button',{name:'Play',exact:true}).click();await expect(page.locator('.viewer-status')).toHaveText('Edges oriented · corners may remain',{timeout:15000});
  if (process.env.CAPTURE_VISUALS === "1") {
    await page.screenshot({path:'outputs/phase4b/production-yellow-cross.png',fullPage:true});
  }
  await page.getByRole('button',{name:'2-Look OLL · Orient edges',exact:true}).click();await page.getByRole('button', {name:/4\. PLL/}).click();await expect(page.locator('.case-tile')).toHaveCount(2);await page.getByRole('button',{name:'2. Permute edges'}).click();await expect(page.locator('.case-tile')).toHaveCount(4);expect(errors).toEqual([]);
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

test('production imported data stays lazy and alternatives play under CSP',async({page})=>{
 test.setTimeout(45000);const requests:string[]=[],errors:string[]=[];page.on('request',r=>requests.push(r.url()));page.on('pageerror',e=>errors.push(e.message));
 await page.goto('/#/v2/timer');await expect(page.locator('.timer-area')).toHaveAttribute('aria-disabled','false',{timeout:30000});expect(requests.some(u=>u.includes('/algorithms/'))).toBe(false);
 await page.getByRole('button',{name:'Algorithms',exact:true}).first().click();await page.locator('.method-row').filter({has:page.getByText('CFOP',{exact:true})}).click();await expect(page.locator('.case-tile')).toHaveCount(41);expect(requests.some(u=>u.includes('/f2l-v1.json'))).toBe(true);expect(requests.some(u=>/twisty-dynamic-3d/.test(u))).toBe(false);
 await page.locator('.case-tile').first().click();await expect(page.getByLabel('Algorithm alternative')).toHaveCount(0);await expect(page.locator('.viewer-status')).toContainText('Starting case',{timeout:15000});await chooseOption(page.getByLabel('Playback speed'), '2');await page.getByRole('button',{name:'Play',exact:true}).click();await expect(page.locator('.viewer-status')).toContainText('Pair inserted',{timeout:15000});await expect(page.locator('twisty-player')).toHaveCount(1);expect(errors).toEqual([]);
});

test('production Execution stays lazy and saves an isolated self-timed variant under CSP',async({page})=>{
 const urls:string[]=[],errors:string[]=[];page.on('request',r=>urls.push(r.url()));page.on('pageerror',e=>errors.push(e.message));await page.goto('/#/v2/timer');await expect(page.locator('.timer-page .timer-area')).toHaveAttribute('aria-disabled','false',{timeout:30000});expect(urls.some(u=>/Execution-/.test(u))).toBe(false);
 await page.getByRole('button',{name:'Practice',exact:true}).first().click();await chooseOption(page.getByLabel('Practice mode').filter({visible:true}), 'execution');await expect(page.locator('#execution-timer')).toHaveAttribute('aria-disabled','false');expect(urls.some(u=>/twisty-dynamic-3d/.test(u))).toBe(false);await page.keyboard.down('Space');await expect(page.locator('#execution-timer')).toHaveClass(/ready/);await page.keyboard.up('Space');await expect(page.locator('#execution-timer')).toHaveClass(/running/);await expect(page.getByRole('button',{name:'Algorithms',exact:true}).first()).toBeDisabled();await page.keyboard.press('Space');await expect(page.locator('.execution-history li')).toHaveCount(1);await expect(page.getByLabel('Execution variant')).toHaveCount(0);await chooseOption(page.getByLabel('Execution case'), {index:2});await expect(page.locator('.execution-history li')).toHaveCount(0);await expect(page.locator('.timer-page .timer-area')).toHaveClass(/idle/);expect(errors).toEqual([]);
});

test('production Challenges create a fixed daily entry and recover it without a free retry',async({page})=>{
 const errors:string[]=[];page.on('pageerror',e=>errors.push(e.message));await page.goto('/#/v2/timer');await page.getByRole('button',{name:'Compete',exact:true}).first().click();await page.getByLabel('Compete sections').getByRole('button',{name:'Challenges',exact:true}).click();await page.getByRole('button',{name:'Start Daily'}).click();await expect(page.locator('.challenge-arena .timer-area')).toHaveAttribute('aria-disabled','false');await page.reload();await page.getByRole('button',{name:'Continue',exact:true}).click();await expect(page.locator('.challenge-arena')).toContainText('DNF');await page.getByTestId('mp-result-ok').click();await expect(page.locator('.challenge-arena')).toContainText('Attempt 2 of 5');expect(errors).toEqual([]);
});

test('production /#/dev/primitives redirects to /#/solve or /#/timer and never renders PrimitivesDemo', async ({
  page,
}) => {
  await page.goto('/#/dev/primitives');
  await expect(page).toHaveURL(/#\/(solve|timer)/);
  await expect(page.getByText(/Design Primitives/i)).toHaveCount(0);
});

test("beta Learn routes show Coming soon; Train stays available", async ({ page }) => {
  await page.goto("/");
  await expect(page.locator("#timer")).toHaveAttribute("data-timer-ready", "true", { timeout: 30000 });
  const learn = page.getByRole("button", { name: "Learn, coming soon" });
  await learn.focus();
  await page.keyboard.press("Enter");
  await expect(page.getByText("Coming soon", { exact: true })).toBeVisible();
  for (const hash of ["/#/learn/cfop/pll/Ja", "/#/algorithms/cfop"]) {
    await page.goto(hash);
    await page.reload();
    await expect(page.getByText("Coming soon", { exact: true })).toBeVisible();
  }
  await page.getByRole("button", { name: "Go to Train" }).click();
  await expect(page).toHaveURL(/#\/train/);
  await expect(page.getByText("Coming soon", { exact: true })).toHaveCount(0);
});
