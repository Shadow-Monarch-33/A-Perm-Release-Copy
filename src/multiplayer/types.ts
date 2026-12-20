import type { EventId } from "../core/events";
import type { Penalty } from "../core/penalties";

export type RoomPhase =
  | "lobby"
  | "preparing"
  | "countdown"
  | "solving"
  | "awaiting_results"
  | "round_complete"
  | "match_complete"
  | "closed";

export type PlayerActivity =
  | "idle"
  | "scrambling"
  | "inspecting"
  | "solving"
  | "finished"
  | "forfeited";

export interface PublicPlayer {
  id: string;
  nickname: string;
  isHost: boolean;
  connected: boolean;
  ready: boolean;
  activity: PlayerActivity;
  rematchApproved: boolean;
  score: number;
  joinedAt: number;
  disconnectedAt: number | null;
}

export interface RoundSubmission {
  participantId: string;
  durationMs: number;
  penalty: Penalty;
  inspectionPenalty: Penalty;
  effectiveMs: number | null;
  submittedAt: number;
  finalized?: boolean;
}

export interface PublicRound {
  roundId: string;
  roundNumber: number;
  scramble: string;
  submittedIds: string[];
  finalizedIds?: string[];
  submissions: Record<string, RoundSubmission> | null;
  winnerId: string | null;
  isTie: boolean;
}

export interface PastRoundRecord {
  roundId: string;
  roundNumber: number;
  scramble: string;
  submissions: Record<string, RoundSubmission>;
  winnerId: string | null;
  isTie: boolean;
}

export interface MatchSummary {
  matchId: string;
  eventId: EventId;
  winnerId: string | null;
  scores: Record<string, number>;
  roundsPlayed: number;
  completedAt: number;
}

export interface PublicRoomState {
  roomCode: string;
  stateVersion: number;
  phase: RoomPhase;
  eventId: EventId;
  format: "bo5";
  targetWins: number;
  matchId: string;
  countdownStartAt: number | null;
  countdownEndAt: number | null;
  players: PublicPlayer[];
  currentRound: PublicRound | null;
  pastRounds: PastRoundRecord[];
  matchWinnerId: string | null;
  matchHistory: MatchSummary[];
  serverTime: number;
  expiresAt: number;
  forfeitAvailableAt: number | null;
  closedReason: string | null;
}

export type ClientMessage =
  | { type: "auth"; token: string }
  | { type: "ping"; clientTime: number }
  | { type: "set_event"; eventId: EventId }
  | { type: "start_match" }
  | { type: "set_ready"; ready: boolean }
  | {
      type: "set_activity";
      roundId: string;
      activity: "scrambling" | "inspecting" | "solving";
    }
  | {
      type: "submit_result";
      roundId: string;
      durationMs: number;
      penalty: Penalty;
      inspectionPenalty?: Penalty;
    }
  | { type: "approve_rematch" }
  | { type: "claim_forfeit" }
  | { type: "leave_room" };

export type ServerMessage =
  | { type: "state_sync"; state: PublicRoomState }
  | { type: "pong"; clientTime: number; serverTime: number }
  | { type: "error"; code: string; message: string };

export interface RoomCredentials {
  accountId?: string;
  roomCode: string;
  participantId: string;
  participantToken: string;
  nickname: string;
}

export type ConnectionStatus =
  | "disconnected"
  | "connecting"
  | "connected"
  | "reconnecting"
  | "offline";
