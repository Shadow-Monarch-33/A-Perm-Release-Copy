import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import "./battle.css";
import {
  ArrowLeft,
  Check,
  Copy,
  Eye,
  EyeOff,
  History as HistoryIcon,
  LogOut,
  RefreshCw,
  Swords,
  Trophy,
  Users,
  Wifi,
  WifiOff,
} from "lucide-react";
import { PUZZLES, getPuzzle, type EventId } from "../core/events";
import { effectiveResult, type Penalty } from "../core/penalties";
import { formatTime } from "../core/timer";
import type { Preferences } from "../data/preferences";
import {
  buildCompletedBattleRecord,
  computeBattleStats,
  listCompletedBattles,
  saveCompletedBattle,
  type CompletedBattleRecord,
} from "../data/battles";
import { ScramblePreview } from "../components/ScramblePreview";
import { ScrambleDisplay } from "../components/ScrambleDisplay";
import { RaceTimer } from "./RaceTimer";
import {
  MultiplayerApiError,
  RoomSocketClient,
  clearCredentials,
  createRoomHttp,
  joinRoomHttp,
  loadCredentials,
  loadLastRoomCode,
  loadSavedNickname,
  resolveMultiplayerBaseUrl,
  saveCredentials,
  saveNickname,
} from "./client";
import type {
  ConnectionStatus,
  PastRoundRecord,
  PublicPlayer,
  PublicRoomState,
  PublicRound,
  RoomCredentials,
  RoundSubmission,
} from "./types";

function getSubmissionDisplay(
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

function getRecordedRoundDisplay(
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

function getOpponentActivityText(
  opponent: PublicPlayer | undefined,
  phase: PublicRoomState["phase"],
  submittedIds: string[],
): string {
  if (!opponent) return "Waiting…";
  if (!opponent.connected) return "Reconnecting…";
  if (phase === "lobby") return opponent.isHost ? "Host" : "Joined";
  if (phase === "solving" || phase === "awaiting_results") {
    if (opponent.activity === "finished" || submittedIds.includes(opponent.id)) {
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

export default function Multiplayer({
  preferences,
  initialRoomCode,
  isVisible = true,
  onClearRoomParam,
  onActiveChange,
}: {
  preferences: Preferences;
  initialRoomCode?: string | null;
  isVisible?: boolean;
  onClearRoomParam?: () => void;
  onActiveChange?: (active: boolean) => void;
}) {
  const apiBaseUrl = resolveMultiplayerBaseUrl();
  const [viewTab, setViewTab] = useState<"battle" | "history">("battle");
  const [nickname, setNickname] = useState(() => loadSavedNickname());
  const [selectedEvent, setSelectedEvent] = useState<EventId>(
    preferences.currentEvent ?? "333",
  );
  const [joinCode, setJoinCode] = useState(
    () => initialRoomCode?.toUpperCase() ?? "",
  );
  const [busy, setBusy] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [roomError, setRoomError] = useState<string | null>(null);
  const [creds, setCreds] = useState<RoomCredentials | null>(null);
  const [roomState, setRoomState] = useState<PublicRoomState | null>(null);
  const [status, setStatus] = useState<ConnectionStatus>("disconnected");
  const [clockOffsetMs, setClockOffsetMs] = useState(0);
  const [nowMs, setNowMs] = useState(() => Date.now());
  const [copiedInvite, setCopiedInvite] = useState(false);
  const [copiedScramble, setCopiedScramble] = useState(false);
  const [showMobilePreview, setShowMobilePreview] = useState(false);
  const [timerActive, setTimerActive] = useState(false);
  const [localSubmission, setLocalSubmission] = useState<{
    roundId: string;
    submission: RoundSubmission;
  } | null>(null);
  const [battleHistory, setBattleHistory] = useState<CompletedBattleRecord[]>(
    [],
  );
  const [selectedBattleId, setSelectedBattleId] = useState<string | null>(null);
  const savedMatchIdsRef = useRef<Set<string>>(new Set());
  const [isOnline, setIsOnline] = useState(() =>
    typeof navigator !== "undefined" ? navigator.onLine : true,
  );
  const socketRef = useRef<RoomSocketClient | null>(null);

  // Load Battle History from IndexedDB on mount
  useEffect(() => {
    let active = true;
    listCompletedBattles().then((rows) => {
      if (!active) return;
      for (const r of rows) savedMatchIdsRef.current.add(r.matchId);
      setBattleHistory(rows);
    });
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    const onOnline = () => setIsOnline(true);
    const onOffline = () => setIsOnline(false);
    window.addEventListener("online", onOnline);
    window.addEventListener("offline", onOffline);
    return () => {
      window.removeEventListener("online", onOnline);
      window.removeEventListener("offline", onOffline);
    };
  }, []);

  useEffect(() => {
    onActiveChange?.(timerActive);
  }, [timerActive, onActiveChange]);

  useEffect(() => {
    if (initialRoomCode) {
      setJoinCode(initialRoomCode.toUpperCase());
      setViewTab("battle");
    }
  }, [initialRoomCode]);

  // Auto-reconnect to stored room session on reload
  useEffect(() => {
    if (creds || !apiBaseUrl) return;
    const targetCode = initialRoomCode?.toUpperCase() ?? loadLastRoomCode();
    if (!targetCode) return;
    const saved = loadCredentials(targetCode);
    if (!saved) return;

    let cancelled = false;
    joinRoomHttp(targetCode, saved.nickname, saved.participantToken)
      .then((res) => {
        if (cancelled) return;
        const nextCreds: RoomCredentials = {
          roomCode: res.roomCode,
          participantId: res.participantId,
          participantToken: res.participantToken,
          nickname: saved.nickname,
        };
        saveCredentials(nextCreds);
        setCreds(nextCreds);
        setRoomState(res.state);
      })
      .catch(() => {
        if (!cancelled) {
          clearCredentials(targetCode);
        }
      });

    return () => {
      cancelled = true;
    };
  }, [apiBaseUrl, creds, initialRoomCode]);

  // Manage WebSocket lifecycle when creds are active
  useEffect(() => {
    if (!creds) {
      socketRef.current?.dispose();
      socketRef.current = null;
      setStatus("disconnected");
      return;
    }

    const client = new RoomSocketClient(creds, {
      onState: (next) => {
        setRoomState(next);
        setRoomError(null);
        try {
          const rawPending = sessionStorage.getItem("aperm-battle-pending-sub-v1");
          if (rawPending) {
            const pending = JSON.parse(rawPending) as {
              roomCode: string;
              participantId: string;
              roundId: string;
              durationMs: number;
              penalty: Penalty;
              inspectionPenalty: Penalty;
            };
            const sameRoom =
              pending.roomCode === next.roomCode &&
              pending.participantId === creds.participantId;
            if (!sameRoom || (next.currentRound && next.currentRound.roundId !== pending.roundId) || next.phase === "round_complete" || next.phase === "match_complete" || next.phase === "closed") {
              sessionStorage.removeItem("aperm-battle-pending-sub-v1");
            } else if (next.currentRound && next.currentRound.roundId === pending.roundId) {
              if (next.currentRound.submissions?.[creds.participantId]) {
                sessionStorage.removeItem("aperm-battle-pending-sub-v1");
              } else if (next.phase === "solving" || next.phase === "awaiting_results") {
                client.send({
                  type: "submit_result",
                  roundId: pending.roundId,
                  durationMs: pending.durationMs,
                  penalty: pending.penalty,
                  inspectionPenalty: pending.inspectionPenalty,
                });
              }
            }
          }
        } catch {
          // ignore storage errors
        }
      },
      onStatus: (nextStatus) => {
        setStatus(nextStatus);
      },
      onError: (_code, message) => {
        setRoomError(message);
      },
      onClockOffset: (offset) => {
        setClockOffsetMs(offset);
      },
    });
    socketRef.current = client;
    client.connect();

    return () => {
      client.dispose();
      if (socketRef.current === client) {
        socketRef.current = null;
      }
    };
  }, [creds]);

  // Automatically persist authoritative completed battles once per matchId
  useEffect(() => {
    if (!roomState || !creds || roomState.phase !== "match_complete") return;
    if (savedMatchIdsRef.current.has(roomState.matchId)) return;

    const record = buildCompletedBattleRecord(roomState, creds.participantId);
    if (!record) return;

    savedMatchIdsRef.current.add(record.matchId);
    void saveCompletedBattle(record).then(() => {
      setBattleHistory((prev) => {
        if (prev.some((b) => b.matchId === record.matchId)) return prev;
        return [record, ...prev];
      });
    });
  }, [roomState, creds]);

  // Ticker ONLY when opponent is genuinely disconnected (for grace countdown)
  const opponentDisconnectedAt = useMemo(() => {
    if (!roomState || !creds) return null;
    const opp = roomState.players.find((p) => p.id !== creds.participantId);
    return opp && !opp.connected ? opp.disconnectedAt : null;
  }, [roomState, creds]);

  useEffect(() => {
    if (opponentDisconnectedAt === null) return;
    setNowMs(Date.now());
    const id = window.setInterval(() => setNowMs(Date.now()), 1000);
    return () => window.clearInterval(id);
  }, [opponentDisconnectedAt]);

  const handleCreateRoom = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);
    const trimmed = nickname.trim();
    if (!trimmed) {
      setFormError("Enter a nickname before creating a battle.");
      return;
    }
    setBusy(true);
    try {
      saveNickname(trimmed);
      const res = await createRoomHttp(trimmed, selectedEvent);
      const nextCreds: RoomCredentials = {
        roomCode: res.roomCode,
        participantId: res.participantId,
        participantToken: res.participantToken,
        nickname: trimmed,
      };
      saveCredentials(nextCreds);
      setCreds(nextCreds);
      setRoomState(res.state);
      onClearRoomParam?.();
    } catch (err) {
      setFormError(
        err instanceof MultiplayerApiError
          ? err.message
          : "Could not create battle.",
      );
    } finally {
      setBusy(false);
    }
  };

  const handleJoinRoom = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);
    const trimmed = nickname.trim();
    const cleanCode = joinCode.trim().toUpperCase();
    if (!trimmed) {
      setFormError("Enter a nickname before joining a battle.");
      return;
    }
    if (!/^[A-Z0-9]{6}$/.test(cleanCode)) {
      setFormError("Enter a valid 6-character room code.");
      return;
    }
    setBusy(true);
    try {
      saveNickname(trimmed);
      const existing = loadCredentials(cleanCode);
      const res = await joinRoomHttp(
        cleanCode,
        trimmed,
        existing?.participantToken,
      );
      const nextCreds: RoomCredentials = {
        roomCode: res.roomCode,
        participantId: res.participantId,
        participantToken: res.participantToken,
        nickname: trimmed,
      };
      saveCredentials(nextCreds);
      setCreds(nextCreds);
      setRoomState(res.state);
      onClearRoomParam?.();
    } catch (err) {
      setFormError(
        err instanceof MultiplayerApiError
          ? err.message
          : "Could not join battle.",
      );
    } finally {
      setBusy(false);
    }
  };

  const handleLeaveRoom = () => {
    if (timerActive) return;
    socketRef.current?.send({ type: "leave_room" });
    if (creds) {
      clearCredentials(creds.roomCode);
    }
    socketRef.current?.dispose();
    socketRef.current = null;
    setCreds(null);
    setRoomState(null);
    setRoomError(null);
    setLocalSubmission(null);
    onClearRoomParam?.();
  };

  const handleCopyInvite = async () => {
    if (!roomState) return;
    const url = `${window.location.origin}${window.location.pathname}?room=${roomState.roomCode}`;
    try {
      await navigator.clipboard.writeText(url);
      setCopiedInvite(true);
      window.setTimeout(() => setCopiedInvite(false), 1800);
    } catch {
      setRoomError(`Share this invite link: ${url}`);
    }
  };

  const handleCopyScramble = async (scrambleText: string) => {
    try {
      await navigator.clipboard.writeText(scrambleText);
      setCopiedScramble(true);
      window.setTimeout(() => setCopiedScramble(false), 1600);
    } catch {
      // ignore
    }
  };

  const handleActivityChange = useCallback(
    (activity: "scrambling" | "inspecting" | "solving") => {
      if (!roomState?.currentRound) return;
      socketRef.current?.send({
        type: "set_activity",
        roundId: roomState.currentRound.roundId,
        activity,
      });
    },
    [roomState],
  );

  const handleSubmitResult = useCallback(
    (durationMs: number, penalty: Penalty, inspectionPenalty: Penalty) => {
      if (!roomState?.currentRound || !creds) return;
      const roundId = roomState.currentRound.roundId;
      setLocalSubmission({
        roundId,
        submission: {
          participantId: creds.participantId,
          durationMs,
          penalty,
          inspectionPenalty,
          effectiveMs: null,
          submittedAt: Date.now(),
        },
      });
      try {
        sessionStorage.setItem(
          "aperm-battle-pending-sub-v1",
          JSON.stringify({
            roomCode: roomState.roomCode,
            participantId: creds.participantId,
            roundId,
            durationMs,
            penalty,
            inspectionPenalty,
          }),
        );
      } catch {
        // ignore
      }
      socketRef.current?.send({
        type: "submit_result",
        roundId,
        durationMs,
        penalty,
        inspectionPenalty,
      });
    },
    [roomState, creds],
  );

  const handleUpdatePenalty = useCallback(
    (nextPenalty: Penalty) => {
      if (!roomState?.currentRound || !creds) return;
      const roundId = roomState.currentRound.roundId;
      const currentSub =
        roomState.currentRound.submissions?.[creds.participantId] ??
        (localSubmission?.roundId === roundId ? localSubmission.submission : undefined);
      if (!currentSub) return;
      handleSubmitResult(
        currentSub.durationMs,
        nextPenalty,
        currentSub.inspectionPenalty ?? "none",
      );
    },
    [roomState, creds, localSubmission, handleSubmitResult],
  );

  const youId = creds?.participantId ?? "";
  const you = useMemo(
    () => roomState?.players.find((p) => p.id === youId),
    [roomState, youId],
  );
  const opponent = useMemo(
    () => roomState?.players.find((p) => p.id !== youId),
    [roomState, youId],
  );
  const isHost = Boolean(you?.isHost);

  const disconnectNotice = useMemo(() => {
    if (!opponent || opponent.connected || !roomState || roomState.phase === "closed") {
      return null;
    }
    const serverNow = nowMs + clockOffsetMs;
    const elapsedDisconnectedMs =
      opponent.disconnectedAt !== null
        ? Math.max(0, serverNow - opponent.disconnectedAt)
        : 0;
    const forfeitRemainingSec =
      roomState.forfeitAvailableAt !== null
        ? Math.max(0, Math.ceil((roomState.forfeitAvailableAt - serverNow) / 1000))
        : null;

    if (elapsedDisconnectedMs < 5000) {
      return {
        text: `${opponent.nickname} reconnecting…`,
        canClaimForfeit: false,
      };
    }
    if (forfeitRemainingSec !== null && forfeitRemainingSec > 0) {
      return {
        text: `${opponent.nickname} may have disconnected · Forfeit available in ${forfeitRemainingSec}s`,
        canClaimForfeit: false,
      };
    }
    return {
      text: `${opponent.nickname} disconnected`,
      canClaimForfeit: true,
    };
  }, [opponent, roomState, nowMs, clockOffsetMs]);

  const battleStats = useMemo(
    () => computeBattleStats(battleHistory),
    [battleHistory],
  );
  const selectedBattle = useMemo(
    () => battleHistory.find((b) => b.matchId === selectedBattleId) ?? null,
    [battleHistory, selectedBattleId],
  );

  // Entry & Battle History view when not in an active room
  if (!roomState || !creds) {
    const backendUnavailable = !apiBaseUrl || !isOnline;
    return (
      <section className="battle-page" aria-label="Battle">
        <header className="battle-header">
          <div className="battle-header-main">
            <div className="battle-title-row">
              <Swords size={20} strokeWidth={1.75} aria-hidden="true" />
              <h1>Battle</h1>
            </div>
            <p className="battle-subtitle">
              1v1 Best-of-Five head-to-head solves with shared scrambles and independent timing.
            </p>
          </div>
          <div className="battle-tabs" role="tablist" aria-label="Battle sections">
            <button
              type="button"
              role="tab"
              aria-selected={viewTab === "battle"}
              className={`battle-tab ${viewTab === "battle" ? "active" : ""}`}
              onClick={() => setViewTab("battle")}
              data-testid="battle-tab-play"
            >
              <Swords size={14} />
              <span>Battle</span>
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={viewTab === "history"}
              className={`battle-tab ${viewTab === "history" ? "active" : ""}`}
              onClick={() => setViewTab("history")}
              data-testid="battle-tab-history"
            >
              <HistoryIcon size={14} />
              <span>History</span>
              {battleHistory.length > 0 && (
                <span className="battle-tab-count tabular-nums">
                  {battleHistory.length}
                </span>
              )}
            </button>
          </div>
        </header>

        {viewTab === "history" ? (
          <div className="battle-history-view" data-testid="battle-history-view">
            <div className="battle-stats-strip">
              <div className="battle-stat-cell">
                <span className="battle-stat-label">Battles</span>
                <strong className="battle-stat-val tabular-nums" data-testid="battle-stat-total">
                  {battleStats.total}
                </strong>
              </div>
              <div className="battle-stat-cell">
                <span className="battle-stat-label">Wins</span>
                <strong className="battle-stat-val tabular-nums" data-testid="battle-stat-wins">
                  {battleStats.wins}
                </strong>
              </div>
              <div className="battle-stat-cell">
                <span className="battle-stat-label">Losses</span>
                <strong className="battle-stat-val tabular-nums" data-testid="battle-stat-losses">
                  {battleStats.losses}
                </strong>
              </div>
              <div className="battle-stat-cell">
                <span className="battle-stat-label">Win Rate</span>
                <strong className="battle-stat-val tabular-nums">
                  {battleStats.winRate}%
                </strong>
              </div>
              <div className="battle-stat-cell">
                <span className="battle-stat-label">Streak</span>
                <strong className="battle-stat-val tabular-nums">
                  {battleStats.currentWinStreak}
                </strong>
              </div>
              <div className="battle-stat-cell">
                <span className="battle-stat-label">Best Streak</span>
                <strong className="battle-stat-val tabular-nums">
                  {battleStats.bestWinStreak}
                </strong>
              </div>
            </div>

            {selectedBattle ? (
              <div className="battle-detail-panel" data-testid="battle-history-detail">
                <div className="battle-detail-top">
                  <button
                    type="button"
                    className="battle-ghost-btn"
                    onClick={() => setSelectedBattleId(null)}
                  >
                    <ArrowLeft size={14} />
                    <span>All Battles</span>
                  </button>
                  <span className={`battle-outcome-pill outcome-${selectedBattle.outcome}`}>
                    {selectedBattle.outcome === "win"
                      ? "Victory"
                      : selectedBattle.outcome === "loss"
                        ? "Defeat"
                        : "Tie"}
                  </span>
                </div>
                <div className="battle-detail-summary">
                  <div>
                    <h2>
                      {selectedBattle.yourNickname} vs {selectedBattle.opponentNickname}
                    </h2>
                    <p>
                      {getPuzzle(selectedBattle.eventId).name} ·{" "}
                      {new Date(selectedBattle.completedAt).toLocaleString([], {
                        month: "short",
                        day: "numeric",
                        hour: "2-digit",
                        minute: "2-digit",
                      })}
                      {selectedBattle.forfeited ? " · Forfeit" : ""}
                    </p>
                  </div>
                  <div className="battle-detail-score tabular-nums">
                    {selectedBattle.yourScore} – {selectedBattle.opponentScore}
                  </div>
                </div>
                <div className="battle-detail-rounds">
                  {selectedBattle.rounds.map((r) => {
                    const yours = getRecordedRoundDisplay(r.yourDurationMs, r.yourPenalty);
                    const opp = getRecordedRoundDisplay(r.opponentDurationMs, r.opponentPenalty);
                    return (
                      <div key={r.roundId} className="battle-detail-round-row">
                        <div className="battle-detail-round-head">
                          <span className="battle-round-num">Round {r.roundNumber}</span>
                          <span className="battle-round-win-tag">
                            {r.winner === "tie"
                              ? "Tie"
                              : r.winner === "you"
                                ? "Won"
                                : "Lost"}
                          </span>
                        </div>
                        <div className="battle-detail-round-times">
                          <span className={`tabular-nums ${yours.penaltyClass}`}>
                            You: <strong>{yours.label}</strong>
                          </span>
                          <span className={`tabular-nums ${opp.penaltyClass}`}>
                            {selectedBattle.opponentNickname}: <strong>{opp.label}</strong>
                          </span>
                        </div>
                        <p className="battle-detail-round-scramble">{r.scramble}</p>
                      </div>
                    );
                  })}
                </div>
              </div>
            ) : battleHistory.length === 0 ? (
              <div className="battle-empty-history">
                <Trophy size={24} strokeWidth={1.5} aria-hidden="true" />
                <h2>No completed battles yet</h2>
                <p>
                  Finish a Best-of-Five battle to record your win/loss stats and round-by-round times.
                </p>
              </div>
            ) : (
              <div className="battle-history-list" data-testid="battle-history-list">
                {battleHistory.map((item) => {
                  const puzzle = getPuzzle(item.eventId);
                  return (
                    <button
                      key={item.matchId}
                      type="button"
                      className="battle-history-row"
                      onClick={() => setSelectedBattleId(item.matchId)}
                      data-testid="battle-history-item"
                    >
                      <div className="battle-history-left">
                        <span className={`battle-outcome-pill outcome-${item.outcome}`}>
                          {item.outcome === "win"
                            ? "Won"
                            : item.outcome === "loss"
                              ? "Lost"
                              : "Tie"}
                        </span>
                        <div className="battle-history-meta">
                          <strong>vs {item.opponentNickname}</strong>
                          <span>
                            {puzzle.name} ·{" "}
                            {new Date(item.completedAt).toLocaleDateString([], {
                              month: "short",
                              day: "numeric",
                            })}
                          </span>
                        </div>
                      </div>
                      <div className="battle-history-score tabular-nums">
                        {item.yourScore} – {item.opponentScore}
                      </div>
                    </button>
                  );
                })}
              </div>
            )}
          </div>
        ) : (
          <>
            {backendUnavailable && (
              <div className="battle-banner battle-banner-warning" role="status">
                <WifiOff size={16} aria-hidden="true" />
                <span>
                  {!isOnline
                    ? "You appear to be offline. Solo Timer, Analytics, Algorithms, and Practice remain available offline."
                    : "Battle server URL is not configured in this build. Solo features remain fully functional."}
                </span>
              </div>
            )}

            {formError && (
              <div className="battle-banner battle-banner-error" role="alert">
                <span>{formError}</span>
              </div>
            )}

            <div className="battle-nickname-bar">
              <label className="battle-field">
                <span className="battle-field-label">Your Name</span>
                <input
                  type="text"
                  className="battle-input"
                  maxLength={24}
                  placeholder="Enter display name"
                  value={nickname}
                  onChange={(e) => setNickname(e.target.value)}
                  data-testid="mp-nickname-input"
                />
              </label>
            </div>

            <div className="battle-entry-grid">
              <form className="battle-entry-panel" onSubmit={handleCreateRoom}>
                <div className="battle-panel-head">
                  <h2>Create Battle</h2>
                  <p>Start a private Best-of-Five room and invite a friend.</p>
                </div>
                <label className="battle-field">
                  <span className="battle-field-label">Puzzle</span>
                  <select
                    className="battle-select"
                    value={selectedEvent}
                    onChange={(e) => setSelectedEvent(e.target.value as EventId)}
                    data-testid="mp-create-event"
                  >
                    {PUZZLES.map((p) => (
                      <option key={p.id} value={p.id}>
                        {p.name}
                      </option>
                    ))}
                  </select>
                </label>
                <button
                  type="submit"
                  className="battle-primary-btn"
                  disabled={busy || !apiBaseUrl}
                  data-testid="mp-create-btn"
                >
                  {busy ? "Creating…" : "Create Battle"}
                </button>
              </form>

              <form className="battle-entry-panel" onSubmit={handleJoinRoom}>
                <div className="battle-panel-head">
                  <h2>Join Battle</h2>
                  <p>Enter a 6-character battle code or open an invite link.</p>
                </div>
                <label className="battle-field">
                  <span className="battle-field-label">Battle Code</span>
                  <input
                    type="text"
                    className="battle-input battle-code-input"
                    maxLength={6}
                    placeholder="ABC123"
                    value={joinCode}
                    onChange={(e) =>
                      setJoinCode(
                        e.target.value.toUpperCase().replace(/[^A-Z0-9]/g, ""),
                      )
                    }
                    data-testid="mp-join-code-input"
                  />
                </label>
                <button
                  type="submit"
                  className="battle-secondary-btn"
                  disabled={busy || !apiBaseUrl}
                  data-testid="mp-join-btn"
                >
                  {busy ? "Joining…" : "Join Battle"}
                </button>
              </form>
            </div>
          </>
        )}
      </section>
    );
  }

  const puzzle = getPuzzle(roomState.eventId);
  const currentRound = roomState.currentRound;
  const submittedIds = currentRound?.submittedIds ?? [];
  const yourSubmission =
    currentRound?.submissions?.[youId] ??
    (localSubmission &&
    currentRound &&
    localSubmission.roundId === currentRound.roundId
      ? localSubmission.submission
      : undefined);
  const matchNumber = roomState.matchHistory.length + 1;
  const allRoundsForMatch = [
    ...roomState.pastRounds,
    ...(currentRound && roomState.phase === "round_complete"
      ? [currentRound]
      : []),
  ];
  const isActiveRace =
    roomState.phase === "solving" || roomState.phase === "awaiting_results";

  return (
    <section className="battle-page battle-room-page" aria-label="Battle Room">
      <header className="battle-room-topbar">
        <div className="battle-room-meta">
          <div className="battle-room-code-badge" data-testid="mp-room-code">
            <span>Battle</span>
            <strong>{roomState.roomCode}</strong>
          </div>
          <button
            type="button"
            className="battle-icon-btn"
            onClick={handleCopyInvite}
            data-testid="mp-copy-invite"
          >
            {copiedInvite ? <Check size={14} /> : <Copy size={14} />}
            <span>{copiedInvite ? "Copied" : "Invite"}</span>
          </button>
          <span className="battle-event-pill">{puzzle.name}</span>
        </div>
        <div className="battle-room-actions">
          <span
            className={`battle-status-pill battle-status-${status}`}
            data-testid="mp-connection-status"
          >
            {status === "connected" ? (
              <Wifi size={13} />
            ) : (
              <WifiOff size={13} />
            )}
            <span>
              {status === "connected"
                ? "Live"
                : status === "reconnecting"
                  ? "Reconnecting…"
                  : status === "offline"
                    ? "Offline"
                    : "Connecting…"}
            </span>
          </span>
          <button
            type="button"
            className="battle-ghost-btn"
            disabled={timerActive}
            onClick={handleLeaveRoom}
            data-testid="mp-leave-btn"
          >
            <LogOut size={14} />
            <span>Leave</span>
          </button>
        </div>
      </header>

      {roomError && (
        <div className="battle-banner battle-banner-error" role="alert">
          <span>{roomError}</span>
        </div>
      )}

      {disconnectNotice && (
        <div
          className="battle-banner battle-banner-warning"
          role="status"
          data-testid="battle-disconnect-banner"
        >
          <span>{disconnectNotice.text}</span>
          {disconnectNotice.canClaimForfeit && (
            <button
              type="button"
              className="battle-inline-btn"
              onClick={() => socketRef.current?.send({ type: "claim_forfeit" })}
              data-testid="mp-claim-forfeit"
            >
              Claim Forfeit
            </button>
          )}
        </div>
      )}

      {/* Compact Secondary Scoreboard */}
      <div className="battle-scoreboard" data-testid="mp-scoreboard">
        <div className="battle-player-slot">
          <div className="battle-player-row">
            <span className="battle-player-name">
              {you?.nickname ?? creds.nickname}
              <span className="battle-you-tag">You</span>
            </span>
          </div>
          <div
            className="battle-win-pips"
            aria-label={`Your wins: ${you?.score ?? 0} of ${roomState.targetWins}`}
          >
            {[0, 1, 2].map((i) => (
              <span
                key={i}
                className={`battle-win-pip ${(you?.score ?? 0) > i ? "filled" : ""}`}
              />
            ))}
          </div>
        </div>

        <div className="battle-score-center">
          <span className="battle-match-label">
            {currentRound
              ? `Round ${currentRound.roundNumber} · Bo5`
              : `Match #${matchNumber} · Bo5`}
          </span>
          <div className="battle-score-numbers tabular-nums">
            <span data-testid="mp-your-wins">{you?.score ?? 0}</span>
            <span className="battle-score-sep">–</span>
            <span data-testid="mp-opponent-wins">{opponent?.score ?? 0}</span>
          </div>
        </div>

        <div className="battle-player-slot battle-player-opponent">
          <div className="battle-player-row">
            <span className="battle-player-name">
              {opponent ? opponent.nickname : "Waiting for opponent…"}
            </span>
            <span
              className={`battle-opponent-pill activity-${opponent?.activity ?? "idle"}`}
              data-testid="mp-opponent-status"
            >
              {getOpponentActivityText(opponent, roomState.phase, submittedIds)}
            </span>
          </div>
          <div
            className="battle-win-pips"
            aria-label={`Opponent wins: ${opponent?.score ?? 0} of ${roomState.targetWins}`}
          >
            {[0, 1, 2].map((i) => (
              <span
                key={i}
                className={`battle-win-pip ${(opponent?.score ?? 0) > i ? "filled" : ""}`}
              />
            ))}
          </div>
        </div>
      </div>

      {/* Room Closed */}
      {roomState.phase === "closed" && (
        <div className="battle-stage" data-testid="mp-closed-stage">
          <h2>Battle Closed</h2>
          <p>{roomState.closedReason ?? "This battle room is no longer active."}</p>
          <button
            type="button"
            className="battle-primary-btn"
            onClick={handleLeaveRoom}
          >
            Back to Battle
          </button>
        </div>
      )}

      {/* Lobby */}
      {roomState.phase === "lobby" && (
        <div className="battle-stage battle-lobby-stage" data-testid="mp-lobby-stage">
          <div className="battle-lobby-info">
            <Users size={22} strokeWidth={1.6} aria-hidden="true" />
            <div>
              <h2>
                {roomState.players.length < 2
                  ? "Waiting for Opponent"
                  : "Ready to Battle"}
              </h2>
              <p>
                {roomState.players.length < 2
                  ? `Share battle code ${roomState.roomCode} or copy the invite link.`
                  : isHost
                    ? "Choose the puzzle and start when you are both ready."
                    : "Host will start the battle shortly."}
              </p>
            </div>
          </div>

          <div className="battle-lobby-controls">
            <label className="battle-field">
              <span className="battle-field-label">Puzzle</span>
              <select
                className="battle-select"
                value={roomState.eventId}
                disabled={!isHost}
                onChange={(e) =>
                  socketRef.current?.send({
                    type: "set_event",
                    eventId: e.target.value as EventId,
                  })
                }
                data-testid="mp-lobby-event"
              >
                {PUZZLES.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.name}
                  </option>
                ))}
              </select>
            </label>

            {isHost && (
              <button
                type="button"
                className="battle-primary-btn"
                disabled={roomState.players.length < 2}
                onClick={() => socketRef.current?.send({ type: "start_match" })}
                data-testid="mp-start-match-btn"
              >
                Start Battle
              </button>
            )}
          </div>
        </div>
      )}

      {/* Independent Active Race Stage */}
      {isActiveRace && currentRound && (
        <div className="battle-race-stage" data-testid="mp-solving-stage">
          <div className="battle-scramble-header">
            <div className="battle-scramble-main">
              <ScrambleDisplay
                value={currentRound.scramble}
                eventId={roomState.eventId}
                variant="battle"
                textTestId="mp-scramble-text"
                headerLeft={
                  <span className="battle-round-tag">
                    Round {currentRound.roundNumber} · {puzzle.name}
                  </span>
                }
                actions={
                  <div className="battle-scramble-actions">
                    <button
                      type="button"
                      className="battle-icon-btn"
                      onClick={() => void handleCopyScramble(currentRound.scramble)}
                      aria-label={copiedScramble ? "Scramble copied" : "Copy scramble"}
                    >
                      {copiedScramble ? <Check size={13} /> : <Copy size={13} />}
                      <span>{copiedScramble ? "Copied" : "Copy"}</span>
                    </button>
                    <button
                      type="button"
                      className="battle-icon-btn battle-preview-toggle"
                      onClick={() => setShowMobilePreview((v) => !v)}
                      aria-expanded={showMobilePreview}
                    >
                      {showMobilePreview ? <EyeOff size={13} /> : <Eye size={13} />}
                      <span>Preview</span>
                    </button>
                  </div>
                }
              />
            </div>

            <div
              className={`battle-compact-preview ${showMobilePreview ? "open" : ""}`}
              data-testid="battle-compact-preview"
            >
              <ScramblePreview
                scramble={currentRound.scramble}
                eventId={roomState.eventId}
              />
            </div>
          </div>

          <div className="battle-opponent-bar">
            <span>Opponent</span>
            <strong data-testid="mp-live-opponent-status">
              {getOpponentActivityText(opponent, roomState.phase, submittedIds)}
            </strong>
          </div>

          <RaceTimer
            scramble={currentRound.scramble}
            roundId={currentRound.roundId}
            enabled={isVisible && isActiveRace}
            preferences={preferences}
            submittedResult={yourSubmission}
            onActiveChange={setTimerActive}
            onActivityChange={handleActivityChange}
            onSubmitResult={handleSubmitResult}
            onUpdatePenalty={handleUpdatePenalty}
          />
        </div>
      )}

      {/* Round Complete */}
      {roomState.phase === "round_complete" && currentRound && (
        <div className="battle-stage" data-testid="mp-round-complete-stage">
          <div className="battle-round-result-head">
            <span className="battle-round-tag">
              Round {currentRound.roundNumber} Result
            </span>
            <span className="battle-round-outcome" data-testid="mp-round-outcome">
              {currentRound.isTie
                ? "Tie Round — No Point Awarded"
                : currentRound.winnerId === youId
                  ? "You Won Round " + currentRound.roundNumber
                  : `${opponent?.nickname ?? "Opponent"} Won Round ${currentRound.roundNumber}`}
            </span>
          </div>
          {(() => {
            const yours = getSubmissionDisplay(currentRound, youId);
            const opp = opponent
              ? getSubmissionDisplay(currentRound, opponent.id)
              : { label: "—", penaltyClass: "" };
            return (
              <div className="battle-result-compare">
                <div
                  className={`battle-result-tile ${currentRound.winnerId === youId ? "winner" : ""}`}
                >
                  <span className="battle-result-who">{you?.nickname ?? "You"}</span>
                  <strong
                    className={`battle-result-time tabular-nums ${yours.penaltyClass}`}
                    data-testid="mp-your-round-time"
                  >
                    {yours.label}
                  </strong>
                </div>
                <div
                  className={`battle-result-tile ${opponent && currentRound.winnerId === opponent.id ? "winner" : ""}`}
                >
                  <span className="battle-result-who">
                    {opponent?.nickname ?? "Opponent"}
                  </span>
                  <strong
                    className={`battle-result-time tabular-nums ${opp.penaltyClass}`}
                    data-testid="mp-opponent-round-time"
                  >
                    {opp.label}
                  </strong>
                </div>
              </div>
            );
          })()}

          <div className="battle-stage-actions">
            {isHost ? (
              <button
                type="button"
                className="battle-primary-btn"
                onClick={() => socketRef.current?.send({ type: "next_round" })}
                data-testid="mp-next-round-btn"
              >
                Next Round
              </button>
            ) : (
              <span className="battle-waiting-note">
                Waiting for host to start the next round…
              </span>
            )}
          </div>
        </div>
      )}

      {/* Match Complete */}
      {roomState.phase === "match_complete" && (
        <div className="battle-stage battle-complete-stage" data-testid="mp-match-complete-stage">
          <div className="battle-trophy-row">
            <Trophy size={26} strokeWidth={1.75} aria-hidden="true" />
            <div>
              <h2>
                {roomState.matchWinnerId === youId
                  ? "Battle Victory"
                  : `${opponent?.nickname ?? "Opponent"} Wins the Battle`}
              </h2>
              <p>
                Final Score: {you?.score ?? 0} – {opponent?.score ?? 0} (Best of 5)
              </p>
            </div>
          </div>

          <div className="battle-stage-actions">
            <button
              type="button"
              className="battle-primary-btn"
              disabled={Boolean(you?.rematchApproved)}
              onClick={() =>
                socketRef.current?.send({ type: "approve_rematch" })
              }
              data-testid="mp-rematch-btn"
            >
              <RefreshCw size={14} />
              <span>
                {you?.rematchApproved ? "Rematch Requested" : "Play Again"}
              </span>
            </button>
            <span className="battle-waiting-note" data-testid="mp-rematch-status">
              {you?.rematchApproved && !opponent?.rematchApproved
                ? `Waiting for ${opponent?.nickname ?? "opponent"} to accept…`
                : !you?.rematchApproved && opponent?.rematchApproved
                  ? `${opponent.nickname} wants to play again!`
                  : "Both players must accept to start a rematch."}
            </span>
          </div>
        </div>
      )}

      {/* Current Battle Round Breakdown */}
      {allRoundsForMatch.length > 0 && (
        <div className="battle-rounds-summary">
          <h3>Battle Rounds</h3>
          <div className="battle-rounds-list">
            {allRoundsForMatch.map((round) => {
              const yours = getSubmissionDisplay(round, youId);
              const opp = opponent
                ? getSubmissionDisplay(round, opponent.id)
                : { label: "—", penaltyClass: "" };
              return (
                <div key={round.roundId} className="battle-round-row">
                  <span className="battle-round-num">R{round.roundNumber}</span>
                  <span className={`battle-round-time tabular-nums ${yours.penaltyClass}`}>
                    You: {yours.label}
                  </span>
                  <span className={`battle-round-time tabular-nums ${opp.penaltyClass}`}>
                    {opponent?.nickname ?? "Opp"}: {opp.label}
                  </span>
                  <span className="battle-round-win-tag">
                    {round.isTie
                      ? "Tie"
                      : round.winnerId === youId
                        ? "Won"
                        : "Lost"}
                  </span>
                </div>
              );
            })}
          </div>
        </div>
      )}
    </section>
  );
}

// Keep formatTime referenced cleanly if needed for future extensions
void formatTime;
