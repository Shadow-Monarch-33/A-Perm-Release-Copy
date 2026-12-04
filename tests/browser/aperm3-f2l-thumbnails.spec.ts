import { expect, test } from "@playwright/test";
import { buildStagePresetStickers } from "../../src/v3/cube/stagePresets";

test("F2L tiles show the rounded cube with each case's own setup and target slot", async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 800 });
  await page.emulateMedia({ colorScheme: "dark" });
  await page.goto("/#/learn/f2l");
  const previews = page.locator(".v3-f2l-rounded-preview");
  await expect(previews).toHaveCount(41);
  const first = previews.first();
  const cube = first.getByRole("img", { name: /recognition cube/ });
  await expect(cube).toBeVisible();
  await expect(cube.locator(".v3-face-F > .v3-sticker").nth(5)).toHaveCSS("outline-style", "solid");
  await expect(cube.locator(".v3-face-F > .v3-sticker").nth(4)).toHaveCSS("outline-style", "none");
  const configs = await previews.evaluateAll((nodes) => nodes.slice(0, 8).map((node) =>
    Array.from(node.querySelectorAll("[data-color]"), (sticker) => sticker.getAttribute("data-color")).join(""),
  ));
  expect(new Set(configs).size).toBe(8);
  const actual = configs[0];
  await page.getByRole("button", { name: "Open F2L 1", exact: true }).click();
  const setup = await page.locator(".v3-case-specs dd").first().innerText();
  expect(actual).toBe(buildStagePresetStickers("cfop-f2l", { setupAlg: setup }).map((sticker) => sticker.color).join(""));
  const player = page.getByTestId("v3-stage-player");
  await player.getByRole("button", { name: "2D View", exact: true }).click();
  await expect(player.locator(".f2l-case-diagram")).toBeVisible();
  await expect(player.getByRole("button", { name: "Play moves" })).toHaveCount(0);
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(320);
});
