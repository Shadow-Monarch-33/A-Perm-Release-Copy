import { effectiveResult } from "../../core/penalties";
import type { Solve } from "../../data/solves";

export type SolveOutcome =
  | { kind: "dnf" }
  | { kind: "pb"; deltaMs: number | null }
  | { kind: "fastest-today" }
  | { kind: "normal" };

function localDayKey(timestampMs: number): string {
  const d = new Date(timestampMs);
  return `${d.getFullYear()}-${d.getMonth() + 1}-${d.getDate()}`;
}

/**
 * Classifies a completed solve against prior solves in the same scope (session).
 * Handles +2 penalties and DNF updates live without fabricating trends.
 */
export function classifySolveOutcome(
  solve: Solve,
  scopeSolves: readonly Solve[],
): SolveOutcome {
  const current = effectiveResult(solve);
  if (current.duration === null) {
    return { kind: "dnf" };
  }

  const priors = scopeSolves.filter(
    (s) =>
      s.id !== solve.id &&
      (s.eventId ?? "333") === (solve.eventId ?? "333"),
  );

  let priorBestMs: number | null = null;
  let priorTodayBestMs: number | null = null;
  const targetDay = localDayKey(solve.completedAt);

  for (const s of priors) {
    const res = effectiveResult(s);
    if (res.duration === null) continue;
    if (priorBestMs === null || res.duration < priorBestMs) {
      priorBestMs = res.duration;
    }
    if (localDayKey(s.completedAt) === targetDay) {
      if (priorTodayBestMs === null || res.duration < priorTodayBestMs) {
        priorTodayBestMs = res.duration;
      }
    }
  }

  if (priorBestMs === null) {
    return { kind: "pb", deltaMs: null };
  }

  if (current.duration < priorBestMs) {
    return { kind: "pb", deltaMs: priorBestMs - current.duration };
  }

  if (priorTodayBestMs !== null && current.duration < priorTodayBestMs) {
    return { kind: "fastest-today" };
  }

  return { kind: "normal" };
}
