import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { MemoryRouter } from "react-router";
import { afterEach, describe, expect, it, vi } from "vitest";
import { cfopRoute } from "../src/v3/learn/cfopRoutes";
import { CfopPreview } from "../src/v3/learn/CfopPreview";
import { puzzles } from "cubing/puzzles";
import { pllCases } from "../src/algorithms/data/pll";
import { f2lSolved } from "../src/algorithms/cube";
import { recognizeStage, stageGoal, twoLookStages } from "../src/algorithms/twoLook";
import { basicStages } from "../src/v3/learn/basicCfop";
import { playableMoves } from "../src/v3/learn/stageReplay";
import { buildStagePresetStickers } from "../src/v3/cube/stagePresets";
import { readFileSync } from "node:fs";
import { firstSolveStages } from "../src/v3/learn/firstSolve";

afterEach(() => vi.unstubAllGlobals());

function render(path: string) {
  vi.stubGlobal("window", { matchMedia: () => ({ matches: true }) });
  const route = cfopRoute(path.split("?")[0]);
  if (route.view === "redirect" || route.view === "collection" || route.view === "case" || route.view === "notation") throw Error("Expected a lesson or index");
  return renderToStaticMarkup(createElement(MemoryRouter, { initialEntries: [path] }, createElement(CfopPreview, { route })));
}

describe("CFOP preview", () => {
  it("closes alternate entries and malformed paths", () => {
    for (const path of ["method/roux", "methods/zz", "2look-pll", "cmll", "coll", "notation/more", "cfop/notation", "algorithm-basics",
      "cfop/roux", "pll/%ZZ", "oll/foo/bar"]) {
      expect(cfopRoute("/learn/" + path)).toEqual({ view: "index" });
    }
    expect(cfopRoute("/algorithms/roux/cmll")).toEqual({ view: "index" });
    expect(cfopRoute("/learn/f2l/import-logiqx-f2l-1")).toEqual({
      view: "case", collection: "f2l", caseId: "import-logiqx-f2l-1",
    });
  });

  it("offers both CFOP paths and a direct first solve", () => {
    expect(cfopRoute("/learn/notation")).toEqual({ view: "notation" });
    const index = render("/learn");
    expect(index).toContain("Cube Notation");
    expect(index).toMatch(/Start here<.*Cube Notation.*Layer by Layer.*first solve in seven steps.*Methods</);
    expect(index.match(/href="[^"]+"/g)).toEqual([
      'href="/learn/notation"', 'href="/learn/layer-by-layer"', 'href="/learn/cfop"',
    ]);
    const chooser = render("/learn/cfop");
    expect(chooser).not.toMatch(/First time solving|Layer by Layer/i);
    expect(chooser).not.toMatch(/Reading turns|turns it counterclockwise/);
    expect(chooser.match(/href="[^"]+"/g)).toEqual([
      'href="/learn"', 'href="/learn/cfop/beginner"', 'href="/learn/cfop/advanced"',
    ]);
  });

  it("redirects the old guide and every stage to a lesson with a direct return to Learn", () => {
    for (const suffix of ["", ...firstSolveStages.map(stage => "/" + stage.id)]) {
      const to = "/learn/layer-by-layer" + suffix;
      expect(cfopRoute("/learn/cfop/beginner/first-solve" + suffix)).toEqual({ view: "redirect", to });
      expect(render(to)).toContain('aria-label="Back to Learn" href="/learn"');
    }
  });

  it("keeps every first-solve goal without an algorithm or collection shortcut", () => {
    for (const stage of firstSolveStages) {
      const html = render("/learn/layer-by-layer/" + stage.id);
      expect(html.replaceAll("&#x27;", "'")).toContain(stage.description);
      expect(html).toContain(stage.check);
      expect(html).not.toMatch(/How to read the moves|Cube Notation|learn\/notation/);
      for (const item of stage.examples) expect(html).toContain(item.title);
      expect(html.match(/href="\/learn\/layer-by-layer\//g)).toHaveLength(7);
      expect(html).not.toMatch(/<code|2-Look|Explore |Play moves/);
    }
  });

  it("keeps the seven stages in solving order without teaching notation", () => {
    const html = render("/learn/layer-by-layer").replaceAll("&#x27;", "'");
    expect(html).not.toMatch(/U means up|A prime|A number after parentheses/);
    expect(Array.from(html.matchAll(/layer-by-layer\/([a-z-]+)"/g), match => match[1])).toEqual([
      "cross", "corners", "middle", "yellow-cross", "position-edges", "yellow-face", "position-corners",
    ]);
  });

  it("shows just the yellow cross before a first-solve example is selected", () => {
    const html = render("/learn/layer-by-layer/yellow-cross");
    const top = html.split("v3-face-U")[1].split("</div>")[0];
    const colors = Array.from(top.matchAll(/data-color="(.)"/g), match => match[1]);
    expect(colors.join("")).toBe("NUNUUUNUN");
  });

  it("opens one basic exercise and one look at a time", () => {
    for (const [path, text, count] of [
      ["cross", "Hold white down", 2], ["f2l", "Join them on top", 3],
      ["oll", "Read only the four yellow edges", 3], ["oll?case=oll-27", "Only the front-left corner", 7],
      ["pll", "Compare the two top corners", 2], ["pll?case=pll-z", "front edge belongs on the left", 4],
    ] as const) {
      const html = render("/learn/cfop/beginner/" + path);
      expect(html).toContain(text);
      expect(html.match(/<option /g)).toHaveLength(count);
      expect(html.match(/data-testid="v3-stage-player"/g)).toHaveLength(1);
      expect(html).not.toMatch(/First solve|first-solve|layer-by-layer/i);
      expect(html).not.toMatch(/Explore |benchmark|15-second|<details open/);
    }
  });

  it("shows and replays T for adjacent corners, not F with the same headlights", async () => {
    const pll = basicStages.find(stage => stage.id === "pll")!;
    const exercise = pll.steps[0].exercises[0];
    expect(exercise.id).toBe("pll-t");
    const solved = (await puzzles["3x3x3"].kpuzzle()).defaultPattern();
    const start = solved.applyAlg(playableMoves(exercise.setup).join(" "));
    const moves = playableMoves(exercise.alg).join(" ");
    const t = "R U R' U' R' F R2 U' R' U' R U R' F'";
    const f = pllCases.find(entry => entry.id === "pll-f")!.variants[0].setup;
    // UFR ↔ UBR and UR ↔ UL. F swaps UF ↔ UB instead.
    for (const pattern of [start, solved.applyAlg(moves)]) {
      expect(pattern.patternData.CORNERS.orientation).toEqual(solved.patternData.CORNERS.orientation);
      expect(pattern.patternData.EDGES.orientation).toEqual(solved.patternData.EDGES.orientation);
      expect(pattern.patternData.CORNERS.pieces).toEqual([1, 0, 2, 3, 4, 5, 6, 7]);
      expect(pattern.patternData.EDGES.pieces).toEqual([0, 3, 2, 1, 4, 5, 6, 7, 8, 9, 10, 11]);
    }
    expect(moves).toBe(t);
    expect(stageGoal("ep", start.applyAlg(moves))).toBe(true);
    const stickers = (setupAlg: string) => buildStagePresetStickers(pll.preset, { setupAlg });
    expect(stickers(exercise.setup)).toEqual(stickers(t));
    expect(stickers(exercise.setup)).not.toEqual(stickers(f));
    expect(stickers(exercise.setup + " " + moves)).toEqual(stickers(""));
    expect(render("/learn/cfop/beginner/pll").replaceAll("&#x27;", "'")).toContain(t);
  });

  it("replays the actual exercise setups to their checkpoints", async () => {
    const solved = (await puzzles["3x3x3"].kpuzzle()).defaultPattern();
    const fixtures = JSON.parse(readFileSync("public/algorithms/f2l-v1.json", "utf8")).cases;
    const cross = (p: typeof solved) => [4,5,6,7].every(i =>
      p.patternData.EDGES.pieces[i] === i && p.patternData.EDGES.orientation[i] === 0);
    for (const stage of basicStages) {
      for (const [index, step] of stage.steps.entries()) {
        const look = twoLookStages.filter(item => item.familyId === stage.id)[index];
        if (look) expect(step.exercises.map(e => e.id)).toEqual(look.roles.map(role => role.caseId));
        for (const e of step.exercises) {
          const setup = playableMoves(e.setup).join(" ");
          const moves = playableMoves(e.alg).join(" ");
          expect(setup && moves && e.detail).toBeTruthy();
          const start = solved.applyAlg(setup);
          const end = start.applyAlg(moves);
          const stickers = (setupAlg: string) => buildStagePresetStickers(stage.preset, { setupAlg });
          expect(stickers(setup)).not.toEqual(stickers(setup + " " + moves));
          if (look) {
            expect(recognizeStage(look, start)).toMatchObject({ role: { caseId: e.id }, auf: 0 });
            expect(stageGoal(look.id, end)).toBe(true);
            if (look.id === "eo") expect(stageGoal("co", end)).toBe(false);
            if (look.id === "cp") expect(stageGoal("ep", end)).toBe(e.id === "pll-t");
          } else if (stage.id === "f2l") {
            const fixture = fixtures[[0,3,4][step.exercises.indexOf(e)]].variants[0];
            expect(moves).toBe(fixture.notation);
            expect(start.isIdentical(solved.applyAlg(fixture.setup))).toBe(true);
            expect(cross(start)).toBe(true);
            expect(f2lSolved(start)).toBe(false);
            expect(f2lSolved(end)).toBe(true);
          } else {
            expect(cross(start)).toBe(false);
            expect(cross(end)).toBe(true);
          }
        }
      }
    }
  });

  it("only offers the active advanced case set", () => {
    for (const [id, count] of [["cross", 0], ["f2l", 41], ["oll", 57], ["pll", 21]] as const) {
      const html = render("/learn/cfop/advanced/" + id);
      expect(html.match(/href="\/learn\/cfop\/advanced\//g)).toHaveLength(4);
      expect(html).not.toMatch(/<code|2-Look|15-second|benchmark/);
      expect(html.match(/Explore /g) ?? []).toHaveLength(count ? 1 : 0);
      if (count) expect(html).toContain(`Explore ${count} ${id.toUpperCase()} Cases`);
    }
  });
});
