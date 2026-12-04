import { expect, test, type Page } from "@playwright/test";

async function viewportFit(page: Page) {
  return page.evaluate(() => {
    const main = document.querySelector(".v3-main")!;
    const shell = document.querySelector(".v3-shell")!;
    const phoneNav = document.querySelector<HTMLElement>(".v3-mobile-nav")!;
    return {
      overflow: Math.max(main.scrollHeight - main.clientHeight, shell.scrollHeight - innerHeight),
      bottom: phoneNav.getClientRects().length ? phoneNav.getBoundingClientRect().top : innerHeight,
      horizontal: document.documentElement.scrollWidth > innerWidth,
    };
  });
}

for (const [width, height] of [[1280, 720], [390, 844]]) {
  test(`core tools fit at ${width}×${height}; Learn and Profile can scroll`, async ({ page }) => {
    await page.setViewportSize({ width, height });
    for (const [route, primary] of [
      ["/solve", '[data-testid="v3-baseline-strip"]'],
      ["/train/recognition", ".v3-choice-grid"],
      ["/train/recall", '[data-testid="v3-recall-reveal-btn"]'],
      ["/train/execution", ".v3-exec-stats-block"],
      ["/race", '[data-testid="v3-race-card-community"]'],
      ["/race/battle", '[data-testid="mp-join-btn"]'],
    ]) {
      await page.goto(`/#${route}`);
      const control = page.locator(primary);
      await expect(control).toBeVisible();
      if (route === "/solve") {
        await expect(page.locator("#timer")).toHaveAttribute("data-timer-ready", "true");
      }
      await expect.poll(async () => {
        const fit = await viewportFit(page);
        const box = await control.boundingBox();
        return Boolean(box && box.y >= 0 && box.y + box.height <= fit.bottom + 1 && !fit.horizontal && fit.overflow <= 2);
      }, { message: `${route} should fit without scrolling` }).toBe(true);
    }

    // History may extend below the fold, but challenge creation must not.
    await page.goto("/#/race/challenges");
    const start = page.getByRole("button", { name: "Start Challenge" });
    await expect(start).toBeVisible();
    await expect.poll(async () => {
      const box = await start.boundingBox();
      return Boolean(box && box.y + box.height <= (await viewportFit(page)).bottom + 1);
    }).toBe(true);

    for (const [route, heading] of [["/learn", "Learn"], ["/profile", "Profile"]]) {
      await page.goto(`/#${route}`);
      await expect(page.getByTestId(`v3-screen-${heading.toLowerCase()}`)).toBeVisible();
      await expect.poll(async () => (await viewportFit(page)).overflow).toBeGreaterThan(0);
    }
  });
}
