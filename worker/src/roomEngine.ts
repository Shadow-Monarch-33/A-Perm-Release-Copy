import {
  COUNTDOWN_DURATION_MS,
  DISCONNECT_FORFEIT_GRACE_MS,
  MAX_SOLVE_DURATION_MS,
  ROOM_IDLE_TTL_MS,
  computeEffectiveMs,
  containsContactInfo,
  generateSecretToken,
  isValidEventId,
  isValidPenalty,
  resolveRoundOutcome,
  sanitizeNickname,
  type ClientMessage,
  type CompletedMatchSummary,
  type EventId,
  type PlayerSlot,
  type PublicRoomState,
  type RoomPhase,
  type RoundState,
} from "./protocol";
import { timingSafeEqualStr } from "./crypto";
import { generateServerScramble } from "./scrambles";

export interface InternalPlayer extends PlayerSlot {
  token: string;
}

export interface RoomRecord {
  roomCode: string;
  stateVersion: number;
  phase: RoomPhase;
  eventId: EventId;
  format: "bo5";
  targetWins: 3;
  matchId: string;
  countdownStartAt: number | null;
  countdownEndAt: number | null;
  players: InternalPlayer[];
  currentRound: RoundState | null;
  pastRounds: RoundState[];
  matchWinnerId: string | null;
  matchHistory: CompletedMatchSummary[];
  createdAt: number;
  updatedAt: number;
  expiresAt: number;
  closedReason: string | null;
}

export interface EngineResult {
  ok: boolean;
  changed: boolean;
  errorCode?: string;
  errorMessage?: string;
}

export function parseClientMessage(raw: unknown): ClientMessage | null {
  if (!raw || typeof raw !== "object") return null;
  const msg = raw as Record<string, unknown>;
  switch (msg.type) {
    case "auth":
      if (
        typeof msg.token !== "string" ||
        msg.token.length === 0 ||
        msg.token.length > 256
      ) {
        return null;
      }
      return { type: "auth", token: msg.token };
    case "ping":
      if (typeof msg.clientTime !== "number" || !Number.isFinite(msg.clientTime)) {
        return null;
      }
      return { type: "ping", clientTime: msg.clientTime };
    case "set_event":
      if (!isValidEventId(msg.eventId)) return null;
      return { type: "set_event", eventId: msg.eventId };
    case "start_match":
      return { type: "start_match" };
    case "set_ready":
      if (typeof msg.ready !== "boolean") return null;
      return { type: "set_ready", ready: msg.ready };
    case "set_activity":
      if (
        typeof msg.roundId !== "string" ||
        msg.roundId.length === 0 ||
        (msg.activity !== "scrambling" &&
          msg.activity !== "inspecting" &&
          msg.activity !== "solving")
      ) {
        return null;
      }
      return {
        type: "set_activity",
        roundId: msg.roundId,
        activity: msg.activity,
      };
    case "submit_result":
      if (
        typeof msg.roundId !== "string" ||
        msg.roundId.length === 0 ||
        typeof msg.durationMs !== "number" ||
        !Number.isFinite(msg.durationMs) ||
        msg.durationMs < 0 ||
        msg.durationMs > MAX_SOLVE_DURATION_MS ||
        !isValidPenalty(msg.penalty) ||
        (msg.inspectionPenalty !== undefined && !isValidPenalty(msg.inspectionPenalty))
      ) {
        return null;
      }
      if (
        Math.round(msg.durationMs) <= 0 &&
        msg.penalty !== "dnf" &&
        (msg.inspectionPenalty ?? "none") !== "dnf"
      ) {
        return null;
      }
      return {
        type: "submit_result",
        roundId: msg.roundId,
        durationMs: Math.round(msg.durationMs),
        penalty: msg.penalty,
        inspectionPenalty: msg.inspectionPenalty ?? "none",
      };
    case "approve_rematch":
      return { type: "approve_rematch" };
    case "claim_forfeit":
      return { type: "claim_forfeit" };
    case "leave_room":
      return { type: "leave_room" };
    default:
      return null;
  }
}

function createRound(eventId: EventId, roundNumber: number): RoundState {
  return {
    roundId: crypto.randomUUID(),
    roundNumber,
    scramble: generateServerScramble(eventId),
    submissions: {},
    winnerId: null,
    isTie: false,
    completedAt: null,
  };
}

export class RoomEngine {
  record: RoomRecord;

  constructor(record: RoomRecord) {
    this.record = record;
  }

  static create(
    roomCode: string,
    hostNicknameRaw: unknown,
    eventIdRaw: unknown,
    now = Date.now(),
  ): { engine: RoomEngine; hostId: string; hostToken: string } | { errorCode: string; errorMessage: string } {
    const nickname = sanitizeNickname(hostNicknameRaw);
    if (!nickname) {
      return { errorCode: "INVALID_NICKNAME", errorMessage: "Enter a handle (1–24 characters)." };
    }
    if (containsContactInfo(nickname)) {
      return {
        errorCode: "INVALID_NICKNAME",
        errorMessage: "Use a pseudonymous handle without email addresses, links, or phone numbers.",
      };
    }
    const eventId: EventId = isValidEventId(eventIdRaw) ? eventIdRaw : "333";
    const hostId = crypto.randomUUID();
    const hostToken = generateSecretToken();

    const record: RoomRecord = {
      roomCode,
      stateVersion: 1,
      phase: "lobby",
      eventId,
      format: "bo5",
      targetWins: 3,
      matchId: crypto.randomUUID(),
      countdownStartAt: null,
      countdownEndAt: null,
      players: [
        {
          id: hostId,
          token: hostToken,
          nickname,
          isHost: true,
          connected: false,
          ready: false,
          activity: "idle",
          rematchApproved: false,
          score: 0,
          joinedAt: now,
          disconnectedAt: null,
        },
      ],
      currentRound: null,
      pastRounds: [],
      matchWinnerId: null,
      matchHistory: [],
      createdAt: now,
      updatedAt: now,
      expiresAt: now + ROOM_IDLE_TTL_MS,
      closedReason: null,
    };
    return { engine: new RoomEngine(record), hostId, hostToken };
  }

  private touch(now: number) {
    this.record.stateVersion += 1;
    this.record.updatedAt = now;
    this.record.expiresAt = now + ROOM_IDLE_TTL_MS;
  }

  advanceTimers(now = Date.now()): boolean {
    if (this.record.phase === "closed") return false;
    if (now >= this.record.expiresAt) {
      this.record.phase = "closed";
      this.record.closedReason = "Room expired due to inactivity.";
      this.record.stateVersion += 1;
      this.record.updatedAt = now;
      return true;
    }
    if (
      this.record.phase === "countdown" &&
      this.record.countdownEndAt !== null &&
      now >= this.record.countdownEndAt
    ) {
      this.record.phase = "solving";
      this.touch(now);
      return true;
    }
    return false;
  }

  private startNextRound(now: number) {
    const nextNum =
      (this.record.currentRound?.roundNumber ?? this.record.pastRounds.length) + 1;
    for (const p of this.record.players) {
      p.ready = false;
      p.activity = "scrambling";
    }
    this.record.currentRound = createRound(this.record.eventId, nextNum);
    this.record.countdownStartAt = null;
    this.record.countdownEndAt = null;
    this.record.phase = "solving";
    this.touch(now);
  }

  canInviteGuest(participantToken: unknown, now = Date.now()): boolean {
    return typeof participantToken === "string" &&
      this.record.phase === "lobby" &&
      now < this.record.expiresAt &&
      this.record.players.length === 1 &&
      this.record.players.some(player => player.isHost && player.token === participantToken);
  }

  join(
    nicknameRaw: unknown,
    existingToken?: string,
    now = Date.now(),
  ):
    | { participantId: string; participantToken: string; reconnected: boolean }
    | { errorCode: string; errorMessage: string } {
    this.advanceTimers(now);
    if (this.record.phase === "closed") {
      return {
        errorCode: "ROOM_CLOSED",
        errorMessage: this.record.closedReason ?? "This room is closed.",
      };
    }

    if (existingToken) {
      const existing = this.record.players.find((p) =>
        timingSafeEqualStr(p.token, existingToken),
      );
      if (existing) {
        existing.disconnectedAt = null;
        this.touch(now);
        return {
          participantId: existing.id,
          participantToken: existing.token,
          reconnected: true,
        };
      }
    }

    if (this.record.players.length >= 2) {
      return {
        errorCode: "ROOM_FULL",
        errorMessage: "This room already has 2 players.",
      };
    }

    const nickname = sanitizeNickname(nicknameRaw);
    if (!nickname) {
      return {
        errorCode: "INVALID_NICKNAME",
        errorMessage: "Enter a handle (1–24 characters).",
      };
    }
    if (containsContactInfo(nickname)) {
      return {
        errorCode: "INVALID_NICKNAME",
        errorMessage: "Use a pseudonymous handle without email addresses, links, or phone numbers.",
      };
    }

    const participantId = crypto.randomUUID();
    const participantToken = generateSecretToken();
    this.record.players.push({
      id: participantId,
      token: participantToken,
      nickname,
      isHost: false,
      connected: false,
      ready: false,
      activity: "idle",
      rematchApproved: false,
      score: 0,
      joinedAt: now,
      disconnectedAt: null,
    });
    this.touch(now);
    return { participantId, participantToken, reconnected: false };
  }

  authenticate(token: string | null | undefined, now = Date.now()): InternalPlayer | null {
    this.advanceTimers(now);
    if (!token || this.record.phase === "closed") return null;
    return this.record.players.find((p) => timingSafeEqualStr(p.token, token)) ?? null;
  }

  private pushMatchHistory(winnerId: string, now: number) {
    const scores: Record<string, number> = {};
    for (const p of this.record.players) scores[p.id] = p.score;
    this.record.matchHistory.push({
      matchId: this.record.matchId,
      eventId: this.record.eventId,
      winnerId,
      scores,
      roundsPlayed: this.record.pastRounds.length,
      completedAt: now,
    });
    if (this.record.matchHistory.length > 20) {
      this.record.matchHistory.splice(0, this.record.matchHistory.length - 20);
    }
  }

  setConnected(participantId: string, connected: boolean, now = Date.now()): boolean {
    const player = this.record.players.find((p) => p.id === participantId);
    if (!player) return false;
    if (player.connected === connected) return false;
    player.connected = connected;
    player.disconnectedAt = connected ? null : now;
    this.touch(now);
    return true;
  }

  handleMessage(participantId: string, msg: ClientMessage, now = Date.now()): EngineResult {
    this.advanceTimers(now);
    if (this.record.phase === "closed") {
      return {
        ok: false,
        changed: false,
        errorCode: "ROOM_CLOSED",
        errorMessage: this.record.closedReason ?? "Room is closed.",
      };
    }

    const player = this.record.players.find((p) => p.id === participantId);
    if (!player) {
      return {
        ok: false,
        changed: false,
        errorCode: "UNAUTHORIZED",
        errorMessage: "Participant is not a member of this room.",
      };
    }

    switch (msg.type) {
      case "auth":
      case "ping":
        return { ok: true, changed: false };

      case "set_event": {
        if (!player.isHost) {
          return {
            ok: false,
            changed: false,
            errorCode: "HOST_ONLY",
            errorMessage: "Only the room host can change the puzzle.",
          };
        }
        if (this.record.phase !== "lobby") {
          return {
            ok: false,
            changed: false,
            errorCode: "EVENT_LOCKED",
            errorMessage: "Puzzle selection is locked once the match starts.",
          };
        }
        if (this.record.eventId === msg.eventId) {
          return { ok: true, changed: false };
        }
        this.record.eventId = msg.eventId;
        this.touch(now);
        return { ok: true, changed: true };
      }

      case "start_match": {
        if (!player.isHost) {
          return {
            ok: false,
            changed: false,
            errorCode: "HOST_ONLY",
            errorMessage: "Only the room host can start the match.",
          };
        }
        if (this.record.phase !== "lobby") {
          return { ok: true, changed: false };
        }
        if (this.record.players.length < 2) {
          return {
            ok: false,
            changed: false,
            errorCode: "WAITING_FOR_OPPONENT",
            errorMessage: "Two players are required to start a match.",
          };
        }
        for (const p of this.record.players) {
          p.ready = false;
          p.activity = "scrambling";
          p.rematchApproved = false;
          p.score = 0;
        }
        this.record.currentRound = createRound(this.record.eventId, 1);
        this.record.phase = "solving";
        this.touch(now);
        return { ok: true, changed: true };
      }

      case "set_ready": {
        return {
          ok: false,
          changed: false,
          errorCode: "INVALID_PHASE",
          errorMessage: "Ready confirmation is no longer used; rounds start directly.",
        };
      }

      case "set_activity": {
        if (
          this.record.phase !== "solving" &&
          this.record.phase !== "awaiting_results"
        ) {
          return {
            ok: false,
            changed: false,
            errorCode: "INVALID_PHASE",
            errorMessage: "Player activity can only be updated during an active round.",
          };
        }
        const round = this.record.currentRound;
        if (!round || round.roundId !== msg.roundId) {
          return {
            ok: false,
            changed: false,
            errorCode: "STALE_ROUND",
            errorMessage: "Activity round ID does not match the active round.",
          };
        }
        if (player.activity === "finished" || round.submissions[participantId]) {
          return { ok: true, changed: false };
        }
        if (player.activity === "solving" && msg.activity !== "solving") {
          return { ok: true, changed: false };
        }
        if (player.activity === msg.activity) {
          return { ok: true, changed: false };
        }
        player.activity = msg.activity;
        this.touch(now);
        return { ok: true, changed: true };
      }

      case "submit_result": {
        const alreadyFinalizedPastRound = this.record.pastRounds.find(
          (r) =>
            r.roundId === msg.roundId &&
            Boolean(r.submissions[participantId]?.finalized),
        );
        if (alreadyFinalizedPastRound) {
          // Delayed/duplicate submission for a round this player already finalized and completed.
          return { ok: true, changed: false };
        }
        if (
          this.record.phase !== "solving" &&
          this.record.phase !== "awaiting_results"
        ) {
          return {
            ok: false,
            changed: false,
            errorCode: "INVALID_PHASE",
            errorMessage: "Results can only be submitted during a live round.",
          };
        }
        const round = this.record.currentRound;
        if (!round || round.roundId !== msg.roundId) {
          return {
            ok: false,
            changed: false,
            errorCode: "STALE_ROUND",
            errorMessage: "Submitted round ID does not match the active round.",
          };
        }
        const existing = round.submissions[participantId];
        if (existing?.finalized) {
          // Idempotent: rapid double-clicks or reconnect replays for the same finalized round are safe no-ops.
          return { ok: true, changed: false };
        }

        const inspectionPenalty = msg.inspectionPenalty ?? "none";
        const effectiveMs = computeEffectiveMs(
          msg.durationMs,
          msg.penalty,
          inspectionPenalty,
        );
        round.submissions[participantId] = {
          participantId,
          durationMs: msg.durationMs,
          penalty: msg.penalty,
          inspectionPenalty,
          effectiveMs,
          submittedAt: now,
          finalized: true,
        };
        player.activity = "finished";

        const playerIds = this.record.players.map((p) => p.id);
        const allFinalized = playerIds.every((id) =>
          Boolean(round.submissions[id]?.finalized),
        );

        if (!allFinalized) {
          this.record.phase = "awaiting_results";
          this.touch(now);
          return { ok: true, changed: true };
        }

        const outcome = resolveRoundOutcome(round.submissions, playerIds);
        round.winnerId = outcome.winnerId;
        round.isTie = outcome.isTie;
        round.completedAt = now;

        if (outcome.winnerId) {
          const winner = this.record.players.find((p) => p.id === outcome.winnerId);
          if (winner) winner.score += 1;
        }

        this.record.pastRounds.push(structuredClone(round));

        const matchWinner = this.record.players.find(
          (p) => p.score >= this.record.targetWins,
        );
        if (matchWinner) {
          this.record.matchWinnerId = matchWinner.id;
          this.record.phase = "match_complete";
          this.record.countdownStartAt = null;
          this.record.countdownEndAt = null;
          this.pushMatchHistory(matchWinner.id, now);
          this.touch(now);
          return { ok: true, changed: true };
        }

        // Automatically create the next round immediately with no manual host step or countdown
        this.startNextRound(now);
        return { ok: true, changed: true };
      }

      case "approve_rematch": {
        if (this.record.phase !== "match_complete") {
          return {
            ok: false,
            changed: false,
            errorCode: "INVALID_PHASE",
            errorMessage: "Rematch can only be approved after match completion.",
          };
        }
        if (player.rematchApproved) {
          return { ok: true, changed: false };
        }
        player.rematchApproved = true;
        const allApproved =
          this.record.players.length === 2 &&
          this.record.players.every((p) => p.rematchApproved);

        if (allApproved) {
          this.record.matchId = crypto.randomUUID();
          this.record.matchWinnerId = null;
          this.record.pastRounds = [];
          this.record.countdownStartAt = null;
          this.record.countdownEndAt = null;
          for (const p of this.record.players) {
            p.score = 0;
            p.ready = false;
            p.activity = "scrambling";
            p.rematchApproved = false;
          }
          this.record.currentRound = createRound(this.record.eventId, 1);
          this.record.phase = "solving";
        }

        this.touch(now);
        return { ok: true, changed: true };
      }

      case "claim_forfeit": {
        const opponent = this.record.players.find((p) => p.id !== participantId);
        if (
          !opponent ||
          opponent.connected ||
          opponent.disconnectedAt === null ||
          now < opponent.disconnectedAt + DISCONNECT_FORFEIT_GRACE_MS
        ) {
          return {
            ok: false,
            changed: false,
            errorCode: "FORFEIT_UNAVAILABLE",
            errorMessage: "Opponent reconnect grace window has not expired.",
          };
        }
        if (
          this.record.phase === "lobby" ||
          this.record.phase === "match_complete"
        ) {
          return { ok: true, changed: false };
        }
        opponent.activity = "forfeited";
        this.record.matchWinnerId = player.id;
        this.record.phase = "match_complete";
        this.record.countdownStartAt = null;
        this.record.countdownEndAt = null;
        this.pushMatchHistory(player.id, now);
        this.touch(now);
        return { ok: true, changed: true };
      }

      case "leave_room": {
        player.connected = false;
        player.disconnectedAt = now;
        if (player.isHost && this.record.phase === "lobby") {
          this.record.phase = "closed";
          this.record.closedReason = "Host closed the room.";
        } else if (this.record.players.every((p) => !p.connected)) {
          this.record.phase = "closed";
          this.record.closedReason = "All players left the room.";
        }
        this.touch(now);
        return { ok: true, changed: true };
      }
    }
  }

  toPublicState(now = Date.now()): PublicRoomState {
    const r = this.record;
    const round = r.currentRound;
    const revealSubmissions =
      r.phase === "round_complete" || r.phase === "match_complete";

    const disconnectedOpponent = r.players.find(
      (p) => !p.connected && p.disconnectedAt !== null,
    );
    const forfeitAvailableAt =
      disconnectedOpponent && disconnectedOpponent.disconnectedAt !== null
        ? disconnectedOpponent.disconnectedAt + DISCONNECT_FORFEIT_GRACE_MS
        : null;

    return {
      roomCode: r.roomCode,
      stateVersion: r.stateVersion,
      phase: r.phase,
      eventId: r.eventId,
      format: r.format,
      targetWins: r.targetWins,
      matchId: r.matchId,
      countdownStartAt: r.countdownStartAt,
      countdownEndAt: r.countdownEndAt,
      players: r.players.map((p) => ({
        id: p.id,
        nickname: p.nickname,
        isHost: p.isHost,
        connected: p.connected,
        ready: p.ready,
        activity: p.activity ?? "idle",
        rematchApproved: p.rematchApproved,
        score: p.score,
        joinedAt: p.joinedAt,
        disconnectedAt: p.disconnectedAt,
      })),
      currentRound: round
        ? {
            roundId: round.roundId,
            roundNumber: round.roundNumber,
            scramble: round.scramble,
            submittedIds: Object.keys(round.submissions),
            finalizedIds: Object.values(round.submissions)
              .filter((s) => s.finalized)
              .map((s) => s.participantId),
            submissions: revealSubmissions ? round.submissions : null,
            winnerId: round.winnerId,
            isTie: round.isTie,
          }
        : null,
      pastRounds: r.pastRounds,
      matchWinnerId: r.matchWinnerId,
      matchHistory: r.matchHistory,
      serverTime: now,
      expiresAt: r.expiresAt,
      forfeitAvailableAt,
      closedReason: r.closedReason,
    };
  }
}
