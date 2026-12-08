import type { KPattern } from "cubing/kpuzzle";
import { inspectionPenalty, isPenalty, type Penalty } from "../../../core/penalties";

// Public shortcut behavior, independently mapped to cubing.js notation.
export const KEY_GROUPS = [
  { title: "Face turns", pairs: [["I","R"],["K","R'"],["J","U"],["F","U'"],["H","F"],["G","F'"],["D","L"],["E","L'"],["S","D"],["L","D'"],["W","B"],["O","B'"]] },
  { title: "Rotations", pairs: [["Y","x"],["N","x'"],[";","y"],["A","y'"],["P","z"],["Q","z'"]] },
  { title: "Wide and slice turns", pairs: [["U","Rw"],["M","Rw'"],["V","Lw"],["R","Lw'"],[",","Uw"],["C","Uw'"],["Z","Dw"],["/","Dw'"],["5","M"],["X","M'"],["2","E"],["9","E'"],["0","S"],["1","S'"]] },
] as const;
const code = (key: string) => ({ ";": "Semicolon", ",": "Comma", "/": "Slash" }[key] ?? (/^[0-9]$/.test(key) ? `Digit${key}` : `Key${key}`));
const keyMapping = new Map<string, string>(KEY_GROUPS.flatMap(group => group.pairs.map(([key,move]) => [code(key),move] as const)));
export const getKeyboardMove = (keyCode: string) => keyMapping.get(keyCode) ?? null;
export const isRotation = (move: string) => /^[xyz](?:2|')?$/.test(move);
export const prettyMove = (move: string) => move.replace("'", "′");

export type KeyboardRun = {
  phase: "ready" | "inspection" | "running" | "finished";
  pattern: KPattern;
  scramble: string;
  timeline: readonly string[];
  turnCount: number;
  inspectionAt: number | null;
  startedAt: number | null;
  duration: number | null;
  penalty: Penalty;
};
export function armKeyboardCube(solved: KPattern, scramble: string, now: number, inspection: boolean): KeyboardRun {
  return {
    phase: inspection ? "inspection" : "ready", pattern: solved.applyAlg(scramble), scramble, timeline: [], turnCount: 0,
    inspectionAt: inspection ? now : null, startedAt: null, duration: null, penalty: "none",
  };
}
export function moveKeyboardCube(run: KeyboardRun, move: string, now: number): KeyboardRun {
  if (run.phase === "finished") return run;
  const rotation = isRotation(move);
  const starts = run.startedAt === null && !rotation;
  const startedAt = starts ? now : run.startedAt;
  const penalty = starts && run.inspectionAt !== null ? inspectionPenalty(now - run.inspectionAt) : run.penalty;
  const pattern = run.pattern.applyMove(move);
  const solved = !rotation && pattern.experimentalIsSolved({ ignorePuzzleOrientation: true, ignoreCenterOrientation: true });
  return {
    ...run, pattern, timeline: [...run.timeline, move], turnCount: run.turnCount + Number(!rotation),
    phase: startedAt === null ? run.phase : solved ? "finished" : "running",
    startedAt, penalty, duration: startedAt !== null && solved ? Math.max(0, now - startedAt) : null,
  };
}
export type KeyboardResult = { id: string; duration: number; penalty: Penalty; turnCount: number; recordedAt: number };
const LIMIT = 100;
export const resultKey = (scope: string) => `aperm-keyboard-cube-v1:${scope}`;
export function readKeyboardResults(storage: Pick<Storage,"getItem">, scope: string): KeyboardResult[] {
  const value: unknown = JSON.parse(storage.getItem(resultKey(scope)) ?? "[]");
  if (!Array.isArray(value)) throw new Error("Invalid keyboard practice history");
  return value.filter((row): row is KeyboardResult => row && typeof row.id === "string" &&
    Number.isFinite(row.duration) && row.duration >= 0 && isPenalty(row.penalty) &&
    Number.isSafeInteger(row.turnCount) && row.turnCount > 0 && Number.isFinite(row.recordedAt) && row.recordedAt >= 0 && row.recordedAt <= 8640000000000000).slice(0,LIMIT);
}
export function addKeyboardResult(storage: Pick<Storage,"getItem"|"setItem">, scope: string, row: KeyboardResult) {
  const rows = readKeyboardResults(storage, scope).filter(x=>x.id!==row.id);
  const next = [row,...rows].slice(0,LIMIT);
  storage.setItem(resultKey(scope), JSON.stringify(next));
  return next;
}

export type ScramblePlayback = { id: number; scramble: string; animation: string; inspection: boolean };

/** Insert visual regrips without changing the resulting scramble or centers. */
export function animateScramble(solved: KPattern, scramble: string): string {
  const tokens = scramble.trim().split(/\s+/);
  const model = solved.kpuzzle;
  const repl = new Map<string,string>();
  const cues = [["y","y'"], ["x'","x"], ["y'","y"]] as const;
  const output = [...tokens.slice(0,4)];
  const last = Math.max(4, tokens.length - 3);
  for (let i = 4; i < last; i += 4) {
    const [rotate, reverse] = cues[((i - 4) / 4) % cues.length];
    const moves = tokens.slice(i, Math.min(i + 4,last));
    const translated = moves.map(move => {
      const key = `${rotate}:${move}`;
      if (repl.has(key)) return repl.get(key);
      const original = model.algToTransformation(move);
      const replacement = [..."UDRLFB"].map(face => face + move.slice(1)).find(candidate =>
        model.algToTransformation(`${rotate} ${candidate} ${reverse}`).isIdentical(original),
      );
      if (replacement) repl.set(key, replacement);
      return replacement;
    });
    if (translated.every(Boolean)) output.push(rotate,...translated as string[],reverse);
    else output.push(...moves);
  }
  output.push(...tokens.slice(last));
  return output.join(" ");
}
