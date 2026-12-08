import { compareMultiBld } from "../solve/special/multiBldRules";
import type { SpecialAttempt, SpecialEventId } from "../solve/special/specialHistory";

type RankedResult = Parameters<typeof compareMultiBld>[0];

function rankable(row: SpecialAttempt): RankedResult | null {
  const { solved, attempted } = row;
  if (row.outcome !== "ok" || typeof solved !== "number" || typeof attempted !== "number" ||
    !Number.isSafeInteger(solved) || !Number.isSafeInteger(attempted) || solved < 2 || attempted < solved) return null;
  const missed = attempted - solved;
  if (solved < missed) return null;
  return { outcome: "ok", points: solved - missed, durationMs: Math.floor(row.durationMs / 1000) * 1000, missed };
}

export function specialPracticeStats(rows: readonly SpecialAttempt[]) {
  return (["333fm", "333mbf"] as const).map((eventId: SpecialEventId) => {
    let best: SpecialAttempt | null = null;
    let bestRank: RankedResult | null = null;
    let attempts = 0, finished = 0;
    for (const row of rows) {
      if (row.eventId !== eventId) continue;
      attempts++;
      if (row.outcome !== "ok") continue;
      if (eventId === "333fm") {
        if (typeof row.moves !== "number" || !Number.isSafeInteger(row.moves) || row.moves < 0) continue;
        finished++;
        if (!best || row.moves < best.moves!) best = row;
      } else {
        const rank = rankable(row);
        if (!rank) continue;
        finished++;
        if (!bestRank || compareMultiBld(rank, bestRank) < 0) {
          best = row;
          bestRank = rank;
        }
      }
    }
    return { eventId, attempts, finished, best, points: bestRank?.points };
  });
}
