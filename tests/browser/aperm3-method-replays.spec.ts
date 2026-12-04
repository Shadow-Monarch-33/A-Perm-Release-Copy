import { expect, test } from "@playwright/test";

test("Petrus has all seven checkpoints, a real EO preview, and working playback", async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 800 });
  await page.goto("/#/learn/method/petrus/eo");
  const workshop = page.getByTestId("v3-method-overview-petrus");
  await expect(workshop.getByRole("navigation", { name: "Petrus stage progression" }).getByRole("button")).toHaveCount(7);
  await expect(workshop.getByTestId("v3-stage-step-eo")).toHaveAttribute("aria-pressed", "true");
  await workshop.getByTestId("v3-stage-view-2d").click();
  const net = workshop.getByTestId("v3-masked-net-2d");
  await expect(net).toHaveAttribute("data-preset", "petrus-left-eo");
  const getNet = () => net.locator("[data-color]").evaluateAll((cells) => cells.map((cell) => cell.getAttribute("data-color")).join(""));
  const first = await getNet();
  await workshop.getByTestId("v3-stage-example-petrus-orient-two").click();
  await expect.poll(getNet).not.toBe(first);
  await workshop.getByTestId("v3-stage-play-3d").click();
  const viewer = workshop.getByTestId("v3-stage-player");
  await expect(viewer.getByRole("button", { name: "Play", exact: true })).toBeEnabled({ timeout: 15000 });
  await viewer.getByRole("button", { name: "Play", exact: true }).click();
  await expect(viewer.getByRole("status")).toContainText("replay to watch again", { timeout: 15000 });
});

test("Belt compensation and Lau worked solve fit on a 320px phone", async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 640 });
  await page.goto("/#/learn/method/belt/separate");
  const belt = page.getByTestId("v3-method-overview-belt");
  await expect(belt.getByTestId("v3-stage-step-separate")).toHaveAttribute("aria-pressed", "true");
  await belt.getByTestId("v3-stage-step-orient").click();
  await expect(belt.getByTestId("v3-stage-example-belt-cross-cap-eo")).toBeVisible();
  await belt.getByTestId("v3-stage-step-permute").click();
  await expect(belt.getByTestId("v3-stage-example-belt-cross-cap-ep")).toBeVisible();

  await page.goto("/#/learn/method/lau/if2l");
  const lau = page.getByTestId("v3-method-overview-lau");
  await expect(lau.getByTestId("v3-stage-example-lau-stage-equator-edges")).toHaveAttribute("aria-pressed", "true");
  await lau.getByTestId("v3-stage-example-lau-align-inverted-block").click();
  await expect(lau.getByTestId("v3-stage-example-lau-align-inverted-block")).toContainText("D2");
  await lau.getByTestId("v3-stage-step-ll").click();
  await expect(lau.getByTestId("v3-stage-example-lau-vhls-finish")).toBeVisible();
  await lau.getByTestId("v3-stage-example-lau-epll-finish").click();
  await expect(lau.getByTestId("v3-stage-example-lau-epll-finish")).toHaveAttribute("aria-pressed", "true");
  await expect(lau.getByTestId("v3-open-stage-collection-coll")).toBeVisible();
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(320);
});
