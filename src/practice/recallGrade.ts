import { Alg } from "cubing/alg";
import type { KPattern } from "cubing/kpuzzle";
import { stageGoal, type StageId } from "../algorithms/twoLook";

export type RecallVerdict = "correct" | "incorrect" | "invalid";

const goals: Record<string, StageId | undefined> = {
  "full-pll": "ep", "full-oll": "co", eo: "eo", co: "co", cp: "cp", ep: "ep",
};

// Score relative to the cube's centers, not the user's final grip. There are
// six ways to choose the top and four ways to choose the front for each top.
function restoreGrip(pattern: KPattern) {
  for (const top of ["", "x", "x2", "x'", "z", "z'"]) {
    const tipped = top ? pattern.applyAlg(top) : pattern;
    for (const front of ["", "y", "y2", "y'"]) {
      const held = front ? tipped.applyAlg(front) : tipped;
      if (held.patternData.CENTERS.pieces.every((piece, index) => piece === index)) return held;
    }
  }
  return null;
}

export function gradeRecall(start: KPattern, collectionId: string, input: string): RecallVerdict {
  const goal = goals[collectionId];
  if (!goal || input.length > 512) return "invalid";
  // Tokenize common compact notation (RUR'U'), while leaving group, commutator
  // and conjugate structure to cubing.js. Reject unrecognized text, don't drop it.
  const source = input.trim().replace(/[’‘′]/g, "'");
  const tokens = source.match(/(?:[URFDLB]w?|[urfdlbMESxyz])(?:2'?|')?|[()[\],:]|\d+'?|'/g);
  if (!tokens || tokens.join("") !== source.replace(/\s/g, "") || !tokens.some(t => /^[URFDLBurfdlbMESxyz]/.test(t))) return "invalid";
  // Bound nesting/repetitions in pasted input before invoking the notation parser.
  let depth = 0;
  for (const token of tokens) {
    if (token === "(" || token === "[") { if (++depth > 8) return "invalid"; }
    if (token === ")" || token === "]") { if (--depth < 0) return "invalid"; }
    if (/^\d/.test(token) && !/^[1-9]\d?'?$/.test(token)) return "invalid";
  }
  if (depth !== 0) return "invalid";
  try {
    const notation = tokens.join(" ").replace(/([)\]]) (\d+'?|')/g, "$1$2");
    const result = restoreGrip(start.applyAlg(new Alg(notation)));
    return result && stageGoal(goal, result) ? "correct" : "incorrect";
  } catch {
    return "invalid";
  }
}
