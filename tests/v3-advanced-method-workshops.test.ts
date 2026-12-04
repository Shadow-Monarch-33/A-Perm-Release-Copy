import { describe, expect, it } from "vitest";
import { cube3x3x3 } from "cubing/puzzles";
import { MEHTA_WORKSHOP, WATERMAN_WORKSHOP, ZB_WORKSHOP } from "../src/v3/learn/advancedMethodWorkshops";
import type { MethodStageEntry } from "../src/v3/learn/methodWorkshops";

const cube = (await cube3x3x3.kpuzzle()).defaultPattern();
type State = typeof cube.patternData;
type Orbit = State["EDGES"];
const top = [0, 1, 2, 3];
const down = [4, 5, 6, 7];
const equator = [8, 9, 10, 11];

function solved(orbit: Orbit, slots: readonly number[], orientation = true) {
  return slots.every((slot) => orbit.pieces[slot] === slot && (!orientation || orbit.orientation[slot] === 0));
}
function oriented(orbit: Orbit, slots: readonly number[]) {
  return slots.filter((slot) => orbit.orientation[slot] === 0).length;
}

function checkpoints(workshop: readonly MethodStageEntry[]) {
  const examples = workshop.map((stage) => stage.examples!.find((example) => example.id === stage.defaultExampleId)!);
  const starts = examples.map(({ setup }) => cube.applyAlg(setup!).patternData);
  const ends = examples.map(({ setup, alg }) => cube.applyAlg(setup!).applyAlg(alg!).patternData);
  expect(starts.slice(1)).toEqual(ends.slice(0, -1));
  expect(ends.at(-1)).toEqual(cube.patternData);
  ends.forEach((state, index) => expect(state).not.toEqual(starts[index]));
  return { starts, ends };
}

describe("advanced worked solve checkpoints", () => {
  it("ZB leaves an actual open slot, orients the edges during insertion, and solves the whole last layer", () => {
    const { ends } = checkpoints(ZB_WORKSHOP);
    const [lastSlot, eo] = ends;
    expect(solved(lastSlot.EDGES, down)).toBe(true);
    expect(solved(lastSlot.EDGES, [9, 10, 11])).toBe(true);
    expect(solved(lastSlot.CORNERS, [5, 6, 7])).toBe(true);
    expect(solved(lastSlot.EDGES, [8])).toBe(false);
    expect(solved(lastSlot.CORNERS, [4])).toBe(false);
    expect(oriented(lastSlot.EDGES, top)).toBe(2);
    expect(solved(eo.EDGES, [...down, ...equator])).toBe(true);
    expect(solved(eo.CORNERS, down)).toBe(true);
    expect(oriented(eo.EDGES, top)).toBe(4);
    expect(oriented(eo.CORNERS, top)).toBeLessThan(4);
    expect(solved(eo.EDGES, top, false)).toBe(false);
  });
  it("Mehta builds the flat DL block, aligns 3QB, then solves EOLE → 6CO → 6CP → L5EP", () => {
    const { starts, ends } = checkpoints(MEHTA_WORKSHOP);
    const [fb, belt, eole, co, cp] = ends;
    const blockEdges = [4, 6, 7], blockCorners = [5, 6];
    expect(solved(starts[0].EDGES, blockEdges) && solved(starts[0].CORNERS, blockCorners)).toBe(false);
    for (const p of ends) {
      expect(solved(p.EDGES, blockEdges)).toBe(true);
      expect(solved(p.CORNERS, blockCorners)).toBe(true);
      expect(p.CENTERS.pieces).toEqual(cube.patternData.CENTERS.pieces);
    }
    expect(equator.filter((i) => solved(fb.EDGES, [i]))).toEqual([9, 11]);
    expect(equator.filter((i) => solved(belt.EDGES, [i]))).toEqual([9, 10, 11]);
    expect(oriented(belt.EDGES, [...top, ...down, ...equator])).toBe(10);
    expect(solved(eole.EDGES, equator)).toBe(true);
    expect(oriented(eole.EDGES, [...top, ...down, ...equator])).toBe(12);
    expect(oriented(eole.CORNERS, [...top, ...down])).toBe(5);
    expect(oriented(co.CORNERS, [...top, ...down])).toBe(8);
    expect(solved(co.CORNERS, [...top, ...down], false)).toBe(false);
    expect(solved(cp.CORNERS, [...top, ...down])).toBe(true);
    expect([0, 3, 5].map((i) => cp.EDGES.pieces[i])).toEqual([5, 0, 3]);
  });

  it("Waterman preserves L, solves the opposite corners, and gives the middle slice real work", () => {
    const { starts, ends } = checkpoints(WATERMAN_WORKSHOP);
    const [layer, corners, rightEdges, orientMiddle] = ends;
    const left = [3, 7, 9, 11], leftCorners = [2, 3, 5, 6];
    const right = [1, 5, 8, 10], middle = [0, 2, 4, 6];
    expect(solved(starts[0].EDGES, left) && solved(starts[0].CORNERS, leftCorners)).toBe(false);
    for (const p of ends) {
      expect(solved(p.EDGES, left)).toBe(true);
      expect(solved(p.CORNERS, leftCorners)).toBe(true);
      expect(p.CENTERS.pieces).toEqual(cube.patternData.CENTERS.pieces);
    }
    expect(solved(layer.CORNERS, [...top, ...down])).toBe(false);
    expect(solved(corners.CORNERS, [...top, ...down])).toBe(true);
    expect(right.filter((i) => solved(corners.EDGES, [i]))).toEqual([]);
    expect(right.filter((i) => solved(rightEdges.EDGES, [i]))).toEqual([5, 10]);
    expect(oriented(rightEdges.EDGES, middle)).toBe(3);
    expect(solved(orientMiddle.EDGES, right)).toBe(true);
    expect(oriented(orientMiddle.EDGES, middle)).toBe(4);
    expect(middle.filter((i) => solved(orientMiddle.EDGES, [i]))).toEqual([]);
  });

});
