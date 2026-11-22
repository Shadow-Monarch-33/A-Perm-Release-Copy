import { describe, expect, it } from "vitest";
import { puzzles } from "cubing/puzzles";
import { Alg } from "cubing/alg";
import type { KPattern } from "cubing/kpuzzle";
import {
  CMLL_42_CASES,
  ROUX_FB_EXAMPLES,
  ROUX_LSE_CASES,
  ROUX_SB_EXAMPLES,
  ROUX_WALKTHROUGH,
} from "../src/algorithms/data/roux";
import { CMLL_DIAGRAM_DATA } from "../src/algorithms/data/cmllDiagramData";

// cubing.js 3x3x3 orbit indices:
// CORNERS: 0=URF(UFR), 1=UBR, 2=UBL, 3=UFL, 4=DFR, 5=DFL, 6=DBL, 7=DBR
// EDGES:   0=UF, 1=UR, 2=UB, 3=UL, 4=DF, 5=DR, 6=DB, 7=DL, 8=FR, 9=FL, 10=BR, 11=BL
// CENTERS: 0=U, 1=R, 2=F, 3=D? Wait: let's check via CENTERS pieces [0..5] === [0..5]

function fbSolved(pat: KPattern): boolean {
  const c = pat.patternData.CORNERS;
  const e = pat.patternData.EDGES;
  const cornersOk = [5, 6].every((i) => c.pieces[i] === i && c.orientation[i] === 0);
  const edgesOk = [7, 9, 11].every((i) => e.pieces[i] === i && e.orientation[i] === 0);
  return cornersOk && edgesOk;
}

function sbSolved(pat: KPattern): boolean {
  const c = pat.patternData.CORNERS;
  const e = pat.patternData.EDGES;
  const cornersOk = [4, 7].every((i) => c.pieces[i] === i && c.orientation[i] === 0);
  const edgesOk = [5, 8, 10].every((i) => e.pieces[i] === i && e.orientation[i] === 0);
  return cornersOk && edgesOk;
}

function uCornersSolved(pat: KPattern): boolean {
  const c = pat.patternData.CORNERS;
  return [0, 1, 2, 3].every((i) => c.pieces[i] === i && c.orientation[i] === 0);
}

function lseEdgesSolved(pat: KPattern): boolean {
  const e = pat.patternData.EDGES;
  return [0, 1, 2, 3, 4, 6].every((i) => e.pieces[i] === i && e.orientation[i] === 0);
}

function mSliceCentersSolved(pat: KPattern): boolean {
  return pat.patternData.CENTERS.pieces.every((p, i) => p === i);
}

function fullySolved(pat: KPattern): boolean {
  return pat.experimentalIsSolved({
    ignorePuzzleOrientation: false,
    ignoreCenterOrientation: true,
  });
}

describe("Roux Method 3D Cube-State Mathematical Accuracy", () => {
  it("First Block (FB) examples show FB being built with Right Block, U-layer & M-slice genuinely scrambled", async () => {
    const kp = await puzzles["3x3x3"].kpuzzle();
    const def = kp.defaultPattern();

    for (const ex of ROUX_FB_EXAMPLES) {
      const start = def.applyAlg(new Alg(ex.setup));
      const end = start.applyAlg(new Alg(ex.solution));
      const reversed = end.applyAlg(new Alg(ex.solution).invert());

      expect(fbSolved(start), `${ex.id} start should not already have FB solved`).toBe(false);
      expect(fbSolved(end), `${ex.id} end must solve FB`).toBe(true);
      expect(sbSolved(end), `${ex.id} must NOT falsely show SB solved`).toBe(false);
      expect(lseEdgesSolved(end), `${ex.id} must NOT falsely show LSE solved`).toBe(false);
      expect(fullySolved(end), `${ex.id} must NOT end in a solved cube`).toBe(false);
      expect(reversed.isIdentical(start), `${ex.id} reverse playback must restore start`).toBe(true);
    }
  });

  it("Second Block (SB) examples preserve FB and complete SB without falsely completing F2L/M-slice", async () => {
    const kp = await puzzles["3x3x3"].kpuzzle();
    const def = kp.defaultPattern();

    for (const ex of ROUX_SB_EXAMPLES) {
      const start = def.applyAlg(new Alg(ex.setup));
      const end = start.applyAlg(new Alg(ex.solution));
      const reversed = end.applyAlg(new Alg(ex.solution).invert());

      expect(fbSolved(start), `${ex.id} start must preserve FB`).toBe(true);
      expect(sbSolved(start), `${ex.id} start should not already have SB solved`).toBe(false);
      expect(fbSolved(end), `${ex.id} end must preserve FB`).toBe(true);
      expect(sbSolved(end), `${ex.id} end must solve SB`).toBe(true);
      expect(uCornersSolved(end), `${ex.id} must leave U corners unsolved for CMLL`).toBe(false);
      expect(lseEdgesSolved(end), `${ex.id} must leave LSE 6 edges unsolved (not CFOP F2L)`).toBe(false);
      expect(fullySolved(end), `${ex.id} must NOT end in a solved cube`).toBe(false);
      expect(reversed.isIdentical(start), `${ex.id} reverse playback must restore start`).toBe(true);
    }
  });

  it("All 42 CMLL cases preserve both Roux blocks, solve U corners, keep LSE unresolved, and match 2D diagrams", async () => {
    const kp = await puzzles["3x3x3"].kpuzzle();
    const def = kp.defaultPattern();

    expect(CMLL_42_CASES.length).toBe(42);

    for (const c of CMLL_42_CASES) {
      const start = def.applyAlg(new Alg(c.setup));
      const alg = new Alg(c.alg);
      const end = start.applyAlg(alg);
      const reversed = end.applyAlg(alg.invert());

      // Pre-algorithm: blocks solved, LSE scrambled
      expect(fbSolved(start), `${c.id} start FB`).toBe(true);
      expect(sbSolved(start), `${c.id} start SB`).toBe(true);
      expect(lseEdgesSolved(start), `${c.id} start must have LSE scrambled`).toBe(false);

      // Post-algorithm: blocks preserved, all 4 U corners solved, LSE STILL unresolved (not solved cube!)
      expect(fbSolved(end), `${c.id} end FB`).toBe(true);
      expect(sbSolved(end), `${c.id} end SB`).toBe(true);
      expect(uCornersSolved(end), `${c.id} end U corners`).toBe(true);
      expect(lseEdgesSolved(end), `${c.id} end must leave LSE unresolved`).toBe(false);
      expect(fullySolved(end), `${c.id} must NOT falsely end in a solved cube`).toBe(false);

      // Reverse playback restores exact start
      expect(reversed.isIdentical(start), `${c.id} reverse playback`).toBe(true);

      // 2D CMLLCaseDiagram top-face U-sticker orientation matches 3D start state
      const diagram = CMLL_DIAGRAM_DATA[c.id];
      expect(diagram, `Missing 2D diagram for ${c.id}`).toBeDefined();
      const or = start.patternData.CORNERS.orientation;
      // In cubing.js: 0=URF, 1=UBR, 2=UBL, 3=UFL; orientation 0 means U sticker is on U
      expect(diagram.UFR.U === "U", `${c.id} UFR orientation`).toBe(or[0] === 0);
      expect(diagram.UBR.U === "U", `${c.id} UBR orientation`).toBe(or[1] === 0);
      expect(diagram.UBL.U === "U", `${c.id} UBL orientation`).toBe(or[2] === 0);
      expect(diagram.UFL.U === "U", `${c.id} UFL orientation`).toBe(or[3] === 0);
    }
  });

  it("All LSE substages (4a EO, 4b UL/UR, 4c M-slice) preserve blocks & corners and model exact sub-step goals", async () => {
    const kp = await puzzles["3x3x3"].kpuzzle();
    const def = kp.defaultPattern();

    for (const lse of ROUX_LSE_CASES) {
      const start = def.applyAlg(new Alg(lse.setup));
      const alg = new Alg(lse.alg);
      const end = start.applyAlg(alg);
      const reversed = end.applyAlg(alg.invert());

      expect(fbSolved(start), `${lse.id} start FB`).toBe(true);
      expect(sbSolved(start), `${lse.id} start SB`).toBe(true);
      expect(fbSolved(end), `${lse.id} end FB`).toBe(true);
      expect(sbSolved(end), `${lse.id} end SB`).toBe(true);
      expect(uCornersSolved(end), `${lse.id} end U corners`).toBe(true);
      expect(reversed.isIdentical(start), `${lse.id} reverse playback`).toBe(true);

      if (lse.substep === "4a-eo") {
        const startEoOk = [0, 1, 2, 3, 4, 6].every(
          (i) => start.patternData.EDGES.orientation[i] === 0,
        );
        const endEoOk = [0, 1, 2, 3, 4, 6].every(
          (i) => end.patternData.EDGES.orientation[i] === 0,
        );
        expect(startEoOk, `${lse.id} start must have bad edges`).toBe(false);
        expect(endEoOk, `${lse.id} end must orient all 6 LSE edges`).toBe(true);
        expect(fullySolved(end), `${lse.id} 4a must leave 4b/4c unsolved`).toBe(false);
      } else if (lse.substep === "4b-ulur") {
        // UL=3, UR=1
        const startUlUrOk =
          start.patternData.EDGES.pieces[1] === 1 &&
          start.patternData.EDGES.pieces[3] === 3;
        const endUlUrOk =
          end.patternData.EDGES.pieces[1] === 1 &&
          end.patternData.EDGES.pieces[3] === 3 &&
          end.patternData.EDGES.orientation[1] === 0 &&
          end.patternData.EDGES.orientation[3] === 0;
        expect(startUlUrOk, `${lse.id} start must have UL/UR unplaced`).toBe(false);
        expect(endUlUrOk, `${lse.id} end must place UL and UR`).toBe(true);
        expect(fullySolved(end), `${lse.id} 4b must leave 4c M-slice unsolved`).toBe(false);
      } else if (lse.substep === "4c-m-slice") {
        expect(fullySolved(start), `${lse.id} start must not already be solved`).toBe(false);
        expect(fullySolved(end) && mSliceCentersSolved(end), `${lse.id} 4c must solve cube`).toBe(true);
      }
    }
  });

  it("ROUX_WALKTHROUGH progresses validly through FB -> SB -> CMLL -> 4a -> 4b -> 4c", async () => {
    const kp = await puzzles["3x3x3"].kpuzzle();
    let state = kp.defaultPattern().applyAlg(new Alg(ROUX_WALKTHROUGH.scramble));

    state = state.applyAlg(new Alg(ROUX_WALKTHROUGH.steps[0].moves));
    expect(fbSolved(state)).toBe(true);
    expect(sbSolved(state)).toBe(false);

    state = state.applyAlg(new Alg(ROUX_WALKTHROUGH.steps[1].moves));
    expect(fbSolved(state) && sbSolved(state)).toBe(true);
    expect(uCornersSolved(state)).toBe(false);

    state = state.applyAlg(new Alg(ROUX_WALKTHROUGH.steps[2].moves));
    expect(fbSolved(state) && sbSolved(state) && uCornersSolved(state)).toBe(true);
    expect(lseEdgesSolved(state)).toBe(false);

    state = state.applyAlg(new Alg(ROUX_WALKTHROUGH.steps[3].moves));
    expect([0, 1, 2, 3, 4, 6].every((i) => state.patternData.EDGES.orientation[i] === 0)).toBe(true);

    state = state.applyAlg(new Alg(ROUX_WALKTHROUGH.steps[4].moves));
    expect(state.patternData.EDGES.pieces[1] === 1 && state.patternData.EDGES.pieces[3] === 3).toBe(true);

    state = state.applyAlg(new Alg(ROUX_WALKTHROUGH.steps[5].moves));
    expect(fullySolved(state) && mSliceCentersSolved(state)).toBe(true);
  });
});
