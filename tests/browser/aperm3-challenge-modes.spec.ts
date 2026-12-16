import { expect, test, type Locator, type Page } from "@playwright/test";

test("Call Your Time saves the selected target and hides the live clock", async ({ page }) => {
  await page.goto("/#/race/challenges");
  const composer = page.getByRole("region", { name: "Create a challenge" });
  await composer.getByRole("radio", { name: /Call Your Time/ }).click();
  const target = composer.getByRole("spinbutton", { name: "Target time (seconds)" });
  const start = composer.getByRole("button", { name: "Start Challenge", exact: true });
  await target.fill("0");
  await expect(start).toBeDisabled();
  await target.fill("12.34");
  await start.click();
  await expect(page.getByRole("heading", { name: "Call Your Time" })).toBeVisible();
  await expect(page.getByText("12.34", { exact: true })).toBeVisible();
  await expect(page.getByText(/Attempt 1 of 3/)).toBeVisible();
  const timer = page.locator(".challenge-arena .timer-area");
  await expect(timer).toHaveAttribute("aria-disabled", "false");
  await timer.focus();
  await page.keyboard.down("Space");
  await expect(timer).toHaveClass(/ready/);
  await page.keyboard.up("Space");
  await expect(timer.locator(".timer-digits")).toHaveText("Solving");
  await page.keyboard.press("Space");
  await page.getByTestId("mp-result-ok").click();
  await expect(page.getByText(/Attempt 2 of 3/)).toBeVisible();
});


async function expectReachable(control: Locator, page: Page) {
  await control.scrollIntoViewIfNeeded();
  await expect(control).toBeInViewport();
  expect(await control.evaluate((element) => {
    const rectangle = element.getBoundingClientRect();
    const x = rectangle.x + rectangle.width / 2;
    const y = rectangle.y + rectangle.height / 2;
    const hit = document.elementFromPoint(x, y);
    return rectangle.left >= 0 && rectangle.right <= innerWidth + 1 &&
      rectangle.height >= 32 && hit !== null && element.contains(hit);
  })).toBe(true);
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(
    page.viewportSize()!.width,
  );
}

test("keyboard can choose a challenge with a single tab stop", async ({ page }) => {
  await page.goto("/#/race/challenges");
  const group = page.getByRole("radiogroup", { name: "Challenge mode" });
  const split = group.getByRole("radio", { name: /Negative Split/ });
  const timeCall = group.getByRole("radio", { name: /Call Your Time/ });
  await split.focus();
  await expect(split).toHaveAttribute("aria-checked", "true");
  await page.keyboard.press("ArrowRight");
  await expect(timeCall).toBeFocused();
  await expect(timeCall).toHaveAttribute("aria-checked", "true");
  await expect(page.getByRole("spinbutton", { name: "Target time (seconds)" })).toBeVisible();
  await page.keyboard.press("Tab");
  await expect(page.getByRole("combobox", { name: "Challenge puzzle" })).toBeFocused();
  await timeCall.focus();
  await page.keyboard.press("ArrowUp");
  await expect(split).toBeFocused();
  await expect(split).toHaveAttribute("aria-checked", "true");
});

test("a narrow phone can share a challenge, and a friend can dismiss or accept the same scrambles", async ({ browser }) => {
  const sender = await browser.newContext({ viewport: { width: 320, height: 568 }, colorScheme: "dark", reducedMotion: "reduce" });
  const recipient = await browser.newContext({ viewport: { width: 390, height: 660 }, colorScheme: "light", reducedMotion: "reduce" });
  try {
    const phone = await sender.newPage();
    const friend = await recipient.newPage();
    await phone.addInitScript(() => {
      Object.defineProperty(navigator, "clipboard", { value: {
        writeText: (value: string) => {
          sessionStorage.setItem("test:challenge-clipboard", value);
          return Promise.resolve();
        },
      }});
    });
    await phone.goto("/#/race/challenges");
    const nickname = "WideName".repeat(5);
    await phone.getByRole("textbox", { name: "Display name" }).fill(nickname);
    const start = phone.getByRole("button", { name: "Start Challenge", exact: true });
    await expectReachable(start, phone);
    await start.click();
    const firstScramble = phone.locator(".arena-scramble-wrap .scramble-text");
    await expect(firstScramble).toBeVisible();
    const scramble = await firstScramble.innerText();
    const share = phone.getByRole("button", { name: "Share challenge", exact: true });
    await expectReachable(share, phone);
    await share.click();
    await expect(phone.getByRole("button", { name: "Copied link", exact: true })).toBeVisible();
    const link = await phone.evaluate(() => sessionStorage.getItem("test:challenge-clipboard"));
    expect(link).toMatch(/#aperm-share=/);

    await friend.goto(link!);
    const preview = friend.getByTestId("incoming-challenge-banner");
    await expect(preview.getByText("Shared challenge ready")).toBeVisible();
    await preview.getByRole("button", { name: "Dismiss", exact: true }).click();
    await expect(preview).toHaveCount(0);
    await expect(friend.getByTestId("arena-state-pill")).toHaveCount(0);

    await friend.goto(link!);
    await preview.getByRole("button", { name: "Accept & start" }).click();
    await expect(friend.locator(".arena-scramble-wrap .scramble-text")).toHaveText(scramble);
    await expect(friend.getByText("Attempt 1 of 3", { exact: true })).toBeVisible();
    const friendBack = friend.getByRole("button", { name: "All challenges", exact: true });
    await expectReachable(friendBack, friend);
    await friendBack.click();
    await expect(friend.getByRole("region", { name: "Recent challenges" }).getByRole("button", { name: /Negative Split/ })).toBeVisible();

    for (const penalty of ["ok", "plus2", "dnf"]) {
      const timer = phone.locator(".challenge-arena .timer-area");
      await expect(timer).toHaveAttribute("aria-disabled", "false");
      await timer.focus();
      await phone.keyboard.down("Space");
      await expect(timer).toHaveClass(/ready/);
      await phone.keyboard.up("Space");
      await expect(timer).toHaveClass(/running/);
      await phone.keyboard.press("Space");
      const confirmation = phone.getByTestId("mp-result-" + penalty);
      await expectReachable(confirmation, phone);
      await confirmation.click();
    }
    const result = phone.getByTestId("challenge-result");
    await expect(result.getByText("DNF", { exact: true })).toBeVisible();
    const copyResult = result.getByRole("button", { name: "Copy result link" });
    await expectReachable(copyResult, phone);
    await copyResult.click();
    await expect(result.getByRole("button", { name: "Result link copied" })).toBeVisible();
    const resultLink = await phone.evaluate(() => sessionStorage.getItem("test:challenge-clipboard"));
    const record = JSON.parse(Buffer.from(new URL(resultLink!).hash.slice(13), "base64url").toString());
    expect(record.peer.results.map((attempt: { manualPenalty: string }) => attempt.manualPenalty))
      .toEqual(["none", "+2", "dnf"]);
    await friend.goto(resultLink!);
    await expect(preview.getByText(nickname + " challenged you")).toBeVisible();
    await expect.poll(() => preview.evaluate((element) => element.scrollWidth <= element.clientWidth + 1)).toBe(true);
    const acceptResult = preview.getByRole("button", { name: "Accept & start" });
    await expectReachable(acceptResult, friend);
    await acceptResult.click();
    await expect(friend.locator(".arena-scramble-wrap .scramble-text")).toHaveText(scramble);
    const back = result.getByRole("button", { name: "Back to Challenges" });
    await expectReachable(back, phone);
    await back.click();
    await expect(phone.getByRole("region", { name: "Recent challenges" }).getByRole("button", { name: /Negative Split/ })).toBeVisible();
  } finally {
    await sender.close();
    await recipient.close();
  }
});


test("Daily finishes all five attempts, opens the saved result, and stays reachable on mobile", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.emulateMedia({ colorScheme: "light", reducedMotion: "reduce" });
  await page.goto("/#/race/challenges");
  const daily = page.getByRole("region", { name: "Daily Challenge", exact: true });
  const start = daily.getByRole("button", { name: "Start Daily", exact: true });
  await expectReachable(start, page);
  await start.click();
  for (let index = 1; index <= 5; index++) {
    await expect(page.getByText(`Attempt ${index} of 5`, { exact: true })).toBeVisible();
    const timer = page.locator(".challenge-arena .timer-area");
    await expect(timer).toHaveAttribute("aria-disabled", "false");
    await timer.focus();
    await page.keyboard.down("Space");
    await expect(timer).toHaveClass(/ready/);
    await page.keyboard.up("Space");
    await expect(timer).toHaveClass(/running/);
    await page.keyboard.press("Space");
    await page.getByTestId("mp-result-ok").click();
  }
  const result = page.getByTestId("challenge-result");
  await expect(result.getByText("WCA Ao5")).toBeVisible();
  const back = result.getByRole("button", { name: "Back to Challenges" });
  await expectReachable(back, page);
  await back.click();
  const view = daily.getByRole("button", { name: "View result" });
  await expectReachable(view, page);
  await page.reload();
  await view.click();
  await expect(result.getByText("WCA Ao5")).toBeVisible();
  await expect(page.getByRole("list", { name: "Attempt progress" }).getByRole("listitem")).toHaveCount(5);
});

test("Ghost Race can use a real saved solo solve, rematch, and open race history at 320px", async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 660 });
  await page.emulateMedia({ colorScheme: "dark", reducedMotion: "reduce" });
  await page.goto("/#/solve");
  const solo = page.locator("#timer");
  await expect(solo).toHaveAttribute("data-timer-ready", "true");
  await solo.focus();
  await page.keyboard.down("Space");
  await expect(solo).toHaveClass(/ready/);
  await page.keyboard.up("Space");
  await expect(solo).toHaveClass(/running/);
  await page.keyboard.press("Space");
  await expect(solo).toHaveClass(/stopped/);

  await page.getByRole("navigation", { name: "Mobile modes" })
    .getByRole("button", { name: /Race battles/ }).click();
  await page.getByTestId("v3-race-card-ghost").click();
  const sources = page.getByRole("tablist", { name: "Ghost source" });
  for (const label of ["Community", "My PB", "History", "Shared Record"]) {
    const tab = sources.getByRole("tab", { name: label, exact: true });
    await expectReachable(tab, page);
    await tab.click();
    await expect(tab).toHaveAttribute("aria-selected", "true");
  }
  await expect(page.getByRole("tabpanel", { name: "Shared Record" })).toBeVisible();
  await sources.getByRole("tab", { name: "My PB", exact: true }).click();
  const race = page.getByRole("button", { name: "Race My PB", exact: true });
  await expectReachable(race, page);
  await race.click();

  async function finishGhost() {
    const timer = page.locator(".challenge-arena .timer-area");
    await expect(timer).toHaveAttribute("aria-disabled", "false");
    await timer.focus();
    await page.keyboard.down("Space");
    await expect(timer).toHaveClass(/ready/);
    await page.keyboard.up("Space");
    await expect(timer).toHaveClass(/running/);
    await page.keyboard.press("Space");
    await page.getByTestId("mp-result-ok").click();
    await expect(page.getByTestId("ghost-outcome")).toBeVisible();
  }
  await expect(page.getByTestId("ghost-target-banner")).toContainText("My PB");
  await finishGhost();
  const rematch = page.getByRole("button", { name: "Race again", exact: true });
  await expectReachable(rematch, page);
  await rematch.click();
  await finishGhost();
  const another = page.getByRole("button", { name: "Choose another ghost", exact: true });
  await expectReachable(another, page);
  await another.click();
  await sources.getByRole("tab", { name: "History", exact: true }).click();
  const recorded = page.getByTestId("previous-solves-list").getByRole("button", { name: "Race Ghost" }).first();
  await expectReachable(recorded, page);
  await recorded.click();
  await expect(page.getByTestId("ghost-target-banner")).toContainText("Previous solve");
});
