import type { EventId } from "../core/events";
import type { Penalty } from "../core/penalties";
import type { PublicRoomState } from "../multiplayer/types";

export interface CompletedBattleRound {
  roundId: string;
  roundNumber: number;
  scramble: string;
  yourDurationMs: number | null;
  yourPenalty: Penalty;
  yourEffectiveMs: number | null;
  opponentDurationMs: number | null;
  opponentPenalty: Penalty;
  opponentEffectiveMs: number | null;
  winner: "you" | "opponent" | "tie";
}

export interface CompletedBattleRecord {
  matchId: string;
  roomCode: string;
  eventId: EventId;
  completedAt: number;
  yourId: string;
  yourNickname: string;
  opponentNickname: string;
  yourScore: number;
  opponentScore: number;
  outcome: "win" | "loss" | "tie";
  forfeited: boolean;
  rounds: CompletedBattleRound[];
}

export interface BattleStats {
  total: number;
  wins: number;
  losses: number;
  ties: number;
  winRate: number;
  currentWinStreak: number;
  bestWinStreak: number;
  distinctEventsWon: EventId[];
}

export function buildCompletedBattleRecord(
  state: PublicRoomState,
  youId: string,
): CompletedBattleRecord | null {
  if (state.phase !== "match_complete") return null;
  const you = state.players.find((p) => p.id === youId);
  const opponent = state.players.find((p) => p.id !== youId);
  if (!you || !opponent) return null;

  const outcome: CompletedBattleRecord["outcome"] =
    state.matchWinnerId === you.id
      ? "win"
      : state.matchWinnerId === opponent.id
        ? "loss"
        : "tie";

  const summary = state.matchHistory.find((m) => m.matchId === state.matchId);
  const completedAt =
    summary?.completedAt ??
    state.pastRounds[state.pastRounds.length - 1]?.submissions[you.id]?.submittedAt ??
    state.serverTime;

  const rounds: CompletedBattleRound[] = state.pastRounds.map((r) => {
    const yourSub = r.submissions[you.id];
    const oppSub = r.submissions[opponent.id];
    return {
      roundId: r.roundId,
      roundNumber: r.roundNumber,
      scramble: r.scramble,
      yourDurationMs: yourSub ? yourSub.durationMs : null,
      yourPenalty: yourSub ? yourSub.penalty : "none",
      yourEffectiveMs: yourSub ? yourSub.effectiveMs : null,
      opponentDurationMs: oppSub ? oppSub.durationMs : null,
      opponentPenalty: oppSub ? oppSub.penalty : "none",
      opponentEffectiveMs: oppSub ? oppSub.effectiveMs : null,
      winner: r.isTie
        ? "tie"
        : r.winnerId === you.id
          ? "you"
          : "opponent",
    };
  });

  return {
    matchId: state.matchId,
    roomCode: state.roomCode,
    eventId: state.eventId,
    completedAt,
    yourId: you.id,
    yourNickname: you.nickname,
    opponentNickname: opponent.nickname,
    yourScore: you.score,
    opponentScore: opponent.score,
    outcome,
    forfeited: opponent.activity === "forfeited" || you.activity === "forfeited",
    rounds,
  };
}

export function computeBattleStats(
  records: readonly CompletedBattleRecord[],
): BattleStats {
  const ordered = [...records].sort((a, b) => a.completedAt - b.completedAt);
  let wins = 0;
  let losses = 0;
  let ties = 0;
  let currentWinStreak = 0;
  let bestWinStreak = 0;
  const eventsWon = new Set<EventId>();

  for (const rec of ordered) {
    if (rec.outcome === "win") {
      wins += 1;
      currentWinStreak += 1;
      if (currentWinStreak > bestWinStreak) {
        bestWinStreak = currentWinStreak;
      }
      eventsWon.add(rec.eventId);
    } else if (rec.outcome === "loss") {
      losses += 1;
      currentWinStreak = 0;
    } else {
      ties += 1;
      currentWinStreak = 0;
    }
  }

  const total = ordered.length;
  const winRate = total > 0 ? Math.round((wins / total) * 100) : 0;

  return {
    total,
    wins,
    losses,
    ties,
    winRate,
    currentWinStreak,
    bestWinStreak,
    distinctEventsWon: [...eventsWon],
  };
}

const DB_NAME = "aperm-battles";
const STORE_NAME = "battles";
const DB_VERSION = 1;

function openBattleDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    if (typeof indexedDB === "undefined") {
      reject(new Error("IndexedDB unavailable"));
      return;
    }
    const req = indexedDB.open(DB_NAME, DB_VERSION);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(STORE_NAME)) {
        db.createObjectStore(STORE_NAME, { keyPath: "matchId" });
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error ?? new Error("Failed to open battle DB"));
  });
}

export async function listCompletedBattles(): Promise<CompletedBattleRecord[]> {
  try {
    const db = await openBattleDb();
    return await new Promise((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, "readonly");
      const store = tx.objectStore(STORE_NAME);
      const req = store.getAll();
      req.onsuccess = () => {
        const rows = (req.result as CompletedBattleRecord[]) ?? [];
        rows.sort((a, b) => b.completedAt - a.completedAt);
        resolve(rows);
      };
      req.onerror = () => reject(req.error);
    });
  } catch {
    return [];
  }
}

export async function saveCompletedBattle(
  record: CompletedBattleRecord,
): Promise<void> {
  try {
    const db = await openBattleDb();
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, "readwrite");
      const store = tx.objectStore(STORE_NAME);
      store.put(record);
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
  } catch {
    // non-fatal if storage unavailable
  }
}
