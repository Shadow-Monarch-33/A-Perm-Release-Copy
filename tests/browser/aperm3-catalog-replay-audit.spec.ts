import { readFileSync } from "node:fs";
import { expect, test } from "@playwright/test";
import { compactCubeNotation } from "../../src/algorithms/compactNotation";
import { algorithmCases } from "../../src/algorithms/data/cases";
import { CMLL_42_CASES } from "../../src/algorithms/data/roux";
import { roleCase, twoLookStages } from "../../src/algorithms/twoLook";
import { buildStagePresetStickers, type StagePresetId } from "../../src/v3/cube/stagePresets";
import { playableMoves } from "../../src/v3/learn/stageReplay";
function imported(family: "f2l" | "coll"): { id: string; variants: { setup: string; notation: string }[] }[] {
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
  ...(["oll", "pll"] as const).map(family => ({
    collection: `2look-${family}`,
    entries: twoLookStages.filter(s => s.familyId === family).flatMap(stage => stage.roles.map(role => ({
      ...roleCase(role).variants[0], id: role.caseId, stage: stage.id,
      preset: ({ eo: "2look-eo", co: "cfop-oll", cp: "2look-cp", ep: "cfop-pll" } as const)[stage.id],
    }))),
  })),
  { collection: "f2l", entries: imported("f2l").map(c => ({ ...c.variants[0], id: c.id, preset: "cfop-f2l" })) },
  { collection: "cmll", entries: CMLL_42_CASES.map(c => ({ id: c.id, setup: c.setup, notation: c.alg, preset: "roux-cmll" })) },
  { collection: "coll", entries: imported("coll").map(c => ({ ...c.variants[0], id: c.id, preset: "coll" })) },
].map(group => ({ ...group, entries: group.entries as { id: string; setup: string; notation: string; preset: StagePresetId; stage?: string }[] }));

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
      const question = item.stage ? `?stage=${item.stage}` : "";
      await page.goto(`/#/learn/${collection}/${item.id}${question}`);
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

test("Beginner exposes the real Chameleon setup and replays the lesson", async ({ page }) => {
  await page.clock.install();
  await page.goto("/#/learn/method/lbl/yellow-face");
  const method = page.getByTestId("v3-method-overview-lbl");
  const lesson = method.getByTestId("v3-stage-example-lbl-yf-diag");
  await expect(lesson).toContainText("Two Adjacent Yellow Corners");
  await lesson.click();
  const stage = method.getByTestId("v3-stage-player");
  const cube = stage.getByTestId("v3-tactile-cube");
  const topFace = cube.locator(".v3-face-U [data-color]");
  const yellowCount = () => topFace.evaluateAll(stickers =>
    stickers.filter((n, index) => [0, 2, 6, 8].includes(index) && n.getAttribute("data-color") === "U").length
  );
  await expect.poll(yellowCount).toBe(2);
  const count = Number(await stage.getByTestId("v3-stage-move-progress").getAttribute("data-total"));
  expect(count).toBeGreaterThan(0);
  await stage.getByRole("button", { name: "Play moves" }).click();
  await page.clock.runFor(count * 1000 + 140);
  await expect(stage.getByTestId("v3-stage-move-progress")).toHaveAttribute("data-completed", String(count));
  await expect.poll(yellowCount).toBe(1);
});
