import { PUZZLES, getPuzzle, type EventId } from "../../core/events";
import { effectiveResult } from "../../core/penalties";
import {
  computeRollingSeries,
  orderSolvesChronological,
  statistics,
  type Statistic,
} from "../../core/statistics";
import type { Solve } from "../../data/solves";

export type ProfilePeriod = "all" | "30d" | "7d";

export interface EventPersonalRecordRow {
  eventId: EventId;
  eventName: string;
  bestSingle: Statistic;
  bestAo5: Statistic;
  bestAo12: Statistic;
  mean: Statistic;
  totalSolves: number;
  validSolves: number;
  dnfCount: number;
}

export interface ActivityDayCell {
  dateKey: string; // YYYY-MM-DD in local timezone
  count: number;
  level: 0 | 1 | 2 | 3 | 4;
}

export interface ProfileMilestone {
  solveId: string;
  eventId: EventId;
  eventName: string;
  ms: number;
  completedAt: number;
  improvementMs: number | null;
}

export interface ProfileDashboardSummary {
  totalSolvesAllEvents: number;
  validSolvesAllEvents: number;
  activeEventsCount: number;
  solvesThisWeek: number;
  activeDaysLast84: number;
  currentStreakDays: number;
  activityGrid: ActivityDayCell[];
  eventRows: EventPersonalRecordRow[];
  recentMilestones: ProfileMilestone[];
}

export function toLocalDateKey(timestampMs: number): string {
  const d = new Date(timestampMs);
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${y}-${m}-${day}`;
}

function dateDaysBefore(base: Date, days: number): Date {
  const date = new Date(base);
  date.setDate(date.getDate() - days);
  return date;
}

export function filterSolvesByPeriod(
  solves: readonly Solve[],
  period: ProfilePeriod,
  nowMs: number = Date.now(),
): Solve[] {
  if (period === "all") return [...solves];
  const days = period === "7d" ? 7 : 30;
  const cutoff = nowMs - days * 24 * 60 * 60 * 1000;
  return solves.filter((s) => s.completedAt >= cutoff);
}

function bestRollingAverage(
  values: readonly (number | "DNF" | null)[],
): Statistic {
  let best: number | null = null;
  let hasDnf = false;
  for (const val of values) {
    if (val === "DNF") {
      hasDnf = true;
    } else if (typeof val === "number" && Number.isFinite(val)) {
      if (best === null || val < best) best = val;
    }
  }
  if (best !== null) return best;
  return hasDnf ? "DNF" : null;
}

function bestRollingSeriesStat(
  series: ReturnType<typeof computeRollingSeries>,
  field: "ao5" | "ao12",
): Statistic {
  let best: number | null = null;
  let hasDnf = false;
  for (const pt of series) {
    const val = pt[field];
    if (val === "DNF") {
      hasDnf = true;
    } else if (typeof val === "number" && Number.isFinite(val)) {
      if (best === null || val < best) best = val;
    }
  }
  if (best !== null) return best;
  return hasDnf ? "DNF" : null;
}

export function computeEventRecordRow(
  eventId: EventId,
  eventSolves: readonly Solve[],
): EventPersonalRecordRow {
  const ordered = orderSolvesChronological(eventSolves);
  const series = computeRollingSeries(ordered);
  const stats = statistics(eventSolves);

  let validSolves = 0;
  let validSum = 0;
  let dnfCount = 0;
  for (const s of eventSolves) {
    const res = effectiveResult(s);
    if (res.duration === null) {
      dnfCount += 1;
    } else {
      validSolves += 1;
      validSum += res.duration;
    }
  }

  // Fallback for single-best using valid rolling points
  const bestSingle =
    stats.pb ??
    bestRollingAverage(series.map((p) => p.effectiveMs));
  const mean: Statistic = validSolves > 0 ? Math.round(validSum / validSolves) : null;

  return {
    eventId,
    eventName: getPuzzle(eventId).name,
    bestSingle,
    bestAo5: bestRollingSeriesStat(series, "ao5"),
    bestAo12: bestRollingSeriesStat(series, "ao12"),
    mean,
    totalSolves: eventSolves.length,
    validSolves,
    dnfCount,
  };
}

export function computeProfileDashboard(
  allSolves: readonly Solve[],
  period: ProfilePeriod = "all",
  nowMs: number = Date.now(),
): ProfileDashboardSummary {
  const periodSolves = filterSolvesByPeriod(allSolves, period, nowMs);

  // Group solves strictly by eventId (historical solves default to "333")
  const byEvent = new Map<EventId, Solve[]>();
  let validSolvesAllEvents = 0;
  for (const s of periodSolves) {
    const ev = (s.eventId ?? "333") as EventId;
    const list = byEvent.get(ev);
    if (list) list.push(s);
    else byEvent.set(ev, [s]);

    const res = effectiveResult(s);
    if (res.duration !== null) {
      validSolvesAllEvents += 1;
    }
  }

  const eventRows: EventPersonalRecordRow[] = [];
  for (const puzzle of PUZZLES) {
    const list = byEvent.get(puzzle.id);
    if (list && list.length > 0) {
      eventRows.push(computeEventRecordRow(puzzle.id, list));
    }
  }

  // Local-timezone activity over the last 84 days (12 weeks) using allSolves
  const countsByDay = new Map<string, number>();
  for (const s of allSolves) {
    if (!Number.isFinite(s.completedAt)) continue;
    const key = toLocalDateKey(s.completedAt);
    countsByDay.set(key, (countsByDay.get(key) ?? 0) + 1);
  }

  const today = new Date(nowMs);
  today.setHours(12, 0, 0, 0);

  const activityGrid: ActivityDayCell[] = [];
  let solvesThisWeek = 0;
  let activeDaysLast84 = 0;

  // Start of current local week (Monday = 0 .. Sunday = 6)
  const dayOfWeek = (today.getDay() + 6) % 7;
  const weekStartKey = toLocalDateKey(dateDaysBefore(today, dayOfWeek).getTime());

  for (let i = 83; i >= 0; i--) {
    const cellDate = dateDaysBefore(today, i);
    const key = toLocalDateKey(cellDate.getTime());
    const count = countsByDay.get(key) ?? 0;
    if (count > 0) activeDaysLast84 += 1;
    if (key >= weekStartKey) {
      solvesThisWeek += count;
    }
    const level: 0 | 1 | 2 | 3 | 4 =
      count === 0
        ? 0
        : count <= 3
          ? 1
          : count <= 10
            ? 2
            : count <= 25
              ? 3
              : 4;
    activityGrid.push({ dateKey: key, count, level });
  }

  // Current streak (counting today if active, or up to yesterday if today is 0)
  let currentStreakDays = 0;
  const todayKey = toLocalDateKey(today.getTime());
  const startOffset = (countsByDay.get(todayKey) ?? 0) > 0 ? 0 : 1;
  for (let i = startOffset; i < 365; i++) {
    const d = dateDaysBefore(today, i);
    const key = toLocalDateKey(d.getTime());
    if ((countsByDay.get(key) ?? 0) > 0) {
      currentStreakDays += 1;
    } else {
      break;
    }
  }

  // Evaluate PBs against the whole history; the selected period only controls
  // which improvements are shown, not which older records must be beaten.
  const visibleSolveIds = new Set(periodSolves.map((solve) => solve.id));
  const runningBests = new Map<EventId, number>();
  const milestones: ProfileMilestone[] = [];
  for (const s of orderSolvesChronological(allSolves)) {
    const res = effectiveResult(s);
    if (res.duration === null) continue;
    const ev = s.eventId ?? "333";
    const prior = runningBests.get(ev);
    if (prior !== undefined && res.duration >= prior) continue;
    runningBests.set(ev, res.duration);
    if (!visibleSolveIds.has(s.id)) continue;
    milestones.push({
      solveId: s.id,
      eventId: ev,
      eventName: getPuzzle(ev).name,
      ms: res.duration,
      completedAt: s.completedAt,
      improvementMs: prior === undefined ? null : prior - res.duration,
    });
  }
  milestones.sort((a, b) => b.completedAt - a.completedAt);

  return {
    totalSolvesAllEvents: periodSolves.length,
    validSolvesAllEvents,
    activeEventsCount: eventRows.length,
    solvesThisWeek,
    activeDaysLast84,
    currentStreakDays,
    activityGrid,
    eventRows,
    recentMilestones: milestones.slice(0, 6),
  };
}
