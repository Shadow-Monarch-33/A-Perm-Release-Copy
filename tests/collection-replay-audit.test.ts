import { readFileSync } from "node:fs";
import { expect, it } from "vitest";
import { puzzles } from "cubing/puzzles";
import { projectCube } from "../src/core/cubePreview";
import { compactCubeNotation } from "../src/algorithms/compactNotation";
import { playableMoves } from "../src/v3/learn/stageReplay";
import { CMLL_DIAGRAM_DATA } from "../src/algorithms/data/cmllDiagramData";
import { F2L_DIAGRAM_DATA } from "../src/algorithms/data/f2lDiagramData";
import { projectSyncCube } from "../src/v3/cube/stagePresets";
import { algorithmCases } from "../src/algorithms/data/cases";
import { CMLL_42_CASES } from "../src/algorithms/data/roux";
import { roleCase, twoLookStages, validateStageRole } from "../src/algorithms/twoLook";
import { goal, prerequisite, signature } from "../src/imports/validation";
import { readImported } from "../src/imports/runtime";
import { casePattern, validateCase } from "../src/algorithms/cube";

const cells = (xs: {face:string; row:number; col:number; color:string}[]) =>
  xs.map(s => s.face + s.row + s.col + s.color).sort().join(" ");
const families = ["f2l", "cmll", "coll", "oll", "pll"] as const;
const counts = {f2l:250, cmll:47, coll:110, oll:182, pll:72};
it("agrees sticker-for-sticker on the setup and every move of every shipped case formula", async () => {
  const kp = await puzzles["3x3x3"].kpuzzle(), solved = kp.defaultPattern();
  const checked = new Set<string>();
  const replay = (name:string, setup:string, notation:string) => {
    for (const text of [setup, notation]) {
      expect(kp.algToTransformation(compactCubeNotation(text)).isIdentical(kp.algToTransformation(text)), name).toBe(true);
    }
    const setupMoves = playableMoves(setup), answerMoves = playableMoves(notation);
    expect(setupMoves.length,name + " supported setup").toBeGreaterThan(0);
    expect(answerMoves.length,name + " supported formula").toBeGreaterThan(0);
    let actual = solved.applyAlg(setup), moves = setupMoves.join(" ");
    const compare = () => {
      if (checked.has(moves)) return;
      expect(cells(projectSyncCube(moves)), name + ": " + moves).toBe(cells(projectCube(actual)));
      checked.add(moves);
    };
    compare();
    for (const token of answerMoves) {
      actual = actual.applyAlg(token); moves += " " + token; compare();
    }
    return actual;
  };
  for (const c of algorithmCases) {
    expect(validateCase(kp,c)).toBe(true);
    for (const v of c.variants) replay(c.id,v.setup,v.notation);
  }
  for (const stage of twoLookStages) for (const role of stage.roles) {
    expect(validateStageRole(stage,role,kp)).toBe(true);
    for (const v of roleCase(role).variants) replay(role.caseId,v.setup,v.notation);
  }
  const classes = new Set<string>();
  for(const c of CMLL_42_CASES) {
    const start = solved.applyAlg(c.setup);
    classes.add(signature("cmll",start));
    const stickers = projectCube(start);
    const at = (face:string,row:number,col:number) => stickers.find(s=>s.face===face && s.row===row && s.col===col)!.color;
    expect(CMLL_DIAGRAM_DATA[c.id],c.id).toEqual({
      UBL:{U:at("U",0,0),B:at("B",0,2),L:at("L",0,0)},
      UBR:{U:at("U",0,2),B:at("B",0,0),R:at("R",0,2)},
      UFL:{U:at("U",2,0),F:at("F",0,0),L:at("L",0,2)},
      UFR:{U:at("U",2,2),F:at("F",0,2),R:at("R",0,0)},
    });
    expect(prerequisite("cmll",start), c.id).toBe(true);
    expect(goal("cmll",replay(c.id,c.setup,c.alg)), c.id).toBe(true);
  }
  expect(classes.size).toBe(42);
  for (const family of families) {
    const catalog = readImported(JSON.parse(readFileSync("public/algorithms/" + family + "-v1.json","utf8")));
    expect(catalog.reduce((n,c)=>n+c.variants.length,0)).toBe(counts[family]);
    for (const c of catalog) {
      if (family === "f2l") {
        const setup = solved.applyAlg(c.variants[0].setup);
        for (const s of projectCube(setup)) {
          if (s.face !== "U" && s.face !== "F" && s.face !== "R") continue;
          const entry = F2L_DIAGRAM_DATA[c.id][s.face][s.row*3+s.col];
          const piece = setup.patternData[s.orbit].pieces[s.location];
          expect(entry.color,c.id).toBe(s.color);
          expect(entry.isTarget,c.id).toBe(s.orbit === "CORNERS" && piece === 4 || s.orbit === "EDGES" && piece === 8);
        }
      }
      if (family === "cmll") expect(classes.has(c.signature),c.id).toBe(true);
      if (family === "oll" || family === "pll") {
        const named = algorithmCases.find(entry => entry.id === c.id);
        expect(named,c.id).toBeDefined();
        expect(signature(family, casePattern(kp,named!)),c.id).toBe(c.signature);
      }
      for (const v of c.variants) {
        const start = solved.applyAlg(v.setup);
        expect(signature(family,start),v.id).toBe(c.signature);
        expect(prerequisite(family,start),v.id).toBe(true);
        expect(goal(family,replay(v.id,v.setup,v.notation)),v.id).toBe(true);
      }
    }
  }
}, 180000);
