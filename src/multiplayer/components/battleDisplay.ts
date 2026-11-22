import { effectiveResult, type Penalty } from "../../core/penalties";
import type {
  PastRoundRecord,
  PublicPlayer,
  PublicRoomState,
  PublicRound,
} from "../types";

export function getSubmissionDisplay(
  round: PublicRound | PastRoundRecord | null,
  playerId: string,
): { label: string; penaltyClass: string } {
  if (!round || !round.submissions) return { label: "—", penaltyClass: "" };
  const sub = round.submissions[playerId];
  if (!sub) return { label: "—", penaltyClass: "" };
  const res = effectiveResult({
    duration: sub.durationMs,
    manualPenalty: sub.penalty,
    inspectionPenalty: sub.inspectionPenalty,
  });
  const penaltyClass =
    res.label === "DNF"
      ? "penalty-dnf"
      : res.added > 0
        ? "penalty-plus2"
        : "";
  return { label: res.label, penaltyClass };
}

export function getRecordedRoundDisplay(
  durationMs: number | null,
  penalty: Penalty,
): { label: string; penaltyClass: string } {
  if (durationMs === null) return { label: "—", penaltyClass: "" };
  const res = effectiveResult({ duration: durationMs, manualPenalty: penalty });
  const penaltyClass =
    res.label === "DNF"
      ? "penalty-dnf"
      : res.added > 0
        ? "penalty-plus2"
        : "";
  return { label: res.label, penaltyClass };
}

export function getOpponentActivityText(
  opponent: PublicPlayer | undefined,
  phase: PublicRoomState["phase"],
  submittedIds: string[],
  finalizedIds: string[] = [],
): string {
  if (!opponent) return "Waiting…";
  if (!opponent.connected) return "Reconnecting…";
  if (phase === "lobby") return opponent.isHost ? "Host" : "Joined";
  if (phase === "solving" || phase === "awaiting_results") {
    if (
      finalizedIds.includes(opponent.id) ||
      submittedIds.includes(opponent.id) ||
      opponent.activity === "finished"
    ) {
      return "Finished";
    }
    if (opponent.activity === "solving") return "Solving…";
    if (opponent.activity === "inspecting") return "Inspecting…";
    return "Scrambling…";
  }
  if (phase === "round_complete") return "Finished";
  if (phase === "match_complete") {
    return opponent.rematchApproved ? "Rematch Ready" : "Complete";
  }
  return "Closed";
}
