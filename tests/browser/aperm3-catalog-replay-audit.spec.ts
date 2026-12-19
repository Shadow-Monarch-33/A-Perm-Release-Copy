import { readFileSync } from "node:fs";
import { expect, test } from "@playwright/test";
import { compactCubeNotation } from "../../src/algorithms/compactNotation";
import { algorithmCases } from "../../src/algorithms/data/cases";
import { buildStagePresetStickers, type StagePresetId } from "../../src/v3/cube/stagePresets";
import { playableMoves } from "../../src/v3/learn/stageReplay";
function imported(family: "f2l"): { id: string; variants: { setup: string; notation: string }[] }[] {
  return JSON.parse(readFileSync(new URL(`../../public/algorithms/${family}-v1.json`, import.meta.url), "utf8")).cases;
}

const fullPlayback = process.env.RUN_FULL_CUBE_BROWSER_AUDIT === "1";

const familyCases = [
  ...(["oll", "pll"] as const).map(family => ({
    collection: family,
    entries: algorithmCases.filter(c => c.familyId === family).map(c => ({
      ...c.variants[0], id: c.id, preset: family === "oll" ? "cfop-oll" : "solved",
    })),
  })),
  { collection: "f2l", entries: imported("f2l").map(c => ({ ...c.variants[0], id: c.id, preset: "cfop-f2l" })) },
].map(group => ({ ...group, entries: group.entries as { id: string; setup: string; notation: string; preset: StagePresetId }[] }));

for (const { collection, entries } of familyCases) {
  test(`Learn wires every ${collection} formula to its own 3D start state`, async ({ page }) => {
    test.setTimeout(fullPlayback ? 240_000 : 80_000);
    await page.setViewportSize({ width: 1280, height: 800 });
    if (fullPlayback) {
      await page.addInitScript(() => {
        let timestamp = 0;
        let serial = 0;
        const queue = new Map<number, FrameRequestCallback>();
        window.requestAnimationFrame = callback => { queue.set(++serial, callback); return serial; };
        window.cancelAnimationFrame = id => { queue.delete(id); };
        Object.assign(window, {
          runAuditFrames(count: number) {
            for (let frame = 0; frame < count; frame++) {
              timestamp += 48;
              const pending = [...queue.values()];
              queue.clear();
              for (const callback of pending) callback(timestamp);
            }
          },
        });
      });
    } else {
      await page.clock.install();
    }
    for (const [index, item] of entries.entries()) {
      await page.goto(`/#/learn/${collection}/${item.id}`);
      const detail = page.getByTestId(`v3-case-detail-${item.id}`);
      await expect(detail.getByTestId("v3-case-primary-alg")).toHaveText(compactCubeNotation(item.notation));
      const player = detail.getByTestId("v3-stage-player");
      const cube = player.getByTestId("v3-tactile-cube");
      const getStickers = () => cube.locator(".v3-sticker").evaluateAll(nodes => nodes.map(n => n.getAttribute("data-color")).join(""));
      const start = playableMoves(compactCubeNotation(item.setup)).join(" ");
      const moves = playableMoves(compactCubeNotation(item.notation));
      const project = (setup: string) => buildStagePresetStickers(item.preset, { setupAlg: setup }).map(s => s.color).join("");
      await expect.poll(getStickers).toBe(project(start));
      expect(await player.getByTestId("v3-stage-move-progress").getAttribute("data-total")).toBe(String(moves.length));

      if (index === 0 || fullPlayback) {
        await player.getByRole("button", { name: "Play moves" }).click();
        if (fullPlayback) {
          await expect(player.getByRole("button", { name: "Pause", exact: true })).toBeVisible();
          await page.evaluate(frames => {
            (window as unknown as { runAuditFrames(count: number): void }).runAuditFrames(frames);
          }, Math.ceil(moves.length * 1000 / 48) + 4);
        } else {
          await page.clock.runFor(moves.length * 1000 + 140);
        }
        await expect(player.getByTestId("v3-stage-move-progress")).toHaveAttribute("data-completed", String(moves.length));
        await expect.poll(getStickers).toBe(project([start, ...moves].join(" ")));
        await player.getByRole("button", { name: "2D View" }).click();
        await expect(player.getByTestId("v3-stage-play-3d")).toHaveCount(0);
        await expect(player.locator(".v3-case-start-diagram svg")).toBeVisible();
        await player.getByRole("button", { name: "3D Cube" }).click();
      }
    }
  });
}
