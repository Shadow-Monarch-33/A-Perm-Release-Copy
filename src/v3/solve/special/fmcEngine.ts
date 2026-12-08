import { cube3x3x3 } from "cubing/puzzles";
import { randomScrambleForEvent } from "cubing/scramble";
import { Alg } from "cubing/alg";

export const FMC_LIMIT_MS = 60 * 60 * 1000;
export const FMC_MAX_ETM = 80;
export const FMC_TEXT_LIMIT = 4096;
export type FmcGrade = { outcome: "ok"; moves: number } | { outcome: "dnf"; reason: string };

export async function newFmcScramble(): Promise<string> {
  // The event generator handles its own bookends. Do not wrap a 333 scramble or wrap twice.
  return (await randomScrambleForEvent("333fm")).toString();
}

export function fmcClock(ms: number): string {
  const seconds = Math.max(0, Math.ceil(ms / 1000));
  return Math.floor(seconds / 60) + ":" + String(seconds % 60).padStart(2, "0");
}

// WCA E2c4/E2c6, not the broader algorithm notation used by Learn.
// Ignore non-letters/digits/apostrophes, preserving whitespace between moves.
// In particular r = R in FMC; Rw (or 2Rw) is a wide turn.
export function parseFmcSolution(text: string): { tokens: string[]; moves: number } | { reason: string } {
  if (text.length > FMC_TEXT_LIMIT) return { reason: "The solution is too long to read." };
  const letters = text.replace(/[’‘′]/g, "'").replace(/[^a-zA-Z0-9'\s]/g, "");
  const lex = /(?:(?:2?([URFDLB])w)|([URFDLB])|([xyz]))(2'?|'2|')?/iy;
  const tokens: string[] = [];
  let moves = 0;
  for (let i = 0; i < letters.length;) {
    if (/\s/.test(letters[i])) { i++; continue; }
    lex.lastIndex = i;
    const m = lex.exec(letters);
    if (!m) return { reason: "Unrecognized FMC notation near “" + letters.slice(i, i + 10).trim() + "”." };
    i = lex.lastIndex;
    const base = m[1] ? m[1].toUpperCase() + "w" : m[2] ? m[2].toUpperCase() : m[3].toLowerCase();
    const amount = (m[4] || "").includes("2") ? "2" : m[4] || "";
    tokens.push(base + amount);
    if (!m[3]) moves++;
    if (tokens.length > FMC_MAX_ETM) return { reason: "More than 80 turns, counting rotations." };
  }
  return tokens.length ? { tokens, moves } : { reason: "No solution was submitted." };
}

export async function gradeFmc(scramble: string, raw: string): Promise<FmcGrade> {
  const parsed = parseFmcSolution(raw);
  if ("reason" in parsed) return { outcome: "dnf", reason: parsed.reason };
  const sequence = parsed.tokens.join(" ");
  const scrambled = (await cube3x3x3.kpuzzle()).defaultPattern().applyAlg(scramble);
  if (!scrambled.applyAlg(sequence).experimentalIsSolved({ ignorePuzzleOrientation: true, ignoreCenterOrientation: true })) {
    return { outcome: "dnf", reason: "The written sequence does not solve this scramble." };
  }
  const inverse = new Alg(scramble).invert().toString().split(/\s+/);
  // Catch the exact inverse and the explicit E2e++ example. Other derivation
  // is a judgment call and cannot be established from a cube-state test.
  if (sequence === inverse.join(" ") || (inverse.length >= 4 && parsed.tokens.length >= 4 &&
      inverse.slice(0, 4).every((move, i) => move === parsed.tokens[i]))) {
    return { outcome: "dnf", reason: "The solution follows the inverse scramble." };
  }
  return { outcome: "ok", moves: parsed.moves };
}
