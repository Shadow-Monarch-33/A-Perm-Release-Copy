import type { EventId } from "../../core/events";
import { effectiveResult } from "../../core/penalties";
import {
  computeRollingSeries,
  orderSolvesChronological,
  statistics,
  type Statistic,
} from "../../core/statistics";
import type { SolvingSession } from "../../data/sessions";
import { defaultSessionId, type Solve } from "../../data/solves";
import {
  computeBattleStats,
  type BattleStats,
  type CompletedBattleRecord,
} from "../../data/battles";
import type { Session as PracticeSession } from "../../practice/session";
import type { ExecutionAttempt } from "../../execution/records";

export interface MeSparklinePoint {
  index: number;
  ms: number;
  ao5: number | null;
}

export interface MeSessionHighlight {
  id: string;
  name: string;
  pb: Statistic;
  ao5: Statistic;
  solveCount: number;
}

export interface MeTrainingTotals {
  practiceSessions: number;
  practiceAttempts: number;
  practiceAccuracyPercent: number | null;
  executionAttempts: number;
  executionCasesCount: number;
}

export interface MeInsights {
  eventId: EventId;
  totalSolves: number;
  validSolves: number;
  pb: Statistic;
  ao5: Statistic;
  ao12: Statistic;
  mean: Statistic;
  /** Difference: mean(last 10 valid) - mean(previous 10 valid). Null when < 20 valid solves. Negative = faster. */
  trendDeltaMs: number | null;
  sparkline: MeSparklinePoint[];
  bestSession: MeSessionHighlight | null;
  training: MeTrainingTotals;
  battles: BattleStats;
}

export function computeMeInsights({
  eventId,
  solves,
  sessions,
  practiceSessions,
  executionAttempts,
  battles,
}: {
  eventId: EventId;
  solves: readonly Solve[];
  sessions: readonly SolvingSession[];
  practiceSessions: readonly PracticeSession[];
  executionAttempts: readonly ExecutionAttempt[];
  battles: readonly CompletedBattleRecord[];
}): MeInsights {
  const eventSolves = solves.filter((s) => (s.eventId ?? "333") === eventId);
  const ordered = orderSolvesChronological(eventSolves);
  const series = computeRollingSeries(ordered);
  const stats = statistics(eventSolves);

  const validPoints = series.filter(
    (pt): pt is typeof pt & { effectiveMs: number } => pt.effectiveMs !== null,
  );

  let trendDeltaMs: number | null = null;
  if (validPoints.length >= 20) {
    const prev10 = validPoints.slice(-20, -10);
    const last10 = validPoints.slice(-10);
    const avg = (list: typeof prev10) =>
      list.reduce((acc, p) => acc + p.effectiveMs, 0) / list.length;
    trendDeltaMs = avg(last10) - avg(prev10);
  }

  const sparkline: MeSparklinePoint[] = validPoints.slice(-30).map((pt) => ({
    index: pt.index,
    ms: pt.effectiveMs,
    ao5: typeof pt.ao5 === "number" ? pt.ao5 : null,
  }));

  // Group solves by session inside this event to identify best session cleanly
  const eventSessions = sessions.filter((s) => s.eventId === eventId);
  const sessionMap = new Map<string, Solve[]>();
  for (const s of eventSolves) {
    const sid = s.sessionId ?? defaultSessionId(eventId);
    const bucket = sessionMap.get(sid);
    if (bucket) bucket.push(s);
    else sessionMap.set(sid, [s]);
  }

  let bestSession: MeSessionHighlight | null = null;
  const candidateIds = new Set<string>([
    ...eventSessions.map((s) => s.id),
    ...sessionMap.keys(),
  ]);

  for (const sid of candidateIds) {
    const list = sessionMap.get(sid) ?? [];
    if (list.length === 0) continue;
    const sStats = statistics(list);
    const meta = eventSessions.find((s) => s.id === sid);
    const candidate: MeSessionHighlight = {
      id: sid,
      name: meta?.name ?? (sid === defaultSessionId(eventId) ? "Main Session" : "Session"),
      pb: sStats.pb,
      ao5: sStats.ao5,
      solveCount: list.length,
    };
    if (!bestSession) {
      bestSession = candidate;
      continue;
    }
    const candPb = typeof candidate.pb === "number" ? candidate.pb : Infinity;
    const bestPb = typeof bestSession.pb === "number" ? bestSession.pb : Infinity;
    if (
      candPb < bestPb ||
      (candPb === bestPb && candidate.solveCount > bestSession.solveCount)
    ) {
      bestSession = candidate;
    }
  }

  // Training metrics
  let practiceAttempts = 0;
  let practiceCorrect = 0;
  for (const ps of practiceSessions) {
    for (const a of ps.attempts) {
      practiceAttempts += 1;
      const ok = a.mode === "recognition" ? a.correct : a.assessment === "got";
      if (ok) practiceCorrect += 1;
    }
  }

  const executionCasesCount = new Set(executionAttempts.map((a) => a.caseId)).size;

  const numericMean =
    validPoints.length > 0
      ? validPoints.reduce((acc, p) => acc + p.effectiveMs, 0) / validPoints.length
      : null;

  return {
    eventId,
    totalSolves: eventSolves.length,
    validSolves: validPoints.length,
    pb: stats.pb,
    ao5: stats.ao5,
    ao12: stats.ao12,
    mean: numericMean,
    trendDeltaMs,
    sparkline,
    bestSession,
    training: {
      practiceSessions: practiceSessions.length,
      practiceAttempts,
      practiceAccuracyPercent:
        practiceAttempts > 0
          ? Math.round((practiceCorrect / practiceAttempts) * 100)
          : null,
      executionAttempts: executionAttempts.length,
      executionCasesCount,
    },
    battles: computeBattleStats(battles),
  };
}

export function formatSignedDelta(deltaMs: number): {
  improved: boolean;
  label: string;
} {
  const absSec = (Math.abs(deltaMs) / 1000).toFixed(2);
  if (deltaMs < -5) {
    return { improved: true, label: `↓ ${absSec}s faster` };
  }
  if (deltaMs > 5) {
    return { improved: false, label: `↑ ${absSec}s slower` };
  }
  return { improved: true, label: "Steady (~0.00s)" };
}

export function effectiveSolveMs(solve: Solve): number | null {
  return effectiveResult(solve).duration;
}
