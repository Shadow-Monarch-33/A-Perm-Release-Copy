import { describe, expect, it } from "vitest";
import { Alg } from "cubing/alg";
import { cube3x3x3 } from "cubing/puzzles";
import { BELT_WORKSHOP, LAU_WORKSHOP, METHOD_WORKSHOPS, PETRUS_WORKSHOP, type StageExample } from "../src/v3/learn/methodWorkshops";
import { projectCube } from "../src/core/cubePreview";
import { buildStagePresetStickers, projectSyncCube, toTwistyStickeringMask } from "../src/v3/cube/stagePresets";

const kpuzzle = await cube3x3x3.kpuzzle();
const cube = kpuzzle.defaultPattern();
const left222Edges = [4, 7, 9];
const left223Edges = [4, 6, 7, 9, 11];
const left223Corners = [5, 6];
const beltEdges = [8, 9, 10, 11];
type Pattern = typeof cube.patternData;
type Orbit = Pattern["EDGES"];

function solved(orbit: Orbit, indices: readonly number[], orientation = true) {
  return indices.every((i) => orbit.pieces[i] === i && (!orientation || orbit.orientation[i] === 0));
}

function block(pattern: Pattern, edges: readonly number[], corners: readonly number[]) {
  return solved(pattern.EDGES, edges) && solved(pattern.CORNERS, corners);
}

function position(example: StageExample, after: boolean) {
  const setup = cube.applyAlg(new Alg(example.setup ?? ""));
  return (after ? setup.applyAlg(new Alg(example.alg ?? "")) : setup).patternData;
}

function outerLayersSorted(pattern: Pattern) {
  return [0, 1, 2, 3].every((i) => pattern.CORNERS.pieces[i] < 4 && pattern.EDGES.pieces[i] < 4)
    && [4, 5, 6, 7].every((i) => pattern.CORNERS.pieces[i] >= 4 && pattern.EDGES.pieces[i] >= 4 && pattern.EDGES.pieces[i] < 8);
}

function allOriented(orbit: Orbit) {
  return orbit.orientation.every((value) => value === 0);
}

function inversionParity(values: readonly number[]) {
  return values.reduce((count, left, i) => count + values.slice(i + 1).filter((right) => left > right).length, 0) % 2;
}

describe("interactive method workshops", () => {
  it("preserves existing stage URLs and every stage has a legal nontrivial replay", () => {
    expect(PETRUS_WORKSHOP.map((step) => step.id)).toEqual(["222", "223", "eo", "f2l", "cp", "co", "ep"]);
    expect(BELT_WORKSHOP.map((step) => step.id)).toEqual(["belt", "separate", "orient", "permute"]);
    expect(LAU_WORKSHOP.map((step) => step.id)).toEqual(["ib-1", "if2l", "f2l-proper", "ll"]);
    for (const workshop of Object.values(METHOD_WORKSHOPS)) {
      for (const step of workshop!) {
        expect(step.examples?.find((example) => example.id === step.defaultExampleId)).toBeDefined();
        for (const example of step.examples!) {
          expect(example.alg).toBeTruthy();
          expect(example.setup).toBeTruthy();
          const before = position(example, false);
          const after = position(example, true);
          expect(before).not.toEqual(after);
          // Keep both previews compatible with the standard plain-turn notation.
          const { setup, alg } = example;
          expect(`${setup} ${alg}`.split(/\s+/).every((move) => /^[URFDLBMESxyzurfdlb](?:2|'|2')?$/.test(move))).toBe(true);
        }
      }
    }
  });

  it("keeps the preview positions and masked facelets in parity with the cube engine", () => {
    const sort = (items: { face: string; row: number; col: number; color: string }[]) =>
      items.map(({ face, row, col, color }) => `${face}${row}${col}:${color}`).sort();
    for (const workshop of Object.values(METHOD_WORKSHOPS)) {
      for (const stage of workshop!) {
        for (const example of stage.examples!) {
          const preset = example.preset ?? stage.preset;
          const setup = example.setup!;
          expect(sort(projectSyncCube(setup))).toEqual(sort(projectCube(cube.applyAlg(setup))));
          const size = buildStagePresetStickers(preset, { setupAlg: setup }).filter((cell) => cell.color !== "N").length;
          expect(size).toBeGreaterThan(0);
          expect(size).toBeLessThanOrEqual(54);
          expect(toTwistyStickeringMask(preset)).toHaveProperty("orbits.EDGES.pieces");
        }
      }
    }
  });

  it("reaches the seven Petrus goals without substituting a ZZ cross or a full solve", () => {
    const [corner, extension, eo, layers, cp, co, ep] = PETRUS_WORKSHOP.map((stage) => stage.examples!.at(-1)!);
    expect(block(position(corner, false), left222Edges, [5])).toBe(false);
    expect(block(position(corner, true), left222Edges, [5])).toBe(true);
    expect(block(position(corner, true), left223Edges, left223Corners)).toBe(false);

    expect(block(position(extension, false), left222Edges, [5])).toBe(true);
    expect(block(position(extension, true), left223Edges, left223Corners)).toBe(true);
    expect(block(position(extension, false), left223Edges, left223Corners)).toBe(false);

    for (const after of [false, true]) expect(block(position(eo, after), left223Edges, left223Corners)).toBe(true);
    expect(allOriented(position(eo, false).EDGES)).toBe(false);
    expect(allOriented(position(eo, true).EDGES)).toBe(true);
    expect(block(position(eo, true), [4, 5, 6, 7, 8, 9, 10, 11], [4, 5, 6, 7])).toBe(false);

    expect(allOriented(position(layers, false).EDGES)).toBe(true);
    expect(block(position(layers, true), [4, 5, 6, 7, 8, 9, 10, 11], [4, 5, 6, 7])).toBe(true);
    expect(solved(position(cp, false).CORNERS, [0, 1, 2, 3], false)).toBe(false);
    expect(solved(position(cp, true).CORNERS, [0, 1, 2, 3], false)).toBe(true);
    expect(allOriented(position(cp, true).CORNERS)).toBe(false);
    expect(solved(position(co, false).CORNERS, [0, 1, 2, 3], false)).toBe(true);
    expect(allOriented(position(co, false).CORNERS)).toBe(false);
    expect(solved(position(co, true).CORNERS, [0, 1, 2, 3])).toBe(true);
    expect(solved(position(co, true).EDGES, [0, 1, 2, 3])).toBe(false);
    expect(solved(position(ep, false).CORNERS, [0, 1, 2, 3])).toBe(true);
    expect(position(ep, true)).toEqual(cube.patternData);
  });

  it("uses valid Belt caps, including cross-cap edge, corner and permutation fixes", () => {
    const belt = BELT_WORKSHOP[0].examples!.find((example) => example.id === "belt-align-middle")!;
    expect(solved(position(belt, false).EDGES, beltEdges)).toBe(false);
    expect(solved(position(belt, true).EDGES, beltEdges)).toBe(true);
    expect(outerLayersSorted(position(belt, true))).toBe(false);
    for (const separation of BELT_WORKSHOP[1].examples!.filter((example) => !example.id.includes("-worked-"))) {
      expect(solved(position(separation, false).EDGES, beltEdges)).toBe(true);
      expect(outerLayersSorted(position(separation, false))).toBe(false);
      expect(outerLayersSorted(position(separation, true))).toBe(true);
      expect(solved(position(separation, true).EDGES, beltEdges)).toBe(true);
    }
    for (const orientation of BELT_WORKSHOP[2].examples!.filter((example) => !example.id.includes("-worked-"))) {
      const starting = position(orientation, false);
      const ending = position(orientation, true);
      expect(outerLayersSorted(starting)).toBe(true);
      expect(solved(starting.EDGES, beltEdges)).toBe(true);
      expect(allOriented(starting.CORNERS) && allOriented(starting.EDGES)).toBe(false);
      expect(allOriented(ending.CORNERS) && allOriented(ending.EDGES)).toBe(true);
    }
    const parity = BELT_WORKSHOP[3].examples!.find((example) => example.id === "belt-cross-cap-ep")!;
    for (const slice of [[0, 4], [4, 8]]) {
      const before = position(parity, false);
      const after = position(parity, true);
      const capParityDiffers = (p: Pattern) => inversionParity(p.CORNERS.pieces.slice(...slice)) !== inversionParity(p.EDGES.pieces.slice(...slice));
      expect(capParityDiffers(before)).toBe(true);
      expect(capParityDiffers(after)).toBe(false);
      expect(solved(after.EDGES, beltEdges)).toBe(true);
    }
  });

  it("replays the complete Petrus and Belt worked solves from continuous checkpoints", () => {
    for (const stages of [PETRUS_WORKSHOP, BELT_WORKSHOP]) {
      const all = stages.flatMap((entry) => entry.examples!.filter((example) => example.id.includes("-worked-")));
      expect(all).toHaveLength(7);
      for (let i = 1; i < all.length; i++) expect(position(all[i - 1], true)).toEqual(position(all[i], false));
      expect(position(all.at(-1)!, true)).toEqual(cube.patternData);

      if (stages === PETRUS_WORKSHOP) {
        expect(block(position(all[0], true), left222Edges, [5])).toBe(true);
        expect(block(position(all[1], true), left223Edges, left223Corners)).toBe(true);
        expect(allOriented(position(all[2], true).EDGES)).toBe(true);
        expect(block(position(all[3], true), [4, 5, 6, 7, 8, 9, 10, 11], [4, 5, 6, 7])).toBe(true);
        expect(solved(position(all[4], true).CORNERS, [0, 1, 2, 3], false)).toBe(true);
        expect(solved(position(all[5], true).CORNERS, [0, 1, 2, 3])).toBe(true);
      } else {
        expect(solved(position(all[0], true).EDGES, beltEdges)).toBe(true);
        expect(outerLayersSorted(position(all[2], true))).toBe(true);
        expect(allOriented(position(all[3], true).EDGES)).toBe(true);
        expect(allOriented(position(all[4], true).CORNERS)).toBe(true);
        expect(solved(position(all[5], true).EDGES, beltEdges)).toBe(true);
      }
    }
  });

  it("teaches the reversed Lau base, D2 conversion, and normal cross repair in order", () => {
    const [base] = LAU_WORKSHOP[0].examples!;
    const [stageEdges, stageCorners, inverted] = LAU_WORKSHOP[1].examples!;
    const [normal, lastOpen] = LAU_WORKSHOP[2].examples!;
    const [vhls, coll, epll] = LAU_WORKSHOP[3].examples!;
    const all = LAU_WORKSHOP.flatMap((stage) => stage.examples!);
    for (let i = 1; i < all.length; i++) {
      expect(position(all[i - 1], true)).toEqual(position(all[i], false));
    }
    const reversed = [6, 7, 4, 5];
    const reversedCrossCount = (p: Pattern) => reversed.filter((piece, i) => p.EDGES.pieces[i + 4] === piece && p.EDGES.orientation[i + 4] === 0).length;
    expect(reversedCrossCount(position(base, false))).toBeLessThan(3);
    expect(reversedCrossCount(position(base, true))).toBe(3);
    expect(solved(position(stageEdges, true).EDGES, [9, 11])).toBe(true);
    expect(position(stageCorners, true).CORNERS.pieces[4]).toBe(6);
    expect(position(stageCorners, true).CORNERS.pieces[7]).toBe(5);
    expect(reversedCrossCount(position(inverted, false))).toBe(3);
    expect(block(position(inverted, false), left223Edges, left223Corners)).toBe(false);
    expect(block(position(inverted, true), left223Edges, left223Corners)).toBe(true);
    expect(solved(position(inverted, true).EDGES, [4, 5, 6, 7])).toBe(false);
    expect(solved(position(normal, false).EDGES, [4, 5, 6, 7])).toBe(false);
    expect(solved(position(normal, true).EDGES, [4, 5, 6, 7])).toBe(true);
    expect(block(position(normal, true), [4, 5, 6, 7, 8, 9, 10, 11], [4, 5, 6, 7])).toBe(false);
    expect(solved(position(lastOpen, true).EDGES, [4, 5, 6, 7, 9, 10, 11])).toBe(true);
    expect(solved(position(lastOpen, true).EDGES, [8])).toBe(false);
    expect(block(position(vhls, true), [4, 5, 6, 7, 8, 9, 10, 11], [4, 5, 6, 7])).toBe(true);
    expect(allOriented(position(vhls, true).EDGES)).toBe(true);
    expect(solved(position(coll, true).CORNERS, [0, 1, 2, 3])).toBe(true);
    expect(allOriented(position(coll, true).EDGES)).toBe(true);
    expect(position(epll, true)).toEqual(cube.patternData);
  });
});
