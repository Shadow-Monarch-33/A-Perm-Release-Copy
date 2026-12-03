import { collection } from "./collections";
import type { Attempt, Mode, Session } from "./session";

export interface ReviewPlan {
  kind: "missed" | "warmup";
  eligibleIds: string[];
  missedCount: number;
  isSingleCaseRepeat: boolean;
}

function isMiss(attempt: Attempt): boolean {
  return attempt.mode === "recognition"
    ? !attempt.correct
    : attempt.assessment === "missed";
}

/**
 * Selects a frozen pool of missed case IDs for a 10-question review in the
 * exact `(mode, collectionId)` scope, ordered most-recent-miss first with
 * stable case-ID ties. Falls back to a full-collection warm-up when no
 * eligible case has a latest-attempt miss.
 */
export function selectReviewPool(
  sessions: readonly Session[],
  mode: Mode,
  collectionId: string,
  maxPoolSize = 5,
): ReviewPlan {
  const col = collection(collectionId);
  const allIds = col.entries.map((e) => e.id);
  const eligibleSet = new Set(allIds);

  const latestByCase = new Map<string, { attempt: Attempt; seq: number }>();
  let seq = 0;

  for (const session of sessions) {
    for (const attempt of session.attempts) {
      seq += 1;
      if (attempt.interrupted) continue;
      if (attempt.mode !== mode || attempt.collectionId !== collectionId) continue;
      if (!eligibleSet.has(attempt.caseId)) continue;

      const prev = latestByCase.get(attempt.caseId);
      if (
        !prev ||
        attempt.timestamp > prev.attempt.timestamp ||
        (attempt.timestamp === prev.attempt.timestamp && seq > prev.seq)
      ) {
        latestByCase.set(attempt.caseId, { attempt, seq });
      }
    }
  }

  const missed: { caseId: string; timestamp: number }[] = [];
  for (const [caseId, { attempt }] of latestByCase.entries()) {
    if (isMiss(attempt)) {
      missed.push({ caseId, timestamp: attempt.timestamp });
    }
  }

  missed.sort((a, b) => {
    if (b.timestamp !== a.timestamp) return b.timestamp - a.timestamp;
    return a.caseId.localeCompare(b.caseId);
  });

  const capped = missed.slice(0, Math.max(1, maxPoolSize)).map((m) => m.caseId);
  if (capped.length > 0) {
    return {
      kind: "missed",
      eligibleIds: capped,
      missedCount: capped.length,
      isSingleCaseRepeat: capped.length === 1,
    };
  }

  return {
    kind: "warmup",
    eligibleIds: allIds,
    missedCount: 0,
    isSingleCaseRepeat: false,
  };
}
