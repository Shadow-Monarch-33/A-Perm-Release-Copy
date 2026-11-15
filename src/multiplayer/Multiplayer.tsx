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
import { RaceTimer, type PendingBattleSolve } from "./RaceTimer";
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
  const [immersionDismissed, setImmersionDismissed] = useState(false);
  const [pendingSolve, setPendingSolve] = useState<PendingBattleSolve | null>(null);
  const [confirmedSubmission, setConfirmedSubmission] = useState<{
    roundId: string;
    submission: RoundSubmission;
    inspectionDnf?: boolean;
  } | null>(null);
  const [activeAttempt, setActiveAttempt] = useState<{
    roundId: string;
    phase: "inspecting" | "running";
    wallStartMs: number;
    inspectionPenalty: Penalty;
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
  const sentSubmitRoundsRef = useRef<Set<string>>(new Set());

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
    onActiveChange?.(timerActive && !immersionDismissed);
  }, [timerActive, immersionDismissed, onActiveChange]);

  const currentRoundId = roomState?.currentRound?.roundId ?? null;
  useEffect(() => {
    setImmersionDismissed(false);
  }, [currentRoundId]);

  useEffect(() => {
    if (!timerActive) setImmersionDismissed(false);
  }, [timerActive]);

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

    sentSubmitRoundsRef.current.clear();
    const client = new RoomSocketClient(creds, {
      onState: (next) => {
        setRoomState(next);
        setRoomError(null);
        const nextRoundId = next.currentRound?.roundId ?? null;
        const serverSubmitted = Boolean(
          next.currentRound &&
            (next.currentRound.submittedIds.includes(creds.participantId) ||
              (next.currentRound.finalizedIds ?? []).includes(creds.participantId)),
        );
        if (
          !nextRoundId ||
          next.phase === "match_complete" ||
          next.phase === "closed" ||
          serverSubmitted
        ) {
          if (serverSubmitted && nextRoundId) {
            try {
              const rawPending = sessionStorage.getItem("aperm-battle-pending-sub-v1");
              if (rawPending) {
                const pending = JSON.parse(rawPending) as {
                  roomCode: string;
                  participantId: string;
                  roundId: string;
                  durationMs: number;
                  inspectionPenalty: Penalty;
                  chosenPenalty?: Penalty;
                  inspectionDnf?: boolean;
                };
                if (
                  pending.roomCode === next.roomCode &&
                  pending.participantId === creds.participantId &&
                  pending.roundId === nextRoundId &&
                  pending.chosenPenalty
                ) {
                  const confirmed = {
                    roundId: pending.roundId,
                    inspectionDnf: Boolean(pending.inspectionDnf),
                    submission: {
                      participantId: creds.participantId,
                      durationMs: pending.durationMs,
                      penalty: pending.chosenPenalty,
                      inspectionPenalty: pending.inspectionPenalty,
                      effectiveMs: null,
                      submittedAt: Date.now(),
                      finalized: true,
                    },
                  };
                  setConfirmedSubmission(confirmed);
                  sessionStorage.setItem(
                    "aperm-battle-confirmed-sub-v1",
                    JSON.stringify({
                      roomCode: next.roomCode,
                      participantId: creds.participantId,
                      ...confirmed,
                    }),
                  );
                }
              } else {
                const rawConfirmed = sessionStorage.getItem("aperm-battle-confirmed-sub-v1");
                if (rawConfirmed) {
                  const stored = JSON.parse(rawConfirmed) as {
                    roomCode: string;
                    participantId: string;
                    roundId: string;
                    inspectionDnf?: boolean;
                    submission: RoundSubmission;
                  };
                  if (
                    stored.roomCode === next.roomCode &&
                    stored.participantId === creds.participantId &&
                    stored.roundId === nextRoundId
                  ) {
                    setConfirmedSubmission({
                      roundId: stored.roundId,
                      inspectionDnf: stored.inspectionDnf,
                      submission: stored.submission,
                    });
                  }
                }
              }
            } catch {
              // ignore
            }
          } else {
            setConfirmedSubmission((prev) =>
              prev && prev.roundId === nextRoundId ? prev : null,
            );
            try {
              sessionStorage.removeItem("aperm-battle-confirmed-sub-v1");
            } catch {
              // ignore
            }
          }
          setPendingSolve((prev) =>
            prev && prev.roundId === nextRoundId && !serverSubmitted ? prev : null,
          );
          if (serverSubmitted || next.phase === "match_complete" || next.phase === "closed") {
            setActiveAttempt(null);
            try {
              sessionStorage.removeItem("aperm-battle-pending-sub-v1");
              sessionStorage.removeItem("aperm-battle-active-attempt-v1");
            } catch {
              // ignore
            }
          }
          return;
        }

        try {
          const rawPending = sessionStorage.getItem("aperm-battle-pending-sub-v1");
          if (rawPending) {
            const pending = JSON.parse(rawPending) as {
              roomCode: string;
              participantId: string;
              roundId: string;
              durationMs: number;
              inspectionPenalty: Penalty;
              chosenPenalty?: Penalty;
              submitting?: boolean;
              inspectionDnf?: boolean;
            };
            const sameRound =
              pending.roomCode === next.roomCode &&
              pending.participantId === creds.participantId &&
              pending.roundId === nextRoundId;
            if (!sameRound) {
              sessionStorage.removeItem("aperm-battle-pending-sub-v1");
            } else {
              sessionStorage.removeItem("aperm-battle-active-attempt-v1");
              setActiveAttempt(null);
              if (pending.inspectionDnf) {
                setConfirmedSubmission({
                  roundId: pending.roundId,
                  inspectionDnf: true,
                  submission: {
                    participantId: creds.participantId,
                    durationMs: 0,
                    penalty: "dnf",
                    inspectionPenalty: "dnf",
                    effectiveMs: null,
                    submittedAt: Date.now(),
                    finalized: true,
                  },
                });
                if (!sentSubmitRoundsRef.current.has(pending.roundId)) {
                  sentSubmitRoundsRef.current.add(pending.roundId);
                  client.send({
                    type: "submit_result",
                    roundId: pending.roundId,
                    durationMs: 0,
                    penalty: "dnf",
                    inspectionPenalty: "dnf",
                  });
                }
              } else {
                setPendingSolve((prev) =>
                  prev && prev.roundId === pending.roundId
                    ? prev
                    : {
                        roundId: pending.roundId,
                        durationMs: pending.durationMs,
                        inspectionPenalty: pending.inspectionPenalty,
                        submitting: Boolean(pending.submitting && pending.chosenPenalty),
                        chosenPenalty: pending.chosenPenalty,
                        error: null,
                      },
                );
                if (
                  pending.submitting &&
                  pending.chosenPenalty &&
                  !sentSubmitRoundsRef.current.has(pending.roundId)
                ) {
                  sentSubmitRoundsRef.current.add(pending.roundId);
                  client.send({
                    type: "submit_result",
                    roundId: pending.roundId,
                    durationMs: pending.durationMs,
                    penalty: pending.chosenPenalty,
                    inspectionPenalty: pending.inspectionPenalty,
                  });
                }
              }
              return;
            }
          }

          const rawAttempt = sessionStorage.getItem("aperm-battle-active-attempt-v1");
          if (rawAttempt) {
            const attempt = JSON.parse(rawAttempt) as {
              roomCode: string;
              participantId: string;
              roundId: string;
              phase: "inspecting" | "running";
              wallStartMs: number;
              inspectionPenalty: Penalty;
            };
            const sameRound =
              attempt.roomCode === next.roomCode &&
              attempt.participantId === creds.participantId &&
              attempt.roundId === nextRoundId;
            if (!sameRound) {
              sessionStorage.removeItem("aperm-battle-active-attempt-v1");
            } else {
              setActiveAttempt((prev) =>
                prev && prev.roundId === attempt.roundId
                  ? prev
                  : {
                      roundId: attempt.roundId,
                      phase: attempt.phase,
                      wallStartMs: attempt.wallStartMs,
                      inspectionPenalty: attempt.inspectionPenalty,
                    },
              );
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
        setPendingSolve((prev) => {
          if (prev && prev.submitting) {
            sentSubmitRoundsRef.current.delete(prev.roundId);
            return { ...prev, submitting: false, error: message };
          }
          return prev;
        });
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
    setPendingSolve(null);
    setConfirmedSubmission(null);
    setActiveAttempt(null);
    try {
      sessionStorage.removeItem("aperm-battle-pending-sub-v1");
      sessionStorage.removeItem("aperm-battle-active-attempt-v1");
    } catch {
      // ignore
    }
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

  const handleAttemptStart = useCallback(
    (
      phase: "inspecting" | "running",
      wallStartMs: number,
      inspectionPenalty: Penalty,
    ) => {
      if (!roomState?.currentRound || !creds) return;
      const roundId = roomState.currentRound.roundId;
      setActiveAttempt({ roundId, phase, wallStartMs, inspectionPenalty });
      try {
        sessionStorage.setItem(
          "aperm-battle-active-attempt-v1",
          JSON.stringify({
            roomCode: roomState.roomCode,
            participantId: creds.participantId,
            roundId,
            phase,
            wallStartMs,
            inspectionPenalty,
          }),
        );
      } catch {
        // ignore
      }
    },
    [roomState, creds],
  );

  const handleSolveStopped = useCallback(
    (durationMs: number, inspectionPenalty: Penalty) => {
      if (!roomState?.currentRound || !creds) return;
      const roundId = roomState.currentRound.roundId;
      setImmersionDismissed(false);
      setActiveAttempt(null);
      try {
        sessionStorage.removeItem("aperm-battle-active-attempt-v1");
      } catch {
        // ignore
      }

      if (inspectionPenalty === "dnf") {
        // Mandatory inspection DNF (>17s): immediately record and finalize as DNF
        setConfirmedSubmission({
          roundId,
          inspectionDnf: true,
          submission: {
            participantId: creds.participantId,
            durationMs: 0,
            penalty: "dnf",
            inspectionPenalty: "dnf",
            effectiveMs: null,
            submittedAt: Date.now(),
            finalized: true,
          },
        });
        try {
          sessionStorage.setItem(
            "aperm-battle-pending-sub-v1",
            JSON.stringify({
              roomCode: roomState.roomCode,
              participantId: creds.participantId,
              roundId,
              durationMs: 0,
              inspectionPenalty: "dnf",
              chosenPenalty: "dnf",
              submitting: true,
              inspectionDnf: true,
            }),
          );
        } catch {
          // ignore
        }
        sentSubmitRoundsRef.current.add(roundId);
        socketRef.current?.send({
          type: "submit_result",
          roundId,
          durationMs: 0,
          penalty: "dnf",
          inspectionPenalty: "dnf",
        });
        return;
      }

      setPendingSolve({
        roundId,
        durationMs,
        inspectionPenalty,
        submitting: false,
        error: null,
      });
      try {
        sessionStorage.setItem(
          "aperm-battle-pending-sub-v1",
          JSON.stringify({
            roomCode: roomState.roomCode,
            participantId: creds.participantId,
            roundId,
            durationMs,
            inspectionPenalty,
            submitting: false,
          }),
        );
      } catch {
        // ignore
      }
    },
    [roomState, creds],
  );

  const handleSelectFinalPenalty = useCallback(
    (chosenPenalty: Penalty) => {
      if (!roomState?.currentRound || !creds || !pendingSolve) return;
      if (pendingSolve.roundId !== roomState.currentRound.roundId) return;
      if (pendingSolve.submitting) return;

      const roundId = roomState.currentRound.roundId;
      const nextPending: PendingBattleSolve = {
        ...pendingSolve,
        chosenPenalty,
        submitting: true,
        error: null,
      };
      setPendingSolve(nextPending);
      try {
        sessionStorage.setItem(
          "aperm-battle-pending-sub-v1",
          JSON.stringify({
            roomCode: roomState.roomCode,
            participantId: creds.participantId,
            roundId,
            durationMs: pendingSolve.durationMs,
            inspectionPenalty: pendingSolve.inspectionPenalty,
            chosenPenalty,
            submitting: true,
          }),
        );
      } catch {
        // ignore
      }
      sentSubmitRoundsRef.current.add(roundId);
      socketRef.current?.send({
        type: "submit_result",
        roundId,
        durationMs: pendingSolve.durationMs,
        penalty: chosenPenalty,
        inspectionPenalty: pendingSolve.inspectionPenalty,
      });
    },
    [roomState, creds, pendingSolve],
  );

  const handleEscapePress = useCallback(() => {
    setImmersionDismissed(true);
    if (typeof document !== "undefined" && document.fullscreenElement) {
      void document.exitFullscreen().catch(() => {});
    }
  }, []);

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
  const finalizedIds = currentRound?.finalizedIds ?? [];
  const yourSubmission =
    currentRound?.submissions?.[youId] ??
    (confirmedSubmission &&
    currentRound &&
    confirmedSubmission.roundId === currentRound.roundId
      ? confirmedSubmission.submission
      : undefined);
  const activePendingSolve =
    pendingSolve && currentRound && pendingSolve.roundId === currentRound.roundId
      ? pendingSolve
      : undefined;
  const activeRestoreAttempt =
    activeAttempt && currentRound && activeAttempt.roundId === currentRound.roundId
      ? {
          phase: activeAttempt.phase,
          wallStartMs: activeAttempt.wallStartMs,
          inspectionPenalty: activeAttempt.inspectionPenalty,
        }
      : null;
  const inspectionDnfNotice = Boolean(
    confirmedSubmission &&
      currentRound &&
      confirmedSubmission.roundId === currentRound.roundId &&
      confirmedSubmission.inspectionDnf,
  );
  const matchNumber = roomState.matchHistory.length + 1;
  // roomState.pastRounds already includes the completed round once finalized;
  // deduplicate by roundId so duplicate UI rows can never occur.
  const allRoundsForMatch = Array.from(
    new Map(roomState.pastRounds.map((r) => [r.roundId, r])).values(),
  );
  const isActiveRace =
    roomState.phase === "solving" || roomState.phase === "awaiting_results";

  return (
    <section
      className="battle-page battle-room-page battle-page--arena"
      aria-label="Battle Room"
    >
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
              {getOpponentActivityText(
                opponent,
                roomState.phase,
                submittedIds,
                finalizedIds,
              )}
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
              {getOpponentActivityText(
                opponent,
                roomState.phase,
                submittedIds,
                finalizedIds,
              )}
            </strong>
          </div>

          {timerActive && immersionDismissed && (
            <div className="battle-banner battle-banner-warning" role="status">
              <span>Attempt in progress — stop your timer to record your result.</span>
            </div>
          )}

          <RaceTimer
            key={currentRound.roundId}
            scramble={currentRound.scramble}
            roundId={currentRound.roundId}
            enabled={isVisible && isActiveRace}
            preferences={preferences}
            pendingSolve={activePendingSolve}
            submittedResult={yourSubmission}
            serverSubmitted={
              submittedIds.includes(youId) || finalizedIds.includes(youId)
            }
            inspectionDnfNotice={inspectionDnfNotice}
            restoreAttempt={activeRestoreAttempt}
            onActiveChange={setTimerActive}
            onActivityChange={handleActivityChange}
            onAttemptStart={handleAttemptStart}
            onSolveStopped={handleSolveStopped}
            onSelectFinalPenalty={handleSelectFinalPenalty}
            onEscapePress={handleEscapePress}
          />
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
        <div className="battle-rounds-summary" data-testid="mp-battle-rounds">
          <div className="battle-rounds-header">
            <h3>Battle Rounds</h3>
            <span className="battle-rounds-count tabular-nums">
              {allRoundsForMatch.length} {allRoundsForMatch.length === 1 ? "round" : "rounds"}
            </span>
          </div>
          <div className="battle-rounds-table" role="table" aria-label="Battle rounds">
            {allRoundsForMatch.map((round) => {
              const yours = getSubmissionDisplay(round, youId);
              const opp = opponent
                ? getSubmissionDisplay(round, opponent.id)
                : { label: "—", penaltyClass: "" };
              const youWon = !round.isTie && round.winnerId === youId;
              const oppWon = !round.isTie && Boolean(opponent) && round.winnerId === opponent?.id;
              const outcomeText = round.isTie ? "Tie" : youWon ? "Won" : "Lost";
              const outcomeClass = round.isTie ? "tie" : youWon ? "won" : "lost";
              return (
                <div
                  key={round.roundId}
                  className="battle-round-row"
                  role="row"
                  data-testid={`mp-round-row-${round.roundNumber}`}
                >
                  <span className="battle-round-num" role="cell">
                    R{round.roundNumber}
                  </span>
                  <div className={`battle-round-cell ${youWon ? "is-winner" : ""}`} role="cell">
                    <span className="battle-round-player">{you?.nickname ?? "You"}</span>
                    <strong className={`battle-round-time tabular-nums ${yours.penaltyClass}`}>
                      {yours.label}
                    </strong>
                  </div>
                  <div className={`battle-round-cell ${oppWon ? "is-winner" : ""}`} role="cell">
                    <span className="battle-round-player">{opponent?.nickname ?? "Opponent"}</span>
                    <strong className={`battle-round-time tabular-nums ${opp.penaltyClass}`}>
                      {opp.label}
                    </strong>
                  </div>
                  <span className={`battle-round-win-tag outcome-${outcomeClass}`} role="cell">
                    {outcomeText}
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
