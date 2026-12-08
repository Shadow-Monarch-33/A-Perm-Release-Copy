import { describe, expect, it } from "vitest";
import { puzzles } from "cubing/puzzles";
import { projectCube } from "../src/core/cubePreview";
import collCases from "../public/algorithms/coll-v1.json";
import f2lCases from "../public/algorithms/f2l-v1.json";
import { algorithmCases } from "../src/algorithms/data/cases";
import { CMLL_42_CASES, ROUX_LSE_CASES } from "../src/algorithms/data/roux";
import { ZZ_F2L_CASES, ZZ_OCLL_CASES } from "../src/algorithms/data/zz";
import {
  buildStagePresetStickers,
  defaultAnglesForPreset,
  defaultLongitudeForPreset,
  projectSyncCube,
  stageTurnLayout,
  toTwistyStickeringMask,
  type CubeFaceId,
  type CubeSticker,
} from "../src/v3/cube/stagePresets";

function cellColor(
  stickers: CubeSticker[],
  face: CubeFaceId,
  row: number,
  col: number,
) {
  return stickers.find((s) => s.face === face && s.row === row && s.col === col)
    ?.color;
}

describe("V3 stage-aware cube projection and masks", () => {
  it("matches cubing KPuzzle projection bit-for-bit across Roux, ZZ, wide, and slice moves", async () => {
    const kp = await puzzles["3x3x3"].kpuzzle();
    const order: Record<CubeFaceId, number> = {
      U: 0,
      R: 1,
      F: 2,
      D: 3,
      L: 4,
      B: 5,
    };
    const cases = [
      "",
      "U D' R L' F B' M E' S r l' u d' f b x y z",
      "M2 U M2 U' M' U' M U2' M' U' M",
      CMLL_42_CASES[0].setup,
      CMLL_42_CASES[6].setup,
      ZZ_F2L_CASES[1].setup,
      ZZ_OCLL_CASES[0].setup,
    ];

    for (const alg of cases) {
      const kStickers = projectCube(kp.defaultPattern().applyAlg(alg))
        .map((s) => ({
          face: s.face as CubeFaceId,
          row: s.row,
          col: s.col,
          color: s.color,
        }))
        .sort(
          (a, b) =>
            order[a.face] - order[b.face] || a.row - b.row || a.col - b.col,
        );
      const syncStickers = projectSyncCube(alg).map((s) => ({
        face: s.face,
        row: s.row,
        col: s.col,
        color: s.color,
      }));
      expect(syncStickers).toEqual(kStickers);
    }
  });

  it("renders the verified setup for every Execution case", async () => {
    const solved = (await puzzles["3x3x3"].kpuzzle()).defaultPattern();
    const setups = [
      ...algorithmCases.filter(c => c.familyId === "oll" || c.familyId === "pll"),
      ...collCases.cases,
      ...f2lCases.cases,
    ].map(c => ({ id: c.id, setup: c.variants[0].setup }));
    setups.push(...CMLL_42_CASES);
    const cells = (rows: { face: string; row: number; col: number; color: string }[]) =>
      rows.map(cell => `${cell.face}${cell.row}${cell.col}:${cell.color}`).sort();
    for (const { id, setup } of setups) {
      expect(cells(projectSyncCube(setup)), id).toEqual(cells(projectCube(solved.applyAlg(setup))));
    }
  });

  it("Roux First Block masks all non-L-block cubies black and orients camera Left-Front-Top", () => {
    const fb = buildStagePresetStickers("roux-first");
    expect(fb.filter((s) => s.color !== "N")).toHaveLength(13);
    expect(fb.filter((s) => s.color === "N")).toHaveLength(41);

    // L center & Left 1x2x3 block stickers colored
    expect(cellColor(fb, "L", 1, 1)).toBe("L");
    expect(cellColor(fb, "L", 2, 1)).toBe("L");
    expect(cellColor(fb, "F", 1, 0)).toBe("F");
    expect(cellColor(fb, "F", 2, 0)).toBe("F");
    expect(cellColor(fb, "D", 0, 0)).toBe("D");

    // Unrelated centers and right/middle pieces are strictly black ("N")
    expect(cellColor(fb, "U", 1, 1)).toBe("N");
    expect(cellColor(fb, "F", 1, 1)).toBe("N");
    expect(cellColor(fb, "R", 1, 1)).toBe("N");
    expect(cellColor(fb, "B", 1, 1)).toBe("N");
    expect(cellColor(fb, "D", 1, 1)).toBe("N");
    expect(cellColor(fb, "R", 2, 0)).toBe("N");

    expect(defaultAnglesForPreset("roux-first").y).toBeGreaterThan(0);
    expect(defaultLongitudeForPreset("roux-first")).toBeLessThan(0);
  });

  it("Roux Second Block & CMLL mask M-slice centers and LSE edges black (never CFOP F2L)", () => {
    const sb = buildStagePresetStickers("roux-blocks");
    const cfopF2l = buildStagePresetStickers("cfop-f2l");

    expect(sb).not.toEqual(cfopF2l);
    expect(sb.filter((s) => s.color !== "N")).toHaveLength(26);
    expect(sb.filter((s) => s.color === "N")).toHaveLength(28);

    // M-slice centers (U, F, B, D) and LSE edges must remain black ("N")
    expect(cellColor(sb, "U", 1, 1)).toBe("N");
    expect(cellColor(sb, "F", 1, 1)).toBe("N");
    expect(cellColor(sb, "B", 1, 1)).toBe("N");
    expect(cellColor(sb, "D", 1, 1)).toBe("N");
    expect(cellColor(sb, "F", 2, 1)).toBe("N");
    expect(cellColor(sb, "D", 0, 1)).toBe("N");

    // Both 1x2x3 blocks are colored
    expect(cellColor(sb, "L", 1, 1)).toBe("L");
    expect(cellColor(sb, "R", 1, 1)).toBe("R");
    expect(cellColor(sb, "F", 2, 2)).toBe("F");
    expect(cellColor(sb, "F", 1, 2)).toBe("F");

    // CMLL reflects distinct corner setups while keeping M-slice & LSE black
    const cmllO1 = buildStagePresetStickers("roux-cmll", {
      setupAlg: CMLL_42_CASES.find((c) => c.id === "cmll-o1")!.setup,
    });
    const cmllH1 = buildStagePresetStickers("roux-cmll", {
      setupAlg: CMLL_42_CASES.find((c) => c.id === "cmll-h1")!.setup,
    });
    expect(cmllO1.filter((s) => s.color !== "N")).toHaveLength(38);
    expect(cmllO1.filter((s) => s.color === "N")).toHaveLength(16);
    expect(cmllO1).not.toEqual(cmllH1);
    expect(cellColor(cmllH1, "F", 1, 1)).toBe("N");
    expect(cellColor(cmllH1, "U", 2, 1)).toBe("N");
  });

  it("Roux LSE substeps 4a/4b/4c render active LSE states (never a solved cube)", () => {
    const solved = buildStagePresetStickers("solved");
    for (const preset of ["roux-lse", "roux-lse-4a", "roux-lse-4b", "roux-lse-4c"] as const) {
      const stickers = buildStagePresetStickers(preset);
      expect(stickers).not.toEqual(solved);
    }

    const eo4a = buildStagePresetStickers("roux-lse-4a", {
      setupAlg: ROUX_LSE_CASES[0].setup,
    });
    expect(eo4a.filter((s) => s.color === "N")).toHaveLength(6);
  });

  it("ZZ EOCross, F2L, OCLL, and PLL render distinct method-accurate masks", () => {
    const solved = buildStagePresetStickers("solved");
    const cfopF2l = buildStagePresetStickers("cfop-f2l");
    const cfopOll = buildStagePresetStickers("cfop-oll");

    const eocross = buildStagePresetStickers("zz-eocross");
    expect(eocross.filter((s) => s.color !== "N")).toHaveLength(22);
    expect(eocross.filter((s) => s.color === "N")).toHaveLength(32);
    // All 4 D-cross edges and 6 centers colored, all 8 corners black
    expect(cellColor(eocross, "D", 0, 1)).toBe("D");
    expect(cellColor(eocross, "F", 2, 1)).toBe("F");
    expect(cellColor(eocross, "U", 2, 2)).toBe("N");
    expect(cellColor(eocross, "D", 0, 2)).toBe("N");

    // ZZ F2L preserves EO U-edge markers + active slot pair while masking U-corners black
    const zzF2l = buildStagePresetStickers("zz-f2l", {
      setupAlg: ZZ_F2L_CASES[1].setup, // FL slot setup L' U' L U
    });
    expect(zzF2l).not.toEqual(cfopF2l);

    // ZZ OCLL shows yellow cross + corner twists, never a flat solved top
    const zzOcll = buildStagePresetStickers("zz-ocll", {
      setupAlg: ZZ_OCLL_CASES[0].setup, // Sune
    });
    expect(zzOcll).not.toEqual(cfopOll);
    expect(cellColor(zzOcll, "U", 0, 1)).toBe("U");
    expect(cellColor(zzOcll, "U", 1, 2)).toBe("U");
    expect(cellColor(zzOcll, "U", 2, 1)).toBe("U");
    expect(cellColor(zzOcll, "U", 1, 0)).toBe("U");

    const zzPll = buildStagePresetStickers("zz-pll");
    expect(zzPll).not.toEqual(zzOcll);
    expect(zzPll).not.toEqual(solved);
  });

  it("exports valid TwistyPlayer stickering masks and preserves canonical algorithm datasets", () => {
    const mask = toTwistyStickeringMask("roux-blocks");
    expect(mask.orbits.CENTERS.pieces).toHaveLength(6);
    expect(mask.orbits.EDGES.pieces).toHaveLength(12);
    expect(mask.orbits.CORNERS.pieces).toHaveLength(8);
    expect(mask.orbits.CENTERS.pieces[2]?.facelets[0]).toBe("ignored");
    expect(mask.orbits.CENTERS.pieces[1]?.facelets[0]).toBe("regular");

    expect(CMLL_42_CASES).toHaveLength(42);
    expect(ZZ_F2L_CASES).toHaveLength(12);
    expect(ZZ_OCLL_CASES).toHaveLength(7);
    expect(algorithmCases).toHaveLength(78);
    expect(algorithmCases.every((c) => c.variants.length === 1)).toBe(true);
  });
});

describe("inline cube turns", () => {
  it.each([
    ["R", "x", 90, [1]],
    ["U'", "y", 90, [1]],
    ["F", "z", 90, [1]],
    ["L2", "x", 180, [-1]],
    ["B'", "z", 90, [-1]],
    ["M", "x", -90, [0]],
    ["E", "y", 90, [0]],
    ["S2", "z", 180, [0]],
    ["Rw", "x", 90, [0, 1]],
    ["d", "y", 90, [-1, 0]],
    ["z", "z", 90, [-1, 0, 1]],
  ] as const)("moves the expected slabs for %s", (token, axis, degrees, moving) => {
    const layout = stageTurnLayout(token)!;
    expect(layout.axis).toBe(axis);
    expect(layout.degrees).toBe(degrees);
    expect(layout.layers.filter((layer) => layer.moving).map((layer) => layer.index)).toEqual(moving);
    for (const face of ["U", "R", "F", "D", "L", "B"] as const) {
      for (let row = 0; row < 3; row++) for (let col = 0; col < 3; col++) {
        const drawn = layout.layers.filter(({ clips }) => {
          const clip = clips[face];
          return clip && row >= clip[0] && row <= 2 - clip[2] && col >= clip[3] && col <= 2 - clip[1];
        });
        expect(drawn).toHaveLength(1);
      }
    }
  });
});
