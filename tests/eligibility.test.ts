import { describe, expect, it } from "vitest";
import {
  canPublishWithinQuota,
  COMMUNITY_EVENT_THRESHOLDS_MS,
  DEFAULT_ELIGIBILITY_CONFIG,
  evaluateSolveEligibility,
  getCommunityEventThresholdMs,
  isCommunityEligibleEvent,
  type PublicationQuotaEntry,
} from "../src/core/eligibility";
import type { EventId } from "../src/core/events";
import type { Solve } from "../src/data/solves";

function makeSolve(
  overrides: Partial<Solve> & { id: string; duration: number },
): Solve {
  return {
    scramble: "R U R' U'",
    completedAt: 1_700_000_100_000,
    eventId: "333",
    inspectionPenalty: "none",
    manualPenalty: "none",
    ...overrides,
  };
}

const EXPECTED_EVENT_THRESHOLDS: ReadonlyArray<readonly [EventId, number]> = [
  ["222", 8_000],
  ["333", 25_000],
  ["333oh", 45_000],
  ["333bf", 180_000],
  ["444", 90_000],
  ["555", 180_000],
  ["666", 300_000],
  ["777", 480_000],
  ["pyram", 10_000],
  ["skewb", 12_000],
  ["clock", 15_000],
  ["sq1", 30_000],
  ["minx", 150_000],
  ["fto", 90_000],
  ["444bf", 600_000],
  ["555bf", 1_200_000],
];

describe("N21 Event-Specific Community Ghost Eligibility", () => {
  it("defines exact exclusive thresholds for all 16 supported timed events", () => {
    expect(Object.keys(COMMUNITY_EVENT_THRESHOLDS_MS)).toHaveLength(16);
    for (const [eventId, limitMs] of EXPECTED_EVENT_THRESHOLDS) {
      expect(COMMUNITY_EVENT_THRESHOLDS_MS[eventId]).toBe(limitMs);
      expect(getCommunityEventThresholdMs(eventId)).toBe(limitMs);
      expect(isCommunityEligibleEvent(eventId)).toBe(true);
    }
    expect(getCommunityEventThresholdMs("333fm")).toBeNull();
    expect(getCommunityEventThresholdMs("333mbf")).toBeNull();
    expect(getCommunityEventThresholdMs("unknown")).toBeNull();
    expect(isCommunityEligibleEvent(undefined)).toBe(false);
  });

  it.each(EXPECTED_EVENT_THRESHOLDS)(
    "enforces strict < %ims limit for %s (just below passes, equal fails)",
    (eventId, limitMs) => {
      const prior = [
        makeSolve({
          id: `${eventId}-prior`,
          eventId,
          duration: limitMs - 10,
          completedAt: 1_700_000_000_000,
        }),
      ];

      // Just below threshold & within 5% of prior PB -> eligible
      const justBelow = makeSolve({
        id: `${eventId}-below`,
        eventId,
        duration: limitMs - 1,
        completedAt: 1_700_000_050_000,
      });
      expect(evaluateSolveEligibility(justBelow, prior)).toMatchObject({
        eligible: true,
        eventId,
        highlightType: "near_pb",
        isFastSolve: true,
        effectiveMs: limitMs - 1,
        thresholdMs: limitMs,
      });

      // Exactly equal to threshold -> ineligible even if within 5% of prior PB
      const exact = makeSolve({
        id: `${eventId}-exact`,
        eventId,
        duration: limitMs,
        completedAt: 1_700_000_060_000,
      });
      expect(evaluateSolveEligibility(exact, prior)).toEqual({
        eligible: false,
        reason: "above_threshold",
      });
    },
  );

  it("applies strict AND rule for first solve, new PB, exact 5% proximity, and >5% rejection", () => {
    // First recorded solve qualifies as new PB only when strictly below threshold
    expect(
      evaluateSolveEligibility(
        makeSolve({ id: "first-ok", eventId: "333", duration: 24_999 }),
        [],
      ),
    ).toMatchObject({
      eligible: true,
      eventId: "333",
      highlightType: "pb",
      priorBestMs: null,
    });
    expect(
      evaluateSolveEligibility(
        makeSolve({ id: "first-slow", eventId: "333", duration: 25_000 }),
        [],
      ),
    ).toEqual({
      eligible: false,
      reason: "above_threshold",
    });

    // New PB at/above event threshold is ineligible (intentional N21 rule)
    const slowPrior = [
      makeSolve({ id: "slow-pb", eventId: "333", duration: 42_000, completedAt: 1_000 }),
    ];
    expect(
      evaluateSolveEligibility(
        makeSolve({ id: "slow-new-pb", eventId: "333", duration: 39_000, completedAt: 2_000 }),
        slowPrior,
      ),
    ).toEqual({
      eligible: false,
      reason: "above_threshold",
    });

    // 3x3 PB 20.00s: 20.50s -> near_pb, 21.00s -> near_pb, 21.01s -> ineligible
    const prior333 = [
      makeSolve({ id: "pb-20", eventId: "333", duration: 20_000, completedAt: 1_000 }),
    ];
    expect(
      evaluateSolveEligibility(
        makeSolve({ id: "s-2050", eventId: "333", duration: 20_500, completedAt: 2_000 }),
        prior333,
      ),
    ).toMatchObject({ eligible: true, highlightType: "near_pb", effectiveMs: 20_500 });
    expect(
      evaluateSolveEligibility(
        makeSolve({ id: "s-2100", eventId: "333", duration: 21_000, completedAt: 2_000 }),
        prior333,
      ),
    ).toMatchObject({ eligible: true, highlightType: "near_pb", effectiveMs: 21_000 });
    expect(
      evaluateSolveEligibility(
        makeSolve({ id: "s-2101", eventId: "333", duration: 21_010, completedAt: 2_000 }),
        prior333,
      ),
    ).toEqual({ eligible: false, reason: "outside_pb_window" });

    // Even sub-25s solves (> 5% slower than PB) are excluded under AND rule
    const prior15 = [
      makeSolve({ id: "pb-15", eventId: "333", duration: 15_000, completedAt: 1_000 }),
    ];
    expect(
      evaluateSolveEligibility(
        makeSolve({ id: "s-2499", eventId: "333", duration: 24_990, completedAt: 2_000 }),
        prior15,
      ),
    ).toEqual({ eligible: false, reason: "outside_pb_window" });

    // 4x4 PB 70.00s: 72.00s -> near_pb, 73.50s -> near_pb, 74.00s -> ineligible
    const prior444 = [
      makeSolve({ id: "pb-70", eventId: "444", duration: 70_000, completedAt: 1_000 }),
    ];
    expect(
      evaluateSolveEligibility(
        makeSolve({ id: "s-72", eventId: "444", duration: 72_000, completedAt: 2_000 }),
        prior444,
      ),
    ).toMatchObject({ eligible: true, eventId: "444", highlightType: "near_pb" });
    expect(
      evaluateSolveEligibility(
        makeSolve({ id: "s-735", eventId: "444", duration: 73_500, completedAt: 2_000 }),
        prior444,
      ),
    ).toMatchObject({ eligible: true, eventId: "444", highlightType: "near_pb" });
    expect(
      evaluateSolveEligibility(
        makeSolve({ id: "s-74", eventId: "444", duration: 74_000, completedAt: 2_000 }),
        prior444,
      ),
    ).toEqual({ eligible: false, reason: "outside_pb_window" });
  });

  it("accounts for +2 penalties, rejects DNFs and invalid/missing/negative times", () => {
    const prior222 = [
      makeSolve({ id: "p2", eventId: "222", duration: 6_000, completedAt: 1_000 }),
    ];

    // 6.20s + 2s manual penalty = 8.20s >= 8.00s 2x2 threshold -> ineligible
    expect(
      evaluateSolveEligibility(
        makeSolve({
          id: "plus2-over-limit",
          eventId: "222",
          duration: 6_200,
          manualPenalty: "+2",
          completedAt: 2_000,
        }),
        prior222,
      ),
    ).toEqual({ eligible: false, reason: "above_threshold" });

    // 4.30s + 2s inspection penalty = 6.30s <= 6.30s (6000 * 1.05) and < 8.00s -> near_pb
    expect(
      evaluateSolveEligibility(
        makeSolve({
          id: "plus2-near",
          eventId: "222",
          duration: 4_300,
          inspectionPenalty: "+2",
          completedAt: 2_000,
        }),
        prior222,
      ),
    ).toMatchObject({
      eligible: true,
      eventId: "222",
      highlightType: "near_pb",
      effectiveMs: 6_300,
    });

    // DNF (manual or inspection) never qualifies even with fast raw time
    expect(
      evaluateSolveEligibility(
        makeSolve({ id: "dnf-m", duration: 3_000, eventId: "222", manualPenalty: "dnf" }),
        prior222,
      ),
    ).toEqual({ eligible: false, reason: "dnf" });
    expect(
      evaluateSolveEligibility(
        makeSolve({ id: "dnf-i", duration: 3_000, eventId: "222", inspectionPenalty: "dnf" }),
        prior222,
      ),
    ).toEqual({ eligible: false, reason: "dnf" });

    // Missing, zero, negative, NaN, and Infinite durations never qualify
    for (const bad of [0, -500, Number.NaN, Number.POSITIVE_INFINITY]) {
      expect(
        evaluateSolveEligibility(
          makeSolve({ id: `bad-${String(bad)}`, eventId: "333", duration: bad }),
          [],
        ),
      ).toEqual({ eligible: false, reason: "invalid_time" });
    }

    // Missing scramble never qualifies
    expect(
      evaluateSolveEligibility(
        makeSolve({ id: "no-scr", eventId: "333", duration: 10_000, scramble: "   " }),
        [],
      ),
    ).toEqual({ eligible: false, reason: "missing_scramble" });
  });

  it("isolates PBs per event and rejects unknown/unsupported event IDs without 3x3 fallback", () => {
    const history = [
      makeSolve({ id: "h-333", eventId: "333", duration: 10_000, completedAt: 1_000 }),
      makeSolve({ id: "h-444", eventId: "444", duration: 70_000, completedAt: 1_500 }),
    ];

    // 4x4 at 72s uses 4x4 PB (70s), NOT 3x3 PB (10s)
    expect(
      evaluateSolveEligibility(
        makeSolve({ id: "c-444", eventId: "444", duration: 72_000, completedAt: 2_000 }),
        history,
      ),
    ).toMatchObject({
      eligible: true,
      eventId: "444",
      highlightType: "near_pb",
      priorBestMs: 70_000,
    });

    // Future solves are never treated as prior PB
    const futurePb = [
      makeSolve({ id: "future", eventId: "444", duration: 40_000, completedAt: 9_000 }),
    ];
    expect(
      evaluateSolveEligibility(
        makeSolve({ id: "earlier", eventId: "444", duration: 55_000, completedAt: 5_000 }),
        futurePb,
      ),
    ).toMatchObject({
      eligible: true,
      highlightType: "pb",
      priorBestMs: null,
    });

    // Unsupported or missing events are strictly rejected without defaulting to "333"
    for (const badEvent of ["333fm", "333mbf", "unknown", "", undefined]) {
      const solve = makeSolve({ id: `ev-${String(badEvent)}`, duration: 5_000 });
      (solve as { eventId?: unknown }).eventId = badEvent;
      expect(evaluateSolveEligibility(solve, history)).toEqual({
        eligible: false,
        reason: "unsupported_event",
      });
    }
  });

  it("enforces duplicate solveId blocking and 24h quota limits", () => {
    const now = 1_700_000_000_000;
    const quota: PublicationQuotaEntry[] = [
      {
        solveId: "already-pub",
        eventId: "333",
        highlightType: "pb",
        publishedAt: now - 30_000,
      },
    ];

    expect(canPublishWithinQuota("pb", "333", "already-pub", quota, now)).toBe(false);
    expect(canPublishWithinQuota("pb", "444", "new-444-pb", quota, now)).toBe(true);

    const nearQuota: PublicationQuotaEntry[] = Array.from(
      { length: DEFAULT_ELIGIBILITY_CONFIG.limits.nearPbPer24hPerEvent },
      (_, i) => ({
        solveId: `n-${i}`,
        eventId: "333",
        highlightType: "near_pb",
        publishedAt: now - 60_000 * (i + 1),
      }),
    );
    expect(
      canPublishWithinQuota("near_pb", "333", "n-extra", nearQuota, now),
    ).toBe(false);
    expect(
      canPublishWithinQuota("near_pb", "222", "n-222", nearQuota, now),
    ).toBe(true);
  });
});
