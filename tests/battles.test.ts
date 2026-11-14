import { describe, expect, it } from "vitest";
import {
  buildCompletedBattleRecord,
  computeBattleStats,
  type CompletedBattleRecord,
} from "../src/data/battles";
import type { PublicRoomState } from "../src/multiplayer/types";

function makeState(overrides: Partial<PublicRoomState> = {}): PublicRoomState {
  return {
    roomCode: "AB12CD",
    stateVersion: 10,
    phase: "match_complete",
    eventId: "333",
    format: "bo5",
    targetWins: 3,
    matchId: "match-1",
    countdownStartAt: null,
    countdownEndAt: null,
    players: [
      {
        id: "p1",
        nickname: "Alice",
        isHost: true,
        connected: true,
        ready: false,
        activity: "finished",
        rematchApproved: false,
        score: 3,
        joinedAt: 1000,
        disconnectedAt: null,
      },
      {
        id: "p2",
        nickname: "Bob",
        isHost: false,
        connected: true,
        ready: false,
        activity: "finished",
        rematchApproved: false,
        score: 1,
        joinedAt: 1010,
        disconnectedAt: null,
      },
    ],
    currentRound: null,
    pastRounds: [
      {
        roundId: "r1",
        roundNumber: 1,
        scramble: "R U R' U'",
        submissions: {
          p1: {
            participantId: "p1",
            durationMs: 12000,
            penalty: "none",
            inspectionPenalty: "none",
            effectiveMs: 12000,
            submittedAt: 2000,
          },
          p2: {
            participantId: "p2",
            durationMs: 11000,
            penalty: "+2",
            inspectionPenalty: "none",
            effectiveMs: 13000,
            submittedAt: 2100,
          },
        },
        winnerId: "p1",
        isTie: false,
      },
    ],
    matchWinnerId: "p1",
    matchHistory: [
      {
        matchId: "match-1",
        eventId: "333",
        winnerId: "p1",
        scores: { p1: 3, p2: 1 },
        roundsPlayed: 4,
        completedAt: 5000,
      },
    ],
    serverTime: 5000,
    expiresAt: 100000,
    forfeitAvailableAt: null,
    closedReason: null,
    ...overrides,
  };
}

describe("Battle History & Statistics", () => {
  it("ignores incomplete rooms and builds deterministic records from completed matches", () => {
    expect(buildCompletedBattleRecord(makeState({ phase: "solving" }), "p1")).toBeNull();

    const aliceRec = buildCompletedBattleRecord(makeState(), "p1");
    expect(aliceRec).not.toBeNull();
    expect(aliceRec!.matchId).toBe("match-1");
    expect(aliceRec!.outcome).toBe("win");
    expect(aliceRec!.opponentNickname).toBe("Bob");
    expect(aliceRec!.rounds[0].opponentPenalty).toBe("+2");
    expect(aliceRec!.rounds[0].winner).toBe("you");

    const bobRec = buildCompletedBattleRecord(makeState(), "p2");
    expect(bobRec!.outcome).toBe("loss");
    expect(bobRec!.opponentNickname).toBe("Alice");
    expect(bobRec!.rounds[0].winner).toBe("opponent");
  });

  it("computes win rate, streaks, and distinct events won deterministically", () => {
    const base: Omit<CompletedBattleRecord, "matchId" | "completedAt" | "outcome" | "eventId"> = {
      roomCode: "AB12CD",
      yourId: "p1",
      yourNickname: "Alice",
      opponentNickname: "Bob",
      yourScore: 3,
      opponentScore: 0,
      forfeited: false,
      rounds: [],
    };
    const records: CompletedBattleRecord[] = [
      { ...base, matchId: "m1", completedAt: 1000, outcome: "win", eventId: "333" },
      { ...base, matchId: "m2", completedAt: 2000, outcome: "win", eventId: "222" },
      { ...base, matchId: "m3", completedAt: 3000, outcome: "loss", eventId: "333" },
      { ...base, matchId: "m4", completedAt: 4000, outcome: "win", eventId: "pyram" },
    ];

    const stats = computeBattleStats(records);
    expect(stats.total).toBe(4);
    expect(stats.wins).toBe(3);
    expect(stats.losses).toBe(1);
    expect(stats.ties).toBe(0);
    expect(stats.winRate).toBe(75);
    expect(stats.currentWinStreak).toBe(1);
    expect(stats.bestWinStreak).toBe(2);
    expect(stats.distinctEventsWon).toEqual(["333", "222", "pyram"]);
  });
});
