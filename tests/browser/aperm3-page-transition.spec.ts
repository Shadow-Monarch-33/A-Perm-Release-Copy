import { expect, test, type Page } from "@playwright/test";

async function observeTransitions(page: Page) {
  await page.addInitScript(() => {
    const original = document.startViewTransition.bind(document);
    let seen = 0;
    Object.defineProperty(document, "startViewTransition", {
      value: (...args: Parameters<typeof original>) => {
        document.documentElement.dataset.transitionsSeen = String(++seen);
        return original(...args);
      },
    });
  });
}

test("tab switches, nested pages and browser back crossfade without remounting the shell", async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 800 });
  await observeTransitions(page);
  await page.goto("/#/solve");
  const topbar = page.locator(".v3-topbar");
  await topbar.evaluate(node => node.setAttribute("data-persistent", "true"));
  await page.getByRole("navigation", { name: "Primary modes" }).getByRole("button", { name: "Learn methods and cases", exact: true }).click();
  await expect(page.getByRole("link", { name: "Cube Notation" })).toBeVisible();
  await expect(page.locator("html")).toHaveAttribute("data-transitions-seen", "1");
  await page.getByRole("link", { name: "Cube Notation" }).click();
  await expect(page.getByRole("heading", { name: "Cube notation" })).toBeVisible();
  await expect(page.locator("html")).toHaveAttribute("data-transitions-seen", "2");
  await page.goBack();
  await expect(page.getByRole("link", { name: "Cube Notation" })).toBeVisible();
  await expect(page.locator("html")).toHaveAttribute("data-transitions-seen", "3");
  await expect(topbar).toHaveAttribute("data-persistent", "true");
});

test("reduced motion bypasses route animation and still navigates", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await observeTransitions(page);
  await page.goto("/#/learn");
  await page.getByRole("link", { name: "Cube Notation" }).click();
  await expect(page.getByRole("heading", { name: "Cube notation" })).toBeVisible();
  await expect(page.locator("html")).not.toHaveAttribute("data-transitions-seen", /\d/);
});

test("a browser without native transitions still animates the workspace", async ({ page }) => {
  await page.addInitScript(() => {
    Object.defineProperty(document, "startViewTransition", { value: undefined });
    const animate = HTMLElement.prototype.animate;
    HTMLElement.prototype.animate = function (...args: Parameters<typeof animate>) {
      if (this.classList.contains("v3-main")) this.dataset.fallbackTransition = "used";
      return animate.apply(this, args);
    };
  });
  await page.goto("/#/learn");
  await page.getByRole("link", { name: "Cube Notation" }).click();
  await expect(page.getByRole("heading", { name: "Cube notation" })).toBeVisible();
  await expect(page.locator(".v3-main")).toHaveAttribute("data-fallback-transition", "used");
});
