import type { Solve } from "../data/solves";
import { effectiveResult } from "./penalties";
import { formatTime } from "./timer";

export type Statistic = number | "DNF" | null;
export type AverageWindow = 5 | 12 | 50 | 100;
export type DateRangeFilter = "7d" | "30d" | "all";

/**
 * Central trimming convention for rolling averages:
 * - Ao5 & Ao12: WCA-style 1 best + 1 worst trimmed (2+ DNFs => DNF).
 * - Ao50 & Ao100: Practice 5% each-end trim (3 for Ao50, 5 for Ao100).
 *   Ao50/Ao100 are speedcubing practice metrics, not official WCA competition averages.
 */
export const AVERAGE_TRIM_COUNT: Record<AverageWindow, number> = {
  5: 1,
  12: 1,
  50: 3,
  100: 5,
};

export function computeMeanOf3(
  effectiveValues: readonly (number | null)[],
): Statistic {
  if (effectiveValues.length < 3) return null;
  let sum = 0;
  for (let i = 0; i < 3; i++) {
    const v = effectiveValues[i];
    if (v === null || !Number.isFinite(v)) {
      return "DNF";
    }
    sum += v;
  }
  return sum / 3;
}

export function computeWindowAverage(
  effectiveValues: readonly (number | null)[],
  count: AverageWindow,
): Statistic {
  if (effectiveValues.length < count) return null;
  const trim = AVERAGE_TRIM_COUNT[count];
  let dnfCount = 0;
  const numeric: number[] = [];
  for (let i = 0; i < count; i++) {
    const v = effectiveValues[i];
    if (v === null || !Number.isFinite(v)) {
      dnfCount++;
      if (dnfCount > trim) return "DNF";
      numeric.push(Infinity);
    } else {
      numeric.push(v);
    }
  }
  numeric.sort((a, b) => a - b);
  let sum = 0;
  const end = count - trim;
  for (let i = trim; i < end; i++) {
    sum += numeric[i];
  }
  return sum / (count - trim * 2);
}

// Input is chronological newest first. Average unrounded raw effective milliseconds;
// truncate only at display, consistently with the timer's centiseconds.
export function average(
  solves: readonly Solve[],
  count: AverageWindow,
): Statistic {
  if (solves.length < count) return null;
  const windowValues = solves
    .slice(0, count)
    .map((s) => effectiveResult(s).duration);
  return computeWindowAverage(windowValues, count);
}

export function statistics(solves: readonly Solve[]) {
  const valid = solves
    .map((s) => effectiveResult(s).duration)
    .filter((n): n is number => n !== null);
  return {
    pb: valid.length
      ? valid.reduce((best, time) => Math.min(best, time), Infinity)
      : null,
    ao5: average(solves, 5),
    ao12: average(solves, 12),
  };
}

export function formatStatistic(value: Statistic) {
  return value === null ? "—" : value === "DNF" ? "DNF" : formatTime(value);
}

export interface SessionMetrics {
  totalCount: number;
  validCount: number;
  dnfCount: number;
  plus2Count: number;
  dnfPercentage: number;
  latestTime: Statistic;
  pb: number | null;
  worst: number | null;
  mean: number | null;
  median: number | null;
  stdDev: number | null;
  latestMo3: Statistic;
  bestMo3: Statistic;
  latestAo5: Statistic;
  bestAo5: Statistic;
  latestAo12: Statistic;
  bestAo12: Statistic;
  latestAo50: Statistic;
  bestAo50: Statistic;
  latestAo100: Statistic;
  bestAo100: Statistic;
}

export interface RollingPoint {
  index: number;
  solve: Solve;
  effectiveMs: number | null;
  isDnf: boolean;
  isPlus2: boolean;
  mo3: Statistic;
  ao5: Statistic;
  ao12: Statistic;
  ao50: Statistic;
  ao100: Statistic;
}

export interface TimerHistoryRow extends RollingPoint {
  isBestSingle: boolean;
  isBestAo5: boolean;
  isBestAo12: boolean;
}

export function orderSolvesChronological(solves: readonly Solve[]): Solve[] {
  return [...solves].sort((a, b) => a.completedAt - b.completedAt);
}

function bestOfStatistics(
  currentBest: Statistic,
  candidate: Statistic,
): Statistic {
  if (candidate === null) return currentBest;
  if (candidate === "DNF") return currentBest ?? "DNF";
  if (currentBest === null || currentBest === "DNF") return candidate;
  return candidate < currentBest ? candidate : currentBest;
}

export function computeRollingSeries(
  solvesChronological: readonly Solve[],
): RollingPoint[] {
  const n = solvesChronological.length;
  if (n === 0) return [];

  const effective = new Array<number | null>(n);
  const points = new Array<RollingPoint>(n);

  for (let i = 0; i < n; i++) {
    const s = solvesChronological[i];
    const res = effectiveResult(s);
    const ms = res.duration;
    effective[i] = ms;

    const mo3 =
      i + 1 >= 3 ? computeMeanOf3(effective.slice(i - 2, i + 1)) : null;
    const ao5 =
      i + 1 >= 5
        ? computeWindowAverage(effective.slice(i - 4, i + 1), 5)
        : null;
    const ao12 =
      i + 1 >= 12
        ? computeWindowAverage(effective.slice(i - 11, i + 1), 12)
        : null;
    const ao50 =
      i + 1 >= 50
        ? computeWindowAverage(effective.slice(i - 49, i + 1), 50)
        : null;
    const ao100 =
      i + 1 >= 100
        ? computeWindowAverage(effective.slice(i - 99, i + 1), 100)
        : null;

    points[i] = {
      index: i + 1,
      solve: s,
      effectiveMs: ms,
      isDnf: ms === null,
      isPlus2: res.added > 0 && ms !== null,
      mo3,
      ao5,
      ao12,
      ao50,
      ao100,
    };
  }

  return points;
}

export function computeSessionMetrics(solves: readonly Solve[]): SessionMetrics {
  const totalCount = solves.length;
  if (totalCount === 0) {
    return {
      totalCount: 0,
      validCount: 0,
      dnfCount: 0,
      plus2Count: 0,
      dnfPercentage: 0,
      latestTime: null,
      pb: null,
      worst: null,
      mean: null,
      median: null,
      stdDev: null,
      latestMo3: null,
      bestMo3: null,
      latestAo5: null,
      bestAo5: null,
      latestAo12: null,
      bestAo12: null,
      latestAo50: null,
      bestAo50: null,
      latestAo100: null,
      bestAo100: null,
    };
  }

  const chronological = orderSolvesChronological(solves);
  const validValues: number[] = [];
  let dnfCount = 0;
  let plus2Count = 0;

  for (const s of chronological) {
    const res = effectiveResult(s);
    if (res.duration === null) {
      dnfCount++;
    } else {
      validValues.push(res.duration);
      if (res.added > 0) plus2Count++;
    }
  }

  const validCount = validValues.length;
  let pb: number | null = null;
  let worst: number | null = null;
  let mean: number | null = null;
  let median: number | null = null;
  let stdDev: number | null = null;

  if (validCount > 0) {
    const sorted = [...validValues].sort((a, b) => a - b);
    pb = sorted[0];
    worst = sorted[validCount - 1];

    let sum = 0;
    for (let i = 0; i < validCount; i++) sum += sorted[i];
    mean = sum / validCount;

    const mid = Math.floor(validCount / 2);
    median =
      validCount % 2 === 1
        ? sorted[mid]
        : (sorted[mid - 1] + sorted[mid]) / 2;

    if (validCount >= 2) {
      let sqDiffSum = 0;
      for (let i = 0; i < validCount; i++) {
        const diff = sorted[i] - mean;
        sqDiffSum += diff * diff;
      }
      stdDev = Math.sqrt(sqDiffSum / validCount);
    }
  }

  const series = computeRollingSeries(chronological);
  let bestMo3: Statistic = null;
  let bestAo5: Statistic = null;
  let bestAo12: Statistic = null;
  let bestAo50: Statistic = null;
  let bestAo100: Statistic = null;

  for (let i = 0; i < series.length; i++) {
    const pt = series[i];
    bestMo3 = bestOfStatistics(bestMo3, pt.mo3);
    bestAo5 = bestOfStatistics(bestAo5, pt.ao5);
    bestAo12 = bestOfStatistics(bestAo12, pt.ao12);
    bestAo50 = bestOfStatistics(bestAo50, pt.ao50);
    bestAo100 = bestOfStatistics(bestAo100, pt.ao100);
  }

  const last = series[series.length - 1];
  const latestTime: Statistic = last.isDnf ? "DNF" : last.effectiveMs;

  return {
    totalCount,
    validCount,
    dnfCount,
    plus2Count,
    dnfPercentage: (dnfCount / totalCount) * 100,
    latestTime,
    pb,
    worst,
    mean,
    median,
    stdDev,
    latestMo3: last.mo3,
    bestMo3,
    latestAo5: last.ao5,
    bestAo5,
    latestAo12: last.ao12,
    bestAo12,
    latestAo50: last.ao50,
    bestAo50,
    latestAo100: last.ao100,
    bestAo100,
  };
}

export function computeTimerSidebarStats(solves: readonly Solve[]): {
  metrics: SessionMetrics;
  rows: TimerHistoryRow[];
} {
  const metrics = computeSessionMetrics(solves);
  if (solves.length === 0) {
    return { metrics, rows: [] };
  }
  const chronological = orderSolvesChronological(solves);
  const series = computeRollingSeries(chronological);
  const rows: TimerHistoryRow[] = new Array(series.length);
  for (let i = 0; i < series.length; i++) {
    const pt = series[series.length - 1 - i];
    rows[i] = {
      ...pt,
      isBestSingle:
        metrics.pb !== null &&
        pt.effectiveMs !== null &&
        pt.effectiveMs === metrics.pb,
      isBestAo5:
        typeof metrics.bestAo5 === "number" &&
        typeof pt.ao5 === "number" &&
        pt.ao5 === metrics.bestAo5,
      isBestAo12:
        typeof metrics.bestAo12 === "number" &&
        typeof pt.ao12 === "number" &&
        pt.ao12 === metrics.bestAo12,
    };
  }
  return { metrics, rows };
}

export function startOfLocalDaysAgo(now: number, daysAgo: number): number {
  const d = new Date(now);
  d.setHours(0, 0, 0, 0);
  d.setDate(d.getDate() - daysAgo);
  return d.getTime();
}

export function filterSolvesByDateRange(
  solves: readonly Solve[],
  range: DateRangeFilter,
  now = Date.now(),
): Solve[] {
  if (range === "all") return [...solves];
  const cutoff =
    range === "7d"
      ? startOfLocalDaysAgo(now, 6)
      : startOfLocalDaysAgo(now, 29);
  return solves.filter((s) => s.completedAt >= cutoff);
}

export interface HistogramBin {
  minMs: number;
  maxMs: number;
  label: string;
  count: number;
}

export interface HistogramResult {
  bins: HistogramBin[];
  dnfCount: number;
  maxCount: number;
}

const NICE_BIN_STEPS_MS = [
  100, 200, 500, 1000, 2000, 3000, 5000, 10000, 15000, 30000, 60000, 120000,
];

export function buildHistogramBins(
  solves: readonly Solve[],
  targetBins = 10,
): HistogramResult {
  const valid: number[] = [];
  let dnfCount = 0;

  for (const s of solves) {
    const ms = effectiveResult(s).duration;
    if (ms === null) dnfCount++;
    else valid.push(ms);
  }

  if (valid.length === 0) {
    return { bins: [], dnfCount, maxCount: 0 };
  }

  let min = Infinity;
  let max = -Infinity;
  for (const v of valid) {
    if (v < min) min = v;
    if (v > max) max = v;
  }

  if (max === min) {
    const step = 1000;
    const start = Math.floor(min / step) * step;
    const end = start + step;
    return {
      bins: [
        {
          minMs: start,
          maxMs: end,
          label: `${formatTime(start)}–${formatTime(end)}`,
          count: valid.length,
        },
      ],
      dnfCount,
      maxCount: valid.length,
    };
  }

  const rawStep = (max - min) / Math.max(1, targetBins);
  const step =
    NICE_BIN_STEPS_MS.find((s) => s >= rawStep) ??
    Math.ceil(rawStep / 60000) * 60000;

  const firstEdge = Math.floor(min / step) * step;
  const lastEdge = Math.ceil((max + 1) / step) * step;
  const binCount = Math.max(1, Math.round((lastEdge - firstEdge) / step));

  const bins: HistogramBin[] = [];
  for (let i = 0; i < binCount; i++) {
    const minMs = firstEdge + i * step;
    const maxMs = minMs + step;
    bins.push({
      minMs,
      maxMs,
      label: `${formatTime(minMs)}–${formatTime(maxMs)}`,
      count: 0,
    });
  }

  for (const v of valid) {
    const idx = Math.min(
      bins.length - 1,
      Math.max(0, Math.floor((v - firstEdge) / step)),
    );
    bins[idx].count++;
  }

  const maxCount = bins.reduce((m, b) => Math.max(m, b.count), 0);
  return { bins, dnfCount, maxCount };
}

/**
 * Min-max bucket downsampling that preserves first, last, and all local
 * fastest/slowest extremes (so PBs and outliers are never smoothed out).
 */
export function downsampleSeries<T>(
  points: readonly T[],
  getValue: (item: T) => number | null,
  maxPoints = 240,
): T[] {
  if (points.length <= maxPoints || maxPoints < 4) return [...points];

  const bucketCount = Math.floor((maxPoints - 2) / 2);
  const middle = points.slice(1, points.length - 1);
  const bucketSize = middle.length / bucketCount;
  const result: T[] = [points[0]];

  for (let b = 0; b < bucketCount; b++) {
    const start = Math.floor(b * bucketSize);
    const end = Math.min(middle.length, Math.floor((b + 1) * bucketSize));
    if (start >= end) continue;

    let minIdx = -1;
    let maxIdx = -1;
    let minVal = Infinity;
    let maxVal = -Infinity;
    let dnfIdx = -1;

    for (let i = start; i < end; i++) {
      const val = getValue(middle[i]);
      if (val === null) {
        if (dnfIdx === -1) dnfIdx = i;
        continue;
      }
      if (val < minVal) {
        minVal = val;
        minIdx = i;
      }
      if (val > maxVal) {
        maxVal = val;
        maxIdx = i;
      }
    }

    if (minIdx !== -1 && maxIdx !== -1) {
      if (minIdx === maxIdx) {
        result.push(middle[minIdx]);
      } else if (minIdx < maxIdx) {
        result.push(middle[minIdx], middle[maxIdx]);
      } else {
        result.push(middle[maxIdx], middle[minIdx]);
      }
    } else if (dnfIdx !== -1) {
      result.push(middle[dnfIdx]);
    }
  }

  result.push(points[points.length - 1]);
  return result;
}
