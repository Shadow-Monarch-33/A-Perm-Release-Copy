import { expect, test } from "@playwright/test";

test("shell renders 5 primary destinations, Settings utility, Timer-scoped history, and responsive mobile/tablet/desktop nav", async ({
  page,
}) => {
  await page.setViewportSize({ width: 1280, height: 860 });
  await page.goto("/#/v2/timer");
  await expect(page.locator("#timer")).toHaveAttribute("aria-disabled", "false", {
    timeout: 30000,
  });

  // Desktop: 5 primary destinations, Settings utility outside sidebar-nav
  const desktopNav = page.locator(".sidebar-nav .nav-item");
  await expect(desktopNav).toHaveCount(5);
  await expect(desktopNav).toHaveText([
    "Timer",
    "Algorithms",
    "Practice",
    "Compete",
    "Progress",
  ]);
  await expect(page.locator(".sidebar-history")).toHaveCount(0);
  await expect(page.locator(".timer-history .history")).toBeVisible();

  // Settings utility accessible outside primary nav
  const desktopSettings = page
    .locator(".sidebar")
    .getByRole("button", { name: "Settings", exact: true });
  await expect(desktopSettings).toBeVisible();
  await desktopSettings.click();
  await expect(page.getByRole("dialog", { name: "Settings" })).toBeVisible();
  await page.keyboard.press("Escape");

  // Solo history stays hidden outside Timer
  await page.getByRole("button", { name: "Algorithms", exact: true }).first().click();
  await expect(page.locator(".timer-history")).toBeHidden();
  await page.getByRole("button", { name: "Practice", exact: true }).first().click();
  await expect(page.locator(".timer-history")).toBeHidden();

  // Compete exposes Live Battle, Ghost Race, Challenges, and Community sub-navigation
  await page.getByRole("button", { name: "Compete", exact: true }).first().click();
  await expect(page).toHaveURL(/#\/v2\/compete\/battle/);
  const competeSubnav = page.getByLabel("Compete sections");
  await expect(competeSubnav.locator(".compete-subnav-item")).toHaveText([
    "Live Battle",
    "Ghost Race",
    "Challenges",
    "Community",
  ]);
  await competeSubnav.getByRole("button", { name: "Ghost Race", exact: true }).click();
  await expect(page).toHaveURL(/#\/v2\/compete\/ghost/);
  await competeSubnav.getByRole("button", { name: "Challenges", exact: true }).click();
  await expect(page).toHaveURL(/#\/v2\/compete\/challenges/);
  await expect(page.getByRole("heading", { name: "Challenges" })).toBeVisible();
  await competeSubnav.getByRole("button", { name: "Community", exact: true }).click();
  await expect(page).toHaveURL(/#\/v2\/compete\/community/);

  // Tablet (768px): compact header nav without bottom mobile bar
  await page.setViewportSize({ width: 768, height: 900 });
  await expect(page.locator(".tablet-nav .nav-item")).toHaveCount(5);
  await expect(page.locator(".mobile-navigation")).toBeHidden();
  await expect(page.locator(".topbar .utility-settings-mobile")).toBeVisible();
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);

  // Mobile (320px & 390px): 5 bottom nav items with readable >=11px labels and zero ellipsis truncation
  for (const width of [320, 390]) {
    await page.setViewportSize({ width, height: 667 });
    const mobileLabels = page.locator(".mobile-navigation .mobile-nav-label");
    await expect(mobileLabels).toHaveCount(5);
    const metrics = await mobileLabels.evaluateAll((els) =>
      els.map((el) => {
        const style = getComputedStyle(el);
        return {
          text: el.textContent ?? "",
          fontSize: parseFloat(style.fontSize),
          textOverflow: style.textOverflow,
          overflowed: el.scrollWidth > el.clientWidth + 1,
        };
      }),
    );
    for (const item of metrics) {
      expect(item.fontSize).toBeGreaterThanOrEqual(11);
      expect(item.textOverflow).not.toBe("ellipsis");
      expect(item.overflowed).toBe(false);
    }
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
  }
});
