import { describe, expect, it } from "vitest";
import { cube3x3x3 } from "cubing/puzzles";
import { CFCE_WORKSHOP, HEISE_WORKSHOP, MEHTA_WORKSHOP, WATERMAN_WORKSHOP, YRURU_WORKSHOP, ZB_WORKSHOP } from "../src/v3/learn/advancedMethodWorkshops";
import { COLUMNS_WORKSHOP, CORNERS_WORKSHOP } from "../src/v3/learn/familyMethodWorkshops";
import { Alg } from "cubing/alg";
import { projectCube } from "../src/core/cubePreview";
import { projectSyncCube } from "../src/v3/cube/stagePresets";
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

  // Verify every on-screen frame against the reference cube engine, not only
  // algorithm endpoints. The animation uses a separate sticker projector.
  const colors = (cells: { face: string; row: number; col: number; color: string }[]) =>
    cells.map(({ face, row, col, color }) => `${face}${row}${col}:${color}`).sort();
  for (const { setup, alg } of examples) {
    const turns = new Alg(alg!).expand().toString().split(" ");
    let position = setup!;
    for (const turn of turns) {
      position += ` ${turn}`;
      expect(colors(projectSyncCube(position))).toEqual(colors(projectCube(cube.applyAlg(position))));
    }
  }
  return { starts, ends };
}

describe("advanced worked solve checkpoints", () => {
  it("Gottlieb: four free pairs before cross, orientation before permutation, and a real PLL", () => {
    const { starts, ends: [pairs, corners, f2l] } = checkpoints(COLUMNS_WORKSHOP);
    const assembled = [[9, 5], [11, 6], [10, 7], [8, 4]];
    const step = COLUMNS_WORKSHOP[0].examples![0];
    const moves = step.alg!.split(" ");
    for (let n = 0; n <= 4; n++) {
      const state = cube.applyAlg(step.setup!).applyAlg(moves.slice(0, 3 * n).join(" ")).patternData;
      expect(assembled.filter(([e, c]) => solved(state.EDGES, [e]) && solved(state.CORNERS, [c]))).toEqual(assembled.slice(0, n));
      expect(solved(state.EDGES, down)).toBe(false);
    }
    expect(starts[0]).not.toEqual(pairs);
    expect(oriented(pairs.CORNERS, top)).toBe(1);
    expect(oriented(corners.CORNERS, top)).toBe(4);
    expect(solved(corners.CORNERS, [...top, ...down])).toBe(false);
    expect(solved(corners.EDGES, equator) && solved(corners.CORNERS, down)).toBe(true);
    expect(solved(corners.EDGES, down)).toBe(false);
    expect(oriented(corners.EDGES, top)).toBeLessThan(4);
    expect(solved(f2l.CORNERS, down) && solved(f2l.EDGES, [...down, ...equator])).toBe(true);
    expect(oriented(f2l.EDGES, top) + oriented(f2l.CORNERS, top)).toBe(8);
    expect(top.filter(i => f2l.CORNERS.pieces[i] !== i)).toHaveLength(2);
    expect(top.filter(i => f2l.EDGES.pieces[i] !== i)).toHaveLength(2);
  });

  it("Storer: corners, cap positions, cap flips, equator positions, then two flipped equator edges", () => {
    const { starts, ends } = checkpoints(CORNERS_WORKSHOP);
    const caps = [...top, ...down];
    const [first, corners, capPositions, capFlips, equatorPositions] = ends;
    expect(solved(starts[0].CORNERS, down)).toBe(false);
    expect(solved(first.CORNERS, down)).toBe(true);
    expect(solved(first.CORNERS, top)).toBe(false);
    for (const state of ends.slice(1)) {
      expect(solved(state.CORNERS, caps)).toBe(true);
      expect(state.CENTERS).toEqual(cube.patternData.CENTERS);
    }
    expect(solved(corners.EDGES, caps, false)).toBe(false);
    expect(solved(capPositions.EDGES, caps, false)).toBe(true);
    expect(caps.filter(i => capPositions.EDGES.orientation[i])).toEqual([0]);
    expect(solved(capFlips.EDGES, caps)).toBe(true);
    expect(equator.filter(i => capFlips.EDGES.pieces[i] !== i)).toEqual(equator);
    expect(solved(equatorPositions.EDGES, caps)).toBe(true);
    expect(solved(equatorPositions.EDGES, equator, false)).toBe(true);
    expect(equator.filter(i => equatorPositions.EDGES.orientation[i])).toEqual([8, 10]);
  });

  it("CFCE builds all four pairs, solves corners, then both orients and permutes edges", () => {
    const { starts, ends } = checkpoints(CFCE_WORKSHOP);
    const [cross, f2l, cll] = ends;
    expect(down.filter((slot) => solved(starts[0].EDGES, [slot]))).toEqual([]);
    expect(solved(cross.EDGES, down)).toBe(true);
    const example = CFCE_WORKSHOP[1].examples![0];
    const insertions = new Alg(example.alg!).expand().toString().split(" ");
    const pairs = [[9, 5], [11, 6], [10, 7], [8, 4]];
    for (let i = 0; i <= pairs.length; i++) {
      const p = cube.applyAlg(example.setup!).applyAlg(insertions.slice(0, i * 3).join(" ")).patternData;
      expect(solved(p.EDGES, down)).toBe(true);
      expect(pairs.filter(([e, c]) => solved(p.EDGES, [e]) && solved(p.CORNERS, [c]))).toEqual(pairs.slice(0, i));
    }
    expect(solved(f2l.EDGES, [...down, ...equator])).toBe(true);
    expect(solved(f2l.CORNERS, down)).toBe(true);
    expect(oriented(f2l.CORNERS, top)).toBe(1);
    expect(solved(cll.CORNERS, [...top, ...down])).toBe(true);
    expect(solved(cll.EDGES, [...down, ...equator])).toBe(true);
    expect(oriented(cll.EDGES, top)).toBe(2);
    expect(top.filter((slot) => solved(cll.EDGES, [slot], false))).toHaveLength(1);
  });

  it("Heise builds four distinct squares, aligns the offset square, and leaves a three-corner cycle", () => {
    const { starts, ends } = checkpoints(HEISE_WORKSHOP);
    const [squares, aligned, lastThree] = ends;
    const assembly = HEISE_WORKSHOP[0].examples![0];
    const turns = assembly.alg!.split(" ");
    const afterMoves = (n: number) => cube.applyAlg(assembly.setup!).applyAlg(turns.slice(0, n).join(" ")).patternData;
    const backLeft = (p: State) => solved(p.EDGES, [7, 11]) && solved(p.CORNERS, [6]);
    const inner = (p: State) => solved(p.EDGES, [6]);
    const backRight = (p: State) => solved(p.EDGES, [5, 10]) && solved(p.CORNERS, [7]);
    const offsetFrontLeft = (p: State) => p.EDGES.pieces[4] === 9 && p.EDGES.pieces[8] === 4
      && p.EDGES.orientation[4] === 1 && p.EDGES.orientation[8] === 1
      && p.CORNERS.pieces[4] === 5 && p.CORNERS.orientation[4] === 2;
    const groups = [backLeft, inner, backRight, offsetFrontLeft];
    expect(starts[0]).toEqual(afterMoves(0));
    for (let i = 0; i <= groups.length; i++) {
      const state = afterMoves(i * 3);
      expect(groups.map((check) => check(state))).toEqual(groups.map((_, index) => index < i));
    }
    expect(oriented(squares.EDGES, [...top, ...down, ...equator])).toBe(8);
    expect(oriented(aligned.EDGES, [...top, ...down, ...equator])).toBe(12);
    expect(solved(aligned.EDGES, [4, 5, 6, 7, 9, 10, 11])).toBe(true);
    expect(solved(aligned.CORNERS, [5, 6, 7])).toBe(true);
    expect([...top, 8].filter((slot) => solved(aligned.EDGES, [slot]))).toEqual([]);
    expect(solved(lastThree.EDGES, [...top, ...down, ...equator])).toBe(true);
    expect([...top, ...down].filter((slot) => !solved(lastThree.CORNERS, [slot]))).toEqual([0, 1, 4]);
    expect([0, 1, 4].map((slot) => lastThree.CORNERS.pieces[slot])).toEqual([1, 4, 0]);
    const a = new Alg("R' D' R"), b = new Alg("U");
    expect(HEISE_WORKSHOP[3].examples![0].alg).toBe(`${a} ${b} ${a.invert()} ${b.invert()}`);
  });

  it("YruRU reduces the puzzle from wide turns to R and U through meaningful checkpoints", () => {
    const { starts, ends } = checkpoints(YRURU_WORKSHOP);
    const [line, peo, eobf, f2l] = ends;
    const allEdges = [...top, ...down, ...equator];
    expect(solved(starts[0].EDGES, [7]) && solved(starts[0].CORNERS, [5, 6])).toBe(false);
    expect(solved(line.EDGES, [7])).toBe(true);
    expect(solved(line.CORNERS, [5, 6])).toBe(true);
    expect(solved(line.CORNERS, [...top, ...down], false)).toBe(false);
    expect([9, 11].filter((i) => solved(line.EDGES, [i]))).toEqual([]);
    expect(oriented(line.EDGES, allEdges)).toBe(8);
    for (const p of ends.slice(1)) {
      expect(solved(p.EDGES, [7, 9, 11])).toBe(true);
      expect(solved(p.CORNERS, [5, 6])).toBe(true);
    }
    expect(allEdges.filter((i) => peo.EDGES.orientation[i] !== 0)).toEqual([2, 5]);
    expect(solved(peo.EDGES, [6], false)).toBe(false);
    expect(oriented(eobf.EDGES, allEdges)).toBe(12);
    expect(solved(eobf.EDGES, [4, 6])).toBe(true);
    expect(solved(eobf.EDGES, [...down, ...equator])).toBe(false);
    expect(solved(f2l.EDGES, [...down, ...equator])).toBe(true);
    expect(solved(f2l.CORNERS, down)).toBe(true);
    expect(oriented(f2l.EDGES, allEdges)).toBe(12);
    expect(oriented(f2l.CORNERS, top)).toBe(1);
    expect(top.filter((i) => solved(f2l.EDGES, [i], false))).toHaveLength(1);

    const movesRU = ["R", "U"].map((move) => cube.applyAlg(move).patternData.CORNERS.pieces);
    const queue = [cube.patternData.CORNERS.pieces];
    const cornerGroup = new Set(queue.map((pieces) => pieces.join()));
    for (let i = 0; i < queue.length; i++) {
      for (const move of movesRU) {
        const next = move.map((slot) => queue[i][slot]);
        if (!cornerGroup.has(next.join())) {
          cornerGroup.add(next.join());
          queue.push(next);
        }
      }
    }
    expect(cornerGroup.size).toBe(120);
    expect(cornerGroup.has(starts[0].CORNERS.pieces.join())).toBe(false);
    for (const p of ends) expect(cornerGroup.has(p.CORNERS.pieces.join())).toBe(true);

    const moveSets = [null, /^[ruRU](?:2|')?$/, /^[rRU](?:2|')?$/, /^[RU](?:2|')?$/, /^[RU](?:2|')?$/];
    YRURU_WORKSHOP.forEach((stage, index) => {
      const allowed = moveSets[index];
      if (allowed) expect(stage.examples![0].alg!.split(" ").every((token) => allowed.test(token))).toBe(true);
    });
    for (const p of ends) expect(p.CENTERS.pieces).toEqual(cube.patternData.CENTERS.pieces);
  });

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
