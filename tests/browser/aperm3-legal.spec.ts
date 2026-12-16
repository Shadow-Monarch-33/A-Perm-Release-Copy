import { expect, test } from "@playwright/test";

const sections = [
  ["privacy", "Privacy & Data", "Privacy policy"],
  ["terms", "Terms of use", "Terms of use"],
  ["community", "Community rules", "Community rules"],
  ["licenses", "Licenses", "Open source & licenses"],
  ["contact", "Contact", "Contact & removal"],
] as const;

for (const [width, height, colorScheme] of [[1440, 800, "dark"], [320, 740, "light"]] as const) {
  test(`Profile footer opens all five legal sections and Back returns to Profile at ${width}px`, async ({ page }, info) => {
    await page.setViewportSize({ width, height });
    await page.emulateMedia({ colorScheme, reducedMotion: width === 320 ? "reduce" : "no-preference" });
    const origin = "/train/recall?collection=pll";
    await page.goto("/#" + origin);
    await page.getByTestId("v3-topbar-account-btn").click();
    await page.getByRole("menuitem", { name: "Profile", exact: true }).click();

    for (const [section, link, title] of sections) {
      await page.getByRole("navigation", { name: "Legal and support" }).getByRole("button", { name: link, exact: true }).click();
      await expect(page).toHaveURL(new RegExp("#/legal/" + section + "$"));
      const legal = page.locator(".legal-page");
      const heading = legal.getByRole("heading", { name: title, level: 1, exact: true });
      await expect(heading).toBeFocused();
      await expect(legal.getByTestId(`legal-section-${section}`)).toBeVisible();
      const menu = legal.getByRole("navigation", { name: "Legal & info sections" });
      await expect(menu.locator('[aria-current="page"]')).toHaveCount(1);
      const bounds = await legal.evaluate((el) => ({
        left: el.getBoundingClientRect().left,
        right: el.getBoundingClientRect().right,
        inner: el.scrollWidth <= el.clientWidth + 1,
      }));
      expect(Math.abs(bounds.left)).toBeLessThan(2);
      expect(Math.abs(bounds.right - width)).toBeLessThan(2);
      expect(bounds.inner).toBe(true);
      expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(width);
      const layout = await legal.evaluate((el) => {
        const card = el.querySelector(".legal-card")!;
        const nav = el.querySelector(".legal-tabs")!;
        const tabs = [...nav.querySelectorAll("button")].map(tab => tab.getBoundingClientRect());
        const rows = [...new Set(tabs.map(tab => tab.top))].map(y => tabs.filter(tab => tab.top === y));
        return {
          cardWidth: card.getBoundingClientRect().width,
          proseWidth: card.querySelector(":scope > p:not(.legal-notice)")?.getBoundingClientRect().width ?? 0,
          rowCounts: rows.map(row => row.length),
          rowEdges: rows.map(row => [
            Math.abs(row[0].left - nav.getBoundingClientRect().left),
            Math.abs(row[row.length - 1].right - nav.getBoundingClientRect().right),
          ]),
          minTabHeight: Math.min(...tabs.map(tab => tab.height)),
        };
      });
      expect(layout.cardWidth).toBeGreaterThanOrEqual(width - 96);
      expect(layout.rowCounts).toEqual(width === 320 ? [3, 2] : [5]);
      expect(layout.rowEdges.flat().every(delta => delta < 1)).toBe(true);
      expect(layout.minTabHeight).toBeGreaterThanOrEqual(44);
      if (width > 320 && layout.proseWidth) expect(layout.proseWidth).toBeLessThan(layout.cardWidth * .72);
      if (section === "contact") {
        await expect(legal).not.toContainText(/PENDING|VITE_LEGAL|example\.com/);
        await expect(legal.locator('a[href^="mailto:"]')).toHaveCount(0);
        await expect(legal.getByRole("note")).toContainText("aren’t configured");
        await legal.screenshot({ path: info.outputPath("contact.png") });
      }
      if (section === "licenses") {
        const notices = legal.getByRole("link", { name: "Read third-party notices", exact: true });
        const license = legal.getByRole("link", { name: "Read the GPL-3.0 license", exact: true });
        expect(await (await page.request.get((await notices.getAttribute("href"))!)).text()).toContain("cubing.js");
        expect(await (await page.request.get((await license.getAttribute("href"))!)).text()).toContain("GNU GENERAL PUBLIC LICENSE");
        const font = legal.getByRole("link", { name: "Bricolage Grotesque license", exact: true });
        expect(await (await page.request.get((await font.getAttribute("href"))!)).text()).toContain("SIL OPEN FONT LICENSE");
        const f2l = legal.getByRole("link", { name: "F2L JSON", exact: true });
        expect((await page.request.get((await f2l.getAttribute("href"))!)).ok()).toBe(true);
      }
      await legal.getByRole("button", { name: "Back", exact: true }).click();
      await expect(page).toHaveURL(/#\/profile$/);
    }

    await page.getByRole("button", { name: "Back", exact: true }).click();
    await expect.poll(() => new URL(page.url()).hash).toBe("#" + origin);
  });
}

test("A direct report remembers its ID across sections, copies it without sending, and falls back to Solve", async ({ page, context }) => {
  await context.grantPermissions(["clipboard-read", "clipboard-write"]);
  await page.goto("/#/legal/contact?report=legal-smoke-42");
  const legal = page.locator(".legal-page");
  const menu = legal.getByRole("navigation", { name: "Legal & info sections" });
  await expect(legal.getByTestId("legal-report-template")).toContainText("Highlight ID: legal-smoke-42");
  await menu.getByRole("button", { name: "Privacy", exact: true }).click();
  await legal.getByRole("button", { name: "Settings", exact: true }).click();
  const settings = page.getByRole("dialog", { name: "Settings", exact: true });
  await expect(settings).toBeVisible();
  await settings.getByRole("button", { name: "Close settings", exact: true }).click();
  await menu.getByRole("button", { name: "Contact & Removal", exact: true }).click();
  await legal.getByRole("button", { name: "Copy report details" }).click();
  await expect(legal.getByRole("status")).toContainText("Nothing was sent");
  expect(await page.evaluate(() => navigator.clipboard.readText())).toContain("Highlight ID: legal-smoke-42");
  await legal.getByRole("button", { name: "Back", exact: true }).click();
  await expect(page).toHaveURL(/#\/solve$/);
});
