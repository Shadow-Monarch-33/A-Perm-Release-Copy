import { describe, expect, it } from "vitest";
import { selectReviewPool } from "../src/practice/review";
import type { Attempt, Session } from "../src/practice/session";

function makeSession(
  id: string,
  mode: "recognition" | "recall",
  collectionId: string,
  attempts: Attempt[],
): Session {
  return {
    version: 1,
    id,
    revision: 1,
    config: {
      mode,
      collectionId,
      eligibleIds: attempts.map((a) => a.caseId),
      length: null,
    },
    createdAt: 1000,
    updatedAt: 2000,
    status: "ended",
    bag: [],
    question: null,
    attempts,
  };
}

function recAttempt(
  sessionId: string,
  ordinal: number,
  collectionId: string,
  caseId: string,
  correct: boolean,
  timestamp: number,
  interrupted = false,
): Attempt {
  return {
    id: `${sessionId}:${ordinal}`,
    sessionId,
    collectionId,
    caseId,
    timestamp,
    auf: 0,
    variantId: "v1",
    interrupted,
    mode: "recognition",
    answer: correct ? caseId : "other",
    correctAnswer: caseId,
    correct,
    responseMs: interrupted ? null : 1200,
  };
}

function recallAttempt(
  sessionId: string,
  ordinal: number,
  collectionId: string,
  caseId: string,
  assessment: "got" | "missed",
  timestamp: number,
): Attempt {
  return {
    id: `${sessionId}:${ordinal}`,
    sessionId,
    collectionId,
    caseId,
    timestamp,
    auf: 0,
    variantId: "v1",
    interrupted: false,
    mode: "recall",
    revealed: true,
    assessment,
  };
}

describe("selectReviewPool", () => {
  it("falls back to full-collection warm-up when there are no misses", () => {
    const plan = selectReviewPool([], "recognition", "eo");
    expect(plan.kind).toBe("warmup");
    expect(plan.missedCount).toBe(0);
    expect(plan.isSingleCaseRepeat).toBe(false);
    expect(plan.eligibleIds.length).toBeGreaterThan(1);
  });

  it("isolates misses by exact mode and collection", () => {
    const s1 = makeSession("s1", "recall", "full-oll", [
      recallAttempt("s1", 1, "full-oll", "oll-27", "missed", 5000),
    ]);
    const s2 = makeSession("s2", "recognition", "full-pll", [
      recAttempt("s2", 1, "full-pll", "pll-t", false, 5000),
    ]);

    const ollRec = selectReviewPool([s1, s2], "recognition", "full-oll");
    expect(ollRec.kind).toBe("warmup");

    const ollRecall = selectReviewPool([s1, s2], "recall", "full-oll");
    expect(ollRecall.kind).toBe("missed");
    expect(ollRecall.eligibleIds).toEqual(["oll-27"]);
    expect(ollRecall.isSingleCaseRepeat).toBe(true);
  });

  it("clears a miss when a later uninterrupted attempt succeeds", () => {
    const s1 = makeSession("s1", "recognition", "full-oll", [
      recAttempt("s1", 1, "full-oll", "oll-27", false, 1000),
      recAttempt("s1", 2, "full-oll", "oll-27", true, 2000),
    ]);
    const plan = selectReviewPool([s1], "recognition", "full-oll");
    expect(plan.kind).toBe("warmup");
  });

  it("ignores interrupted attempts and orders most recent misses first with stable ID ties", () => {
    const s1 = makeSession("s1", "recognition", "full-oll", [
      recAttempt("s1", 1, "full-oll", "oll-27", false, 3000),
      recAttempt("s1", 2, "full-oll", "oll-21", false, 3000),
      recAttempt("s1", 3, "full-oll", "oll-22", false, 4000),
      recAttempt("s1", 4, "full-oll", "oll-27", true, 5000, true), // interrupted, ignored
    ]);
    const plan = selectReviewPool([s1], "recognition", "full-oll", 2);
    expect(plan.kind).toBe("missed");
    expect(plan.eligibleIds).toEqual(["oll-22", "oll-21"]);
  });
});
