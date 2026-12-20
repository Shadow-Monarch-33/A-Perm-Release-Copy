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
  { width: 1440, height: 1000, scheme: "dark" },
  { width: 1280, height: 720, scheme: "dark" },
  { width: 1024, height: 600, scheme: "light" },
  { width: 320, height: 568, scheme: "light" },
] as const) {
  test(`Race hub fits at ${width}×${height} in ${scheme} mode`, async ({ page }) => {
    await page.setViewportSize({ width, height });
    await page.emulateMedia({ colorScheme: scheme, reducedMotion: "reduce" });
    await page.goto("/#/race");
    const hub = page.getByTestId("v3-race-hub");
    await expect(page.getByRole("heading", { name: "Race", exact: true })).toBeVisible();
    await expect(page.getByRole("region", { name: "Daily Challenge" })).toHaveCount(0);
    await expect(page.getByTestId("v3-race-code-join-btn")).toBeDisabled();
    await expect(page.getByLabel("Challenge or ghost link")).toBeVisible();
    await expect(hub.getByTestId("v3-race-enter-battle")).toBeVisible();
    const community = hub.getByTestId("v3-race-card-community");
    await expect(community).toBeVisible();
    await expect.poll(() => fitsBeforeDock(page.getByRole("button", { name: "Preview" }), true)).toBe(true);

    const modes = hub.getByRole("navigation", { name: "Other race modes" });
    await expect(modes.getByRole("button")).toHaveCount(3);
    await expect(modes.getByRole("button", { name: "Ghost Race", exact: true })).toBeVisible();
    await expect(modes.getByRole("button", { name: "Challenges", exact: true })).toBeVisible();
    await expect(modes.getByRole("button", { name: "Community Highlights", exact: true })).toBeVisible();
    const [title, friend, live, modesBox, shared] = await Promise.all([
      page.getByRole("heading", { name: "Race", exact: true }).boundingBox(),
      page.getByRole("link", { name: "Race a friend" }).boundingBox(),
      hub.getByRole("region", { name: "Live 1v1 Battle" }).boundingBox(),
      modes.boundingBox(),
      page.getByRole("region", { name: "Shared races" }).boundingBox(),
    ]);
    expect(friend!.x).toBeGreaterThan(title!.x + title!.width);
    expect(Math.abs(friend!.x + friend!.width - (live!.x + live!.width))).toBeLessThan(3);
    expect(modesBox!.y).toBeGreaterThan(live!.y + live!.height - 1);
    expect(shared!.y).toBeGreaterThan(modesBox!.y + modesBox!.height - 1);
    expect(Math.abs(modesBox!.width - live!.width)).toBeLessThan(2);
    expect(await page.locator(".v3-main").evaluate((element, sharedBottom) =>
      element.getBoundingClientRect().bottom - sharedBottom, shared!.y + shared!.height)).toBeLessThan(width > 680 ? 40 : 90);
    await expect(hub.getByRole("link", { name: "Invitations" })).toHaveCount(0);

    await page.getByRole("link", { name: "Race a friend" }).click();
    await expect(page).toHaveURL(/#\/race\/battle$/);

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
  await page.getByTestId("v3-race-card-challenges").click();
  const daily = page.getByRole("region", { name: "Daily Challenge" });
  await daily.getByRole("button", { name: "Start Daily" }).click();
  await expect(page).toHaveURL(/#\/race\/challenges$/);
  await expect(page.getByTestId("arena-state-pill")).toHaveText("Reserved");
  await expect(page.getByText(/Attempt 1 of 5/)).toBeVisible();

  await page.getByRole("button", { name: "All challenges" }).click();
  await page.getByTestId("v3-race-back-hub").click();
  await page.getByTestId("v3-race-card-challenges").click();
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
  // Reloading the full workspace marks the single recovered reservation pending.
  expect(attempts).toEqual([["pending"]]);
  await resume.click();
  await expect(page.getByTestId("arena-state-pill")).toHaveText("Pending confirmation");
  await expect(page.getByText(/Attempt 1 of 5/)).toBeVisible();
});

test("a custom challenge selected through the Race hub opens in the existing arena", async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto("/#/race");
  await page.getByTestId("v3-race-card-challenges").click();
  const composer = page.getByRole("region", { name: "Create a challenge" });
  await composer.getByRole("radio", { name: "Negative Split" }).click();
  await composer.getByRole("button", { name: "Start Challenge", exact: true }).click();
  await expect(page).toHaveURL(/#\/race\/challenges$/);
  await expect(page.getByTestId("arena-state-pill")).toHaveText("Reserved");
  await expect(page.getByText(/Attempt 1 of 3/)).toBeVisible();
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

test("the signed-in notification shortcut stays in the global top bar", async ({page}) => {
  await page.addInitScript(() => {
    localStorage.setItem("aperm-active-account-v1", JSON.stringify({
      accountId: "00000000-0000-4000-8000-000000000016",
      email: "race-preview@local.test", displayName: "Long Test Cuber Name", generation: 1,
    }));
  });
  await page.setViewportSize({ width: 320, height: 568 });
  await page.goto("/#/race");
  const bar = page.locator(".v3-topbar");
  const bell = bar.getByRole("button", { name: "Notifications", exact: true });
  await expect(bell).toBeInViewport();
  await expect(page.getByRole("link", { name: "Race a friend" })).toHaveAttribute("href", "#/profile/social?tab=following");
  expect(await bar.evaluate(el => el.scrollWidth - el.clientWidth)).toBeLessThanOrEqual(1);
  await bell.click();
  await expect(page).toHaveURL(/#\/race$/);
  const panel = page.getByRole("dialog", { name: "Notifications" });
  await expect(panel).toBeInViewport();
  await expect(panel.getByText("Sign in again to see your notifications.")).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(panel).toHaveCount(0);
  await expect(bell).toBeFocused();
});

test("desktop Race mode buttons keep their size, typography and green active hover across all modes", async ({ page }) => {
  const routes = [
    ["Battle", "Battle"],
    ["Ghost Race", "Ghost Race"],
    ["Challenges", "Challenges"],
    ["Community", "Community Highlights"],
  ] as const;
  const modes = page.getByRole("navigation", { name: "Switch race mode" });
  for (const width of [1280, 2048]) {
    await page.setViewportSize({ width, height: 850 });
    for (const theme of ["dark", "light"] as const) {
      await page.emulateMedia({ colorScheme: theme, reducedMotion: "reduce" });
      await page.goto("/#/race/battle");
      await expect(page.locator("html")).toHaveAttribute("data-theme", theme);
      let baseline: number[][] | undefined;
      for (const [label, heading] of [...routes, routes[0]]) {
        const button = modes.getByRole("button", { name: label, exact: true });
        await button.click();
        await expect(page.getByRole("heading", { name: heading, exact: true })).toBeVisible();
        await expect(button).toHaveAttribute("aria-current", "page");
        await page.mouse.move(1, 1);
        const idle = await button.evaluate((el) => getComputedStyle(el).backgroundColor);
        await button.hover();
        await expect.poll(() => button.evaluate((el) => {
          const style = getComputedStyle(el);
          const probe = document.createElement("span");
          probe.style.color = "var(--race-ink)";
          el.append(probe);
          const accent = getComputedStyle(probe).color;
          probe.remove();
          return { background: style.backgroundColor, greenBorder: style.borderTopColor === accent };
        })).toEqual({ background: idle, greenBorder: true });
        const geometry = await modes.getByRole("button").evaluateAll((buttons) => buttons.map((el) => {
          const bounds = el.getBoundingClientRect();
          return [bounds.x, bounds.y, bounds.width, bounds.height, parseFloat(getComputedStyle(el).fontSize)].map(Math.round);
        }));
        expect(geometry).toHaveLength(4);
        expect(geometry.every(([, , , height, font]) => height >= 55 && font >= 16)).toBe(true);
        if (baseline) expect(geometry).toEqual(baseline);
        baseline = geometry;
      }
    }
  }
});
