import type { EventId } from "./events";
import { effectiveResult } from "./penalties";
import type { Solve } from "../data/solves";
import {
  COMMUNITY_EVENT_THRESHOLDS_MS,
  getCommunityEventThresholdMs,
  isCommunityEligibleEvent,
} from "./communityThresholds";

export {
  COMMUNITY_EVENT_THRESHOLDS_MS,
  getCommunityEventThresholdMs,
  isCommunityEligibleEvent,
};

export type HighlightType = "pb" | "near_pb" | "fast";
export type SourceMode = "timer" | "battle" | "challenge" | "ghost";

export interface EligibilityConfig {
  nearPbRatio: number;
  eventThresholdsMs: Partial<Record<EventId, number>>;
  limits: {
    pbPer24hPerEvent: number;
    nearPbPer24hPerEvent: number;
    fastPer24hPerEvent: number;
    fastMinSpacingMs: number;
    maxTotalPer24h: number;
  };
}

export const DEFAULT_ELIGIBILITY_CONFIG: EligibilityConfig = {
  nearPbRatio: 1.05,
  eventThresholdsMs: COMMUNITY_EVENT_THRESHOLDS_MS,
  limits: {
    pbPer24hPerEvent: 10,
    nearPbPer24hPerEvent: 3,
    fastPer24hPerEvent: 3,
    fastMinSpacingMs: 2 * 60 * 1000,
    maxTotalPer24h: 12,
  },
};

export type IneligibilityReason =
  | "unsupported_event"
  | "invalid_time"
  | "missing_scramble"
  | "dnf"
  | "above_threshold"
  | "outside_pb_window";

export type EligibilityResult =
  | {
      eligible: true;
      eventId: EventId;
      highlightType: HighlightType;
      isFastSolve: boolean;
      effectiveMs: number;
      priorBestMs: number | null;
      thresholdMs: number;
      sourceMode: SourceMode;
    }
  | {
      eligible: false;
      reason: IneligibilityReason;
    };

export interface PublicationQuotaEntry {
  solveId: string;
  eventId: EventId;
  highlightType: HighlightType;
  publishedAt: number;
}

const RATIO_SCALE_BPS = 10_000;

/**
 * Evaluates whether a completed solve qualifies for Community Highlights:
 *
 *   finalTime < eventThreshold AND (newPB OR finalTime <= previousEventPB * nearPbRatio)
 *
 * Unknown/unsupported events, missing scrambles, DNFs, and non-positive or non-finite
 * durations are always rejected without falling back to 3x3.
 */
export function evaluateSolveEligibility(
  solve: Solve,
  allSolves: readonly Solve[],
  config: EligibilityConfig = DEFAULT_ELIGIBILITY_CONFIG,
  sourceMode: SourceMode = "timer",
): EligibilityResult {
  if (!isCommunityEligibleEvent(solve?.eventId)) {
    return { eligible: false, reason: "unsupported_event" };
  }
  const eventId = solve.eventId;
  const thresholdMs = config.eventThresholdsMs[eventId];
  if (
    typeof thresholdMs !== "number" ||
    !Number.isFinite(thresholdMs) ||
    thresholdMs <= 0
  ) {
    return { eligible: false, reason: "unsupported_event" };
  }

  if (!solve.scramble || !solve.scramble.trim()) {
    return { eligible: false, reason: "missing_scramble" };
  }

  if (
    solve.inspectionPenalty === "dnf" ||
    solve.manualPenalty === "dnf"
  ) {
    return { eligible: false, reason: "dnf" };
  }

  if (
    typeof solve.duration !== "number" ||
    !Number.isFinite(solve.duration) ||
    solve.duration <= 0
  ) {
    return { eligible: false, reason: "invalid_time" };
  }

  const effectiveMs = effectiveResult(solve).duration;
  if (
    effectiveMs === null ||
    typeof effectiveMs !== "number" ||
    !Number.isFinite(effectiveMs) ||
    effectiveMs <= 0
  ) {
    return { eligible: false, reason: "invalid_time" };
  }

  if (!(effectiveMs < thresholdMs)) {
    return { eligible: false, reason: "above_threshold" };
  }

  let priorBestMs: number | null = null;
  for (const s of allSolves) {
    if (!s || s.id === solve.id) continue;
    // Historical solves created before multi-puzzle support omit eventId and represent 3x3.
    const historicalEvent = s.eventId ?? "333";
    if (historicalEvent !== eventId) continue;
    if (
      Number.isFinite(s.completedAt) &&
      Number.isFinite(solve.completedAt) &&
      s.completedAt > solve.completedAt
    ) {
      continue;
    }
    if (
      typeof s.duration !== "number" ||
      !Number.isFinite(s.duration) ||
      s.duration <= 0
    ) {
      continue;
    }
    const dur = effectiveResult(s).duration;
    if (
      dur !== null &&
      Number.isFinite(dur) &&
      dur > 0 &&
      (priorBestMs === null || dur < priorBestMs)
    ) {
      priorBestMs = dur;
    }
  }

  if (priorBestMs === null || effectiveMs < priorBestMs) {
    return {
      eligible: true,
      eventId,
      highlightType: "pb",
      isFastSolve: true,
      effectiveMs,
      priorBestMs,
      thresholdMs,
      sourceMode,
    };
  }

  // Integer scaled comparison avoids floating-point drift on 1.05 * priorBestMs boundaries.
  const ratioBps = Math.round(config.nearPbRatio * RATIO_SCALE_BPS);
  if (effectiveMs * RATIO_SCALE_BPS <= priorBestMs * ratioBps) {
    return {
      eligible: true,
      eventId,
      highlightType: "near_pb",
      isFastSolve: true,
      effectiveMs,
      priorBestMs,
      thresholdMs,
      sourceMode,
    };
  }

  return { eligible: false, reason: "outside_pb_window" };
}

export function canPublishWithinQuota(
  highlightType: HighlightType,
  eventId: EventId,
  solveId: string,
  quotaHistory: readonly PublicationQuotaEntry[],
  now = Date.now(),
  config: EligibilityConfig = DEFAULT_ELIGIBILITY_CONFIG,
): boolean {
  if (quotaHistory.some((q) => q.solveId === solveId)) {
    return false;
  }

  const windowStart = now - 24 * 60 * 60 * 1000;
  const recent = quotaHistory.filter((q) => q.publishedAt >= windowStart);

  if (recent.length >= config.limits.maxTotalPer24h) {
    if (highlightType !== "pb") return false;
  }

  const recentForEventAndType = recent.filter(
    (q) => q.eventId === eventId && q.highlightType === highlightType,
  );

  if (highlightType === "pb") {
    return recentForEventAndType.length < config.limits.pbPer24hPerEvent;
  }
  if (highlightType === "near_pb") {
    return recentForEventAndType.length < config.limits.nearPbPer24hPerEvent;
  }

  if (recentForEventAndType.length >= config.limits.fastPer24hPerEvent) {
    return false;
  }
  const lastFast = recentForEventAndType[0];
  if (lastFast && now - lastFast.publishedAt < config.limits.fastMinSpacingMs) {
    return false;
  }
  return true;
}
