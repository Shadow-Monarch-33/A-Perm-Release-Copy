export type EventId =
  | "222"
  | "333"
  | "444"
  | "555"
  | "666"
  | "777"
  | "pyram"
  | "skewb"
  | "minx"
  | "sq1"
  | "clock";

export const VALID_EVENTS: readonly EventId[] = [
  "333",
  "222",
  "444",
  "555",
  "666",
  "777",
  "pyram",
  "skewb",
  "minx",
  "sq1",
  "clock",
] as const;

export function isValidEventId(value: unknown): value is EventId {
  return typeof value === "string" && (VALID_EVENTS as readonly string[]).includes(value);
}

export type Penalty = "none" | "+2" | "dnf";

export function isValidPenalty(value: unknown): value is Penalty {
  return value === "none" || value === "+2" || value === "dnf";
}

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

export interface PlayerSlot {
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
  effectiveMs: number | null; // null represents DNF
  submittedAt: number;
  finalized: boolean;
}

export interface RoundState {
  roundId: string;
  roundNumber: number;
  scramble: string;
  submissions: Record<string, RoundSubmission>;
  winnerId: string | null; // null on tie or incomplete
  isTie: boolean;
  completedAt: number | null;
}

export interface CompletedMatchSummary {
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
  targetWins: 3;
  matchId: string;
  countdownStartAt: number | null;
  countdownEndAt: number | null;
  players: PlayerSlot[];
  currentRound: {
    roundId: string;
    roundNumber: number;
    scramble: string;
    /** Only reveals each player's numeric result once BOTH players submit or round completes */
    submittedIds: string[];
    finalizedIds: string[];
    submissions: Record<string, RoundSubmission> | null;
    winnerId: string | null;
    isTie: boolean;
  } | null;
  pastRounds: RoundState[];
  matchWinnerId: string | null;
  matchHistory: CompletedMatchSummary[];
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

export const ROOM_IDLE_TTL_MS = 30 * 60 * 1000;
export const DISCONNECT_FORFEIT_GRACE_MS = 45 * 1000;
export const COUNTDOWN_DURATION_MS = 3400;
export const MAX_PAYLOAD_BYTES = 4096;
export const MAX_SOLVE_DURATION_MS = 60 * 60 * 1000; // 1 hour upper bound

const CODE_ALPHABET = "23456789ABCDEFGHJKMNPQRSTUVWXYZ";

export function generateRoomCode(): string {
  const bytes = new Uint8Array(6);
  crypto.getRandomValues(bytes);
  let out = "";
  for (let i = 0; i < 6; i++) {
    out += CODE_ALPHABET[bytes[i] % CODE_ALPHABET.length];
  }
  return out;
}

export function generateSecretToken(): string {
  const bytes = new Uint8Array(24);
  crypto.getRandomValues(bytes);
  return Array.from(bytes, (b) => b.toString(16).padStart(2, "0")).join("");
}

export function isValidRoomCode(code: unknown): code is string {
  return typeof code === "string" && /^[23456789ABCDEFGHJKMNPQRSTUVWXYZ]{6}$/.test(code);
}

export function sanitizeNickname(raw: unknown): string {
  if (typeof raw !== "string") return "";
  const cleaned = raw
    .replace(/[\u0000-\u001F\u007F<>]/g, "")
    .trim()
    .slice(0, 24);
  return cleaned;
}

export function containsContactInfo(value: string): boolean {
  if (/\S+@\S+\.\S+/i.test(value)) return true;
  if (/https?:\/\/|www\./i.test(value)) return true;
  const digits = value.replace(/\D/g, "");
  return digits.length >= 8;
}

export function computeEffectiveMs(
  durationMs: number,
  manualPenalty: Penalty,
  inspectionPenalty: Penalty = "none",
): number | null {
  if (manualPenalty === "dnf" || inspectionPenalty === "dnf") return null;
  let added = 0;
  if (manualPenalty === "+2") added += 2000;
  if (inspectionPenalty === "+2") added += 2000;
  return durationMs + added;
}

export function resolveRoundOutcome(
  submissions: Record<string, RoundSubmission>,
  playerIds: readonly string[],
): { winnerId: string | null; isTie: boolean } {
  if (playerIds.length !== 2) return { winnerId: null, isTie: false };
  const [p1, p2] = playerIds;
  const s1 = submissions[p1];
  const s2 = submissions[p2];
  if (!s1 || !s2) return { winnerId: null, isTie: false };

  const e1 = s1.effectiveMs;
  const e2 = s2.effectiveMs;

  if (e1 === null && e2 === null) return { winnerId: null, isTie: true };
  if (e1 === null) return { winnerId: p2, isTie: false };
  if (e2 === null) return { winnerId: p1, isTie: false };
  if (e1 === e2) return { winnerId: null, isTie: true };
  return { winnerId: e1 < e2 ? p1 : p2, isTie: false };
}
