import { expect, test, type Locator } from "@playwright/test";

async function fitsBeforeDock(control: Locator, withoutScroll = false) {
  return control.evaluate((element, strict) => {
    const main = document.querySelector<HTMLElement>(".v3-main")!;
    const dock = document.querySelector<HTMLElement>(".v3-mobile-nav")!;
    const bottom = dock.getClientRects().length ? dock.getBoundingClientRect().top : innerHeight;
    return (
      element.getBoundingClientRect().bottom <= bottom + 1 &&
      document.documentElement.scrollWidth <= innerWidth &&
      (!strict || main.scrollHeight - main.clientHeight <= 2)
    );
  }, withoutScroll);
}

for (const { width, height, scheme } of [
  { width: 1280, height: 720, scheme: "dark" },
  { width: 320, height: 568, scheme: "light" },
] as const) {
  test(`Race hub fits at ${width}×${height} in ${scheme} mode`, async ({ page }) => {
    await page.setViewportSize({ width, height });
    await page.emulateMedia({ colorScheme: scheme, reducedMotion: "reduce" });
    await page.goto("/#/race");
    const hub = page.getByTestId("v3-race-hub");
    await expect(page.getByRole("heading", { name: "Race", exact: true })).toBeVisible();
    const daily = page.getByRole("region", { name: "Daily Challenge" });
    await expect(daily.getByRole("button", { name: "Start Daily" })).toBeVisible();
    await expect(page.getByTestId("arena-state-pill")).toHaveCount(0);
    await expect.poll(() => fitsBeforeDock(daily)).toBe(true);
    const composer = page.getByRole("region", { name: "Create a challenge" });
    if (width === 320) await expect(composer).toBeHidden();
    else await expect(composer.getByRole("button", { name: "Start Challenge", exact: true })).toBeVisible();
    await expect(hub.getByTestId("v3-race-enter-battle")).toBeVisible();
    const community = hub.getByTestId("v3-race-card-community");
    await expect(community).toBeVisible();
    await expect.poll(() => fitsBeforeDock(community, true)).toBe(true);

    const modes = hub.getByRole("navigation", { name: "Other race modes" });
    await expect(modes.getByRole("button")).toHaveCount(3);
    await expect(modes.getByRole("button", { name: "Ghost Race", exact: true })).toBeVisible();
    await expect(modes.getByRole("button", { name: "Challenges", exact: true })).toBeVisible();
    await expect(modes.getByRole("button", { name: "Community Highlights", exact: true })).toBeVisible();
  });
}

test("Race keeps dedicated modes and room code handoff reachable on narrow screens", async ({ page }) => {
  // No dependency on a configured Battle server or an existing remote room.
  await page.route("**/api/rooms/**", (route) => route.abort());
  await page.setViewportSize({ width: 320, height: 720 });
  await page.goto("/#/race");

  await page.getByTestId("v3-race-code-input").fill("abc123");
  await page.getByTestId("v3-race-code-join-btn").click();
  await expect(page).toHaveURL(/#\/race\/battle\/ABC123$/);
  await expect(page.getByTestId("mp-join-code-input")).toHaveValue("ABC123");
  await expect.poll(() => fitsBeforeDock(page.getByTestId("mp-join-btn"), true)).toBe(true);

  await page.getByTestId("v3-race-back-hub").click();
  await page.getByTestId("v3-race-card-ghost").click();
  await expect(page.getByRole("heading", { name: "Ghost Race", exact: true })).toBeVisible();
  await page.getByRole("tab", { name: "Shared Record" }).click();
  await expect(page.getByRole("tabpanel", { name: "Shared Record" })).toBeVisible();

  const modes = page.getByRole("navigation", { name: "Switch race mode" });
  await modes.getByRole("button", { name: "Challenges" }).click();
  await expect(modes.getByRole("button", { name: "Challenges" })).toHaveAttribute("aria-current", "page");
  const start = page.getByRole("button", { name: "Start Challenge", exact: true });
  await expect(start).toBeVisible();
  await expect.poll(() => fitsBeforeDock(start)).toBe(true);

  await modes.getByRole("button", { name: "Community" }).click();
  await expect(page.getByRole("heading", { name: "Community Highlights", exact: true })).toBeVisible();
  await expect(modes.getByRole("button", { name: "Community" })).toHaveAttribute("aria-current", "page");
});

test("wide Race subviews put the mode rail beside the workspace", async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 720 });
  await page.goto("/#/race");
  await page.getByTestId("v3-race-enter-battle").click();
  const modes = page.getByRole("navigation", { name: "Switch race mode" });
  const title = page.getByRole("heading", { name: "Battle", exact: true });
  await expect(modes.getByRole("button", { name: "Battle", exact: true })).toHaveAttribute("aria-current", "page");
  await expect(title).toBeVisible();
  const [rail, heading] = await Promise.all([modes.boundingBox(), title.boundingBox()]);
  expect(rail).not.toBeNull();
  expect(heading).not.toBeNull();
  expect(rail!.x + rail!.width).toBeLessThan(heading!.x);
  await expect.poll(() => fitsBeforeDock(page.getByTestId("mp-join-btn"), true)).toBe(true);
});


test("the Race desk opens and resumes the Daily without reserving a second attempt", async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 720 });
  await page.goto("/#/race");
  const daily = page.getByRole("region", { name: "Daily Challenge" });
  await daily.getByRole("button", { name: "Start Daily" }).click();
  await expect(page).toHaveURL(/#\/race\/challenges$/);
  await expect(page.getByTestId("arena-state-pill")).toHaveText("Reserved");
  await expect(page.getByText(/Attempt 1 of 5/)).toBeVisible();

  await page.getByRole("button", { name: "All challenges" }).click();
  await page.getByTestId("v3-race-back-hub").click();
  const resume = daily.getByRole("button", { name: "Continue", exact: true });
  await expect(resume).toBeEnabled();
  await page.reload();
  await expect(resume).toBeEnabled();
  const attempts = await page.evaluate(async () => {
    const db = await new Promise<IDBDatabase>((resolve, reject) => {
      const request = indexedDB.open("aperm-challenges", 1);
      request.onsuccess = () => resolve(request.result);
      request.onerror = () => reject(request.error);
    });
    try {
      const entries = await new Promise<Array<{ attempts: Array<{ status: string }> }>>((resolve, reject) => {
        const request = db.transaction("entries").objectStore("entries").getAll();
        request.onsuccess = () => resolve(request.result);
        request.onerror = () => reject(request.error);
      });
      return entries.map((entry) => entry.attempts.map((attempt) => attempt.status));
    } finally { db.close(); }
  });
  expect(attempts).toEqual([["reserved"]]);
  await resume.click();
  await expect(page.getByTestId("arena-state-pill")).toHaveText("Pending confirmation");
  await expect(page.getByText(/Attempt 1 of 5/)).toBeVisible();
});

test("a custom challenge selected on the desktop Race desk opens in the existing arena", async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto("/#/race");
  const composer = page.getByRole("region", { name: "Create a challenge" });
  await composer.getByRole("radio", { name: "Ao5 Duel" }).click();
  await composer.getByRole("button", { name: "Start Challenge", exact: true }).click();
  await expect(page).toHaveURL(/#\/race\/challenges$/);
  await expect(page.getByTestId("arena-state-pill")).toHaveText("Reserved");
  await expect(page.getByText(/Attempt 1 of 5/)).toBeVisible();
});

test("Race setup can select Square-1 for a new attempt", async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 800 });
  for (const [route, selector] of [
    ["/race/battle", "Battle puzzle"],
    ["/race/challenges", "Challenge puzzle"],
    ["/race/ghost", "PB puzzle"],
  ]) {
    await page.goto(`/#${route}`);
    if (route === "/race/ghost") await page.getByRole("tab", { name: "My PB" }).click();
    const picker = page.getByLabel(selector, { exact: true });
    await picker.click();
    await page.getByRole("option", { name: "Square-1", exact: true }).click();
    await expect(picker).toHaveText("Square-1");
  }
});
