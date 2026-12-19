import { KPattern } from "cubing/kpuzzle";
import { puzzles } from "cubing/puzzles";
import { expect, it } from "vitest";
import { buildStagePresetStickers } from "../src/v3/cube/stagePresets";
import { cornerExamples, firstSolveStages as stages } from "../src/v3/learn/firstSolve";
import { playableMoves } from "../src/v3/learn/stageReplay";

const solved = (await puzzles["3x3x3"].kpuzzle()).defaultPattern();
const trigger = "R U R' U'";
const example = (stage: number, id: string) => stages[stage - 1].examples.find(e => e.id === id)!;

function faces(stage: number, id: string, count = 0) {
  const e = example(stage, id);
  const setupAlg = [e.setup, ...playableMoves(e.alg).slice(0, count)].join(" ");
  const stickers = buildStagePresetStickers("solved", { setupAlg });
  return Object.fromEntries([..."UFRBLD"].map(face => [face, stickers.filter(s => s.face === face)
    .sort((a, b) => a.row * 3 + a.col - b.row * 3 - b.col).map(s => s.color).join("")]));
}

function checkpoint(p: KPattern, step: number) {
  const { EDGES: edges, CORNERS: corners } = p.patternData;
  const fixed = (orbit: typeof edges, start: number, end: number) =>
    orbit.pieces.slice(start, end).every((piece, i) => piece === start + i && orbit.orientation[start + i] === 0);
  return [
    fixed(edges, 4, 8),
    fixed(corners, 4, 8),
    fixed(edges, 8, 12),
    edges.orientation.slice(0, 4).every(v => !v),
    fixed(edges, 0, 4),
    corners.orientation.every(v => v === 0),
    p.isIdentical(solved),
  ].slice(0, step).every(Boolean);
}

it.each(["lift", "side", "daisy"])("carries %s through seven replays without resetting", first => {
  const scramble = first === "lift"
    ? "U2 L2 B2 D2 U2 B L2 D2 B D2 B2 R2 D' L B U2 L2 D' L2 F2"
    : example(1, first).setup;
  let p = solved.applyAlg(scramble);
  const path = [first, "right", "right", "angle", "adjacent", "right", "reverse"];
  for (const [i, id] of path.entries()) {
    const e = example(i + 1, id);
    if (i === 5) p = p.applyAlg("x2 y'");
    expect(p.isIdentical(solved.applyAlg(e.setup))).toBe(true);
    p = p.applyAlg(playableMoves(e.alg).join(" "));
    expect(checkpoint(i >= 5 ? p.applyAlg("y x2") : p, i + 1)).toBe(true);
  }
  expect(p.isIdentical(solved.applyAlg("x2 y'"))).toBe(true);
});

it("starts every replay at the previous milestone and restores every earlier piece", () => {
  for (const [i, stage] of stages.entries()) {
    for (const e of stage.examples) {
      const start = solved.applyAlg(playableMoves(e.setup).join(" "));
      const moves = playableMoves(e.alg);
      expect(moves.length).toBeGreaterThan(0);
      const held = i >= 5 ? start.applyAlg("y x2") : start;
      expect(checkpoint(held, i)).toBe(true);
      expect(checkpoint(held, i + 1)).toBe(false);
      const undoHold = e.id === "opposite" ? "y" : "";
      const end = start.applyAlg(moves.join(" ")).applyAlg(undoHold);
      expect(checkpoint(i >= 5 ? end.applyAlg("y x2") : end, i + 1)).toBe(true);
      expect(end.isIdentical(solved.applyAlg(stage.goalSetup))).toBe(true);
    }
  }
});

it("shows the daisy, white stickers and both matched middle insertions", () => {
  const top = (step: number, id: string, n = 0) => [1, 3, 5, 7].map(i => faces(step, id, n).U[i]).join("");
  expect(faces(1, "lift").F[5]).toBe("D");
  expect(faces(1, "side").F[1]).toBe("D");
  for (const [id, n] of [["lift", 1], ["side", 3], ["daisy", 1]] as const) {
    expect(top(1, id, n)).toBe("DDDD");
    const f = faces(1, id, n);
    expect([..."FRBL"].map(side => f[side][1]).join("")).toBe("FRBL");
  }
  for (const [id, face, pos, reps] of [
    ["right", "R", 0, 1], ["up", "U", 8, 3], ["front", "F", 2, 5], ["trapped", "R", 6, 2],
  ] as const) {
    expect(faces(2, id)[face][pos]).toBe("D");
    expect(playableMoves(example(2, id).alg).join(" ")).toBe(Array(reps).fill(trigger).join(" "));
    for (let n = 0; n < reps; n++) expect(faces(2, id, n * 4).D[2]).not.toBe("D");
    expect(faces(2, id, reps * 4).D[2]).toBe("D");
  }
  const trapped = faces(3, "trapped");
  expect(trapped.F[5] + trapped.R[3]).toBe("RF");
  for (const [id, moves, pair] of [["right", 0, "FR"], ["left", 0, "FL"], ["trapped", 9, "FR"]] as const) {
    const f = faces(3, id, moves);
    expect(f.F[1] + f.U[7]).toBe(pair);
  }
});

it("distinguishes exact top edge holds and side matches", () => {
  const yellow = (id: string, n = 0) => [1, 3, 5, 7].filter(i => faces(4, id, n).U[i] === "U");
  expect(yellow("dot")).toEqual([]);
  expect(yellow("dot", 6)).toEqual([5, 7]);
  expect(yellow("dot", 7)).toEqual([1, 3]);
  expect(yellow("angle")).toEqual([1, 3]);
  expect(yellow("angle", 6)).toEqual([3, 5]);
  expect(yellow("line")).toEqual([3, 5]);
  const matches = (id: string, n = 0) => {
    const f = faces(5, id, n);
    return [..."FRBL"].filter(side => f[side][1] === f[side][4]).join("");
  };
  expect(matches("adjacent")).toBe("RB");
  expect(matches("adjacent", 7)).not.toBe("FRBL");
  expect(matches("opposite")).toBe("FB");
  expect(matches("opposite", 7)).toBe("FR");
  expect(matches("opposite", 8)).toBe("RB");
});

const turns = ["", "D", "D2", "D'"];
const groups = ["R U R'", "R U' R'"];

// Follow the displaced piece, using the bottom edges to locate its slot.
function finishCorners(start: KPattern, home: KPattern, first = 0) {
  const goals = turns.map(turn => home.applyAlg(turn).patternData);
  const yellow = home.patternData.CORNERS.pieces.slice(4);
  const moves: string[] = [];
  let p = start;
  for (let n = 0; n <= 6; n++) {
    const { EDGES, CORNERS } = p.patternData;
    const shift = goals.findIndex(g => g.EDGES.pieces.slice(4, 8).every((v, i) => v === EDGES.pieces[i + 4]));
    if (shift < 0) throw new Error("Bottom edge order changed");
    const up = CORNERS.pieces.slice(0, 4).filter(piece => yellow.includes(piece));
    if (up.length > 1) throw new Error("Multiple yellow corners above");
    // D brings bottom slots FR, FL, BL, BR to front-right in that order.
    const delta = up.length
      ? (goals.findIndex(g => g.CORNERS.pieces[4] === up[0]) - shift + 4) % 4
      : turns.findIndex((_, i) => CORNERS.pieces[4 + i] !== goals[shift].CORNERS.pieces[4 + i]);
    if (delta < 0) {
      const align = turns[(4 - shift) % 4];
      if (align) moves.push(align);
      expect(p.applyAlg(align).isIdentical(home)).toBe(true);
      return moves.join(" ");
    }
    const group = groups[(first + n) % 2];
    if (delta) moves.push(turns[delta]);
    moves.push(group);
    p = p.applyAlg(turns[delta]).applyAlg(group);
  }
  throw new Error("Corner finish did not terminate");
}

it("replays every match and restart in order from the intended corner positions", () => {
  const home = solved.applyAlg("x2 y'");
  const yellow = home.patternData.CORNERS.pieces.slice(4);
  for (const [id, order] of [["reverse", [1, 3, 2, 0]], ["one", [3, 0, 2, 1]], ["none", [2, 3, 0, 1]]] as const) {
    const e = example(7, id);
    const start = solved.applyAlg(e.setup);
    expect(start.patternData.CORNERS.pieces.slice(4)).toEqual(order.map(i => yellow[i]));
    expect(playableMoves(e.alg)).toEqual(playableMoves(finishCorners(start, home)));
  }
  expect(finishCorners(home, home)).toBe("");
  expect(faces(7, "none", 11).D).toBe("UUUUUUUUU");
  expect(playableMoves(example(7, "none").alg).slice(11, 15)).toEqual(["D", "R", "U'", "R'"]);
});

it("matches the example colors to bottom edges while the centers stay fixed", () => {
  for (const [id, colors] of [["reverse", "FL"], ["one", "BR"]]) {
    const start = faces(7, id);
    const shifted = faces(7, id, 4);
    const inserted = faces(7, id, 7);
    expect(start.F[8] + start.R[6]).toBe(colors);
    expect(shifted.F[7] + shifted.R[7]).toBe(colors);
    expect(shifted.F[4] + shifted.R[4]).toBe("LB");
    expect(inserted.F[8] + inserted.R[6]).toBe(colors);
    expect(inserted.D[2]).toBe("U");
  }
});

it("shows yellow at bottom front-right and finishes each group before adjusting D", () => {
  for (const [id, first, turn, last] of [["right", 2, "D", "D'"], ["front", 4, "D2", "D2"]] as const) {
    const f = faces(6, id);
    expect(f.D[4]).toBe("U");
    expect(first === 2 ? f.R[6] : f.F[8]).toBe("U");
    expect(faces(6, id, first * 4).D[2]).toBe("U");
    const next = faces(6, id, first * 4 + 1);
    expect(first === 2 ? next.F[8] : next.R[6]).toBe("U");
    expect(playableMoves(example(6, id).alg).join(" ")).toBe([
      ...Array(first).fill(trigger), turn, ...Array(6 - first).fill(trigger), last,
    ].join(" "));
  }
});

// Generate reachable orders by real moves so parity and lower layers stay legal.
function orders(orbit: "EDGES" | "CORNERS", generators: string[]) {
  const seen = new Map<string, KPattern>();
  const queue = [solved];
  for (const p of queue) {
    const key = p.patternData[orbit].pieces.slice(0, 4).join("");
    if (seen.has(key)) continue;
    seen.set(key, p);
    for (const alg of generators) queue.push(p.applyAlg(alg));
  }
  return [...seen.values()];
}

it("covers all 24 cross orders", () => {
  const adjacent = example(5, "adjacent").alg;
  const opposite = example(5, "opposite").alg;
  const edges = orders("EDGES", ["U", adjacent]);
  expect(edges).toHaveLength(24);
  const holds = ["", "y", "y2", "y'"];
  const undo = ["", "y'", "y2", "y"];
  for (const start of edges) {
    const positions = ["", "U", "U2", "U'"].map(u => start.applyAlg(u));
    if (positions.some(p => checkpoint(p, 5))) continue;
    const pairs = positions.filter(p => p.patternData.EDGES.pieces.slice(0, 4).filter((v, i) => i === v).length === 2);
    expect(pairs.length).toBeGreaterThan(0);
    for (const p of pairs) {
      // Normalize the whole-cube hold for the cubie index checks.
      const e = p.patternData.EDGES.pieces;
      const same = (i: number) => e[i] === i;
      const across = same(0) === same(2);
      const hold = holds.findIndex((_, i) => across
        ? same(i) && same((i + 2) % 4)
        : same((i + 1) % 4) && same((i + 2) % 4));
      const result = p.applyAlg([holds[hold], across ? opposite + " y" : adjacent, undo[hold]].join(" "));
      expect(checkpoint(result, 5)).toBe(true);
    }
  }
});

it("finishes all 27 twists × 12 legal orders from every D offset with either first group", () => {
  const topCycle = `x2 ${example(7, "one").alg} x2`;
  const starts = orders("CORNERS", [topCycle, `y ${topCycle} y'`]);
  expect(starts).toHaveLength(12);
  const down = solved.applyAlg("x2");
  for (const start of starts) {
    const oriented = start.applyAlg("x2");
    for (let code = 0; code < 27; code++) {
      const data = structuredClone(oriented.patternData);
      const twists = [code % 3, Math.floor(code / 3) % 3, Math.floor(code / 9)];
      twists.push((9 - twists.reduce((a, b) => a + b)) % 3);
      data.CORNERS.orientation.splice(4, 4, ...twists);
      let p = new KPattern(down.kpuzzle, data);
      let offset = 0;
      for (const [i, twist] of twists.entries()) {
        if (!twist) continue;
        p = p.applyAlg(turns[i - offset]);
        offset = i;
        expect(p.patternData.CORNERS.orientation[4]).toBe(twist);
        const id = twist === 2 ? "right" : "front";
        const groups = playableMoves(example(6, id).alg).slice(0, twist === 2 ? 8 : 16);
        p = p.applyAlg(groups.join(" "));
        expect(p.patternData.CORNERS.orientation[4]).toBe(0);
      }
      p = p.applyAlg(turns[(4 - offset) % 4]);
      expect(p.isIdentical(oriented)).toBe(true);
      for (const turn of turns) {
        const shifted = p.applyAlg(turn);
        for (const first of [0, 1]) {
          const moves = finishCorners(shifted, down, first);
          if (oriented.isIdentical(down)) expect(moves).toBe(turns[(4 - turns.indexOf(turn)) % 4]);
        }
      }
    }
  }
});

it("plays only the current corner action from its verified checkpoint", () => {
  const verified = [
    "R U R' D R U' R' D2 R U R' D R U' R'",
    "R U R' D' R U' R' D2 R U R' D' R U' R'",
    "R U R' D2 R U' R' D2 R U R' D R U' R' D2 R U R' D2 R U' R' D'",
  ];
  const goal = solved.applyAlg("x2 y'");
  const colors: Record<string, string> = { F: "green", L: "orange", B: "blue", R: "red" };
  for (const [i, item] of cornerExamples.entries()) {
    expect(item.phases.flatMap(p => playableMoves(p.move))).toEqual(playableMoves(verified[i]));
    let state = solved.applyAlg(item.setup);
    let count = 0;
    for (const phase of item.phases) {
      expect(state.isIdentical(solved.applyAlg(phase.setup))).toBe(true);
      expect([...groups, ...turns.slice(1)]).toContain(phase.move);
      const f = faces(7, item.id, count);
      if (phase.action === "Insert") {
        expect(phase.cue).toContain(colors[f.F[7]]);
        expect(phase.cue).toContain(colors[f.R[7]]);
      }
      if (phase.action === "Match" && count + 1 < playableMoves(item.alg).length) {
        const left = f.L[2] === "U";
        expect(left || f.R[0] === "U").toBe(true);
        expect(phase.cue).toContain(left ? "front-left" : "front-right");
        const match = faces(7, item.id, count + 1);
        expect(phase.cue).toContain(colors[match.F[7]]);
        expect(phase.cue).toContain(colors[match.R[7]]);
      }
      state = state.applyAlg(phase.move);
      count += playableMoves(phase.move).length;
    }
    expect(state.isIdentical(goal)).toBe(true);
  }
});
