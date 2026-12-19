import { ChoiceOption, ChoiceSelect } from "../components/ui/ChoiceSelect";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import "./battle.css";
import {
  ArrowLeft,
  Check,
  Copy,
  History as HistoryIcon,
  LogOut,
  RefreshCw,
  Wifi,
  WifiOff,
} from "lucide-react";
import { BATTLE_EVENT_IDS, PUZZLES, getPuzzle, type EventId } from "../core/events";
import { generateCubingHandle } from "../core/pseudonym";
import type { Penalty } from "../core/penalties";
import type { Preferences } from "../data/preferences";
import {
  buildCompletedBattleRecord,
  computeBattleStats,
  listCompletedBattles,
  saveCompletedBattle,
  type CompletedBattleRecord,
} from "../data/battles";
import type { PendingBattleSolve } from "./RaceTimer";
import { BattleArena } from "./components/BattleArena";
import { BattleHistory } from "./components/BattleHistory";
import { BattleLobby } from "./components/BattleLobby";
import { BattleResults } from "./components/BattleResults";
import { getOpponentActivityText } from "./components/battleDisplay";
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
  PublicRoomState,
  RoomCredentials,
  RoundSubmission,
} from "./types";

export default function Multiplayer({
  preferences,
  backToHub,
  initialRoomCode,
  isVisible = true,
  onClearRoomParam,
  onActiveChange,
  onRoomActiveChange,
}: {
  preferences: Preferences;
  backToHub?: React.ReactNode;
  initialRoomCode?: string | null;
  isVisible?: boolean;
  onClearRoomParam?: () => void;
  onActiveChange?: (active: boolean) => void;
  onRoomActiveChange?: (joined: boolean) => void;
}) {
  const apiBaseUrl = resolveMultiplayerBaseUrl();
  const [viewTab, setViewTab] = useState<"battle" | "history">("battle");
  const [nickname, setNickname] = useState(
    () => loadSavedNickname() || generateCubingHandle(),
  );
  const [selectedEvent, setSelectedEvent] = useState<EventId>(
    preferences.currentEvent && BATTLE_EVENT_IDS.includes(preferences.currentEvent)
      ? preferences.currentEvent
      : "333",
  );
  const [joinCode, setJoinCode] = useState(
    () => initialRoomCode?.toUpperCase() ?? "",
  );
  const [pendingAction, setPendingAction] = useState<"create" | "join" | null>(null);
  const [codeError, setCodeError] = useState(false);
  const codeInput = useRef<HTMLInputElement>(null);
  const handleInput = useRef<HTMLInputElement>(null);
  const [formError, setFormError] = useState<string | null>(null);
  const [roomError, setRoomError] = useState<string | null>(null);
  const [creds, setCreds] = useState<RoomCredentials | null>(null);
  const [roomState, setRoomState] = useState<PublicRoomState | null>(null);
  useEffect(() => { onRoomActiveChange?.(!!creds); }, [creds,onRoomActiveChange]);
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

  // Load Battle History from IndexedDB on mount and refresh after backup/clear
  useEffect(() => {
    let active = true;
    const reloadBattles = () => {
      void listCompletedBattles().then((rows) => {
        if (!active) return;
        savedMatchIdsRef.current = new Set(rows.map((r) => r.matchId));
        setBattleHistory(rows);
        setSelectedBattleId((curr) =>
          curr && rows.some((r) => r.matchId === curr) ? curr : null,
        );
      });
    };
    reloadBattles();
    window.addEventListener("aperm:data-imported", reloadBattles);
    return () => {
      active = false;
      window.removeEventListener("aperm:data-imported", reloadBattles);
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
      setCodeError(false);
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
      handleInput.current?.focus();
      setFormError("Enter a handle before creating a battle.");
      return;
    }
    setPendingAction("create");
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
      setPendingAction(null);
    }
  };

  const handleJoinRoom = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);
    const trimmed = nickname.trim();
    const cleanCode = joinCode.trim().toUpperCase();
    if (!trimmed) {
      handleInput.current?.focus();
      setFormError("Enter a handle before joining a battle.");
      return;
    }
    if (!/^[A-Z0-9]{6}$/.test(cleanCode)) {
      setCodeError(true);
      codeInput.current?.focus();
      return;
    }
    setPendingAction("join");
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
      setPendingAction(null);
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
          <div className="battle-title-row">
            {backToHub}
            <h1>{viewTab === "battle" ? "Battle" : "Battle history"}</h1>
          </div>
          <button
            type="button"
            className="battle-tab"
            onClick={() => setViewTab(viewTab === "battle" ? "history" : "battle")}
            data-testid={viewTab === "battle" ? "battle-tab-history" : "battle-tab-play"}
          >
            {viewTab === "battle" ? (
              <>
                <HistoryIcon size={16} aria-hidden="true" />
                History
                {battleHistory.length > 0 && (
                  <span className="battle-tab-count tabular-nums">{battleHistory.length}</span>
                )}
              </>
            ) : (
              <>
                <ArrowLeft size={16} aria-hidden="true" />
                Lobby
              </>
            )}
          </button>
        </header>

        {viewTab === "history" ? (
          <BattleHistory
            battleStats={battleStats}
            battleHistory={battleHistory}
            selectedBattle={selectedBattle}
            onSelectBattle={setSelectedBattleId}
          />
        ) : (
          <>
            {backendUnavailable && (
              <div className="battle-banner battle-banner-warning" role="status">
                <WifiOff size={16} aria-hidden="true" />
                <span>
                  {!isOnline
                    ? "You appear to be offline. Solo Timer, Analytics, and Practice remain available offline."
                    : "Battle server URL is not configured in this build. Solo features remain fully functional."}
                </span>
              </div>
            )}

            {formError && (
              <div className="battle-banner battle-banner-error" role="alert">
                <span>{formError}</span>
              </div>
            )}

            <div className="battle-setup">
              <div className="battle-format">
                <strong>1v1</strong>
                <span>Shared scramble</span>
                <span>First to 3</span>
              </div>
              <div className="battle-identity">
                <label htmlFor="battle-handle">Your handle</label>
                <input
                  id="battle-handle"
                  ref={handleInput}
                  type="text"
                  className="battle-input"
                  maxLength={24}
                  placeholder="Choose a handle"
                  aria-describedby="battle-privacy"
                  value={nickname}
                  onChange={(e) => setNickname(e.target.value)}
                  data-testid="mp-nickname-input"
                />
                <button
                  type="button"
                  className="battle-ghost-btn"
                  aria-label="Random handle"
                  title="Random handle"
                  onClick={() => setNickname(generateCubingHandle())}
                  data-testid="mp-reroll-handle-btn"
                >
                  <RefreshCw size={16} aria-hidden="true" />
                </button>
                <small id="battle-privacy">Do not enter your real name, email, phone number, or social handle.</small>
              </div>
            </div>

            <div className="battle-entry-grid">
              <form className="battle-host" aria-labelledby="battle-host-title" onSubmit={handleCreateRoom}>
                <div className="battle-panel-head">
                  <h2 id="battle-host-title">Host a battle</h2>
                  <p>Choose a puzzle, then share your private invite link.</p>
                </div>
                <label className="battle-field">
                  <span className="battle-field-label">Puzzle</span>
                  <ChoiceSelect
                    aria-label="Battle puzzle"
                    className="battle-select"
                    value={selectedEvent}
                    onValueChange={(value) => setSelectedEvent(value as EventId)}
                    data-testid="mp-create-event"
                  >
                    {PUZZLES.filter((p) => BATTLE_EVENT_IDS.includes(p.id)).map((p) => (
                      <ChoiceOption key={p.id} value={p.id}>
                        {p.name}
                      </ChoiceOption>
                    ))}
                  </ChoiceSelect>
                </label>
                <button
                  type="submit"
                  className="battle-primary-btn"
                  disabled={pendingAction !== null || !apiBaseUrl}
                  data-testid="mp-create-btn"
                >
                  {pendingAction === "create" ? "Creating…" : "Create Battle"}
                </button>
              </form>

              <form className="battle-join" aria-labelledby="battle-join-title" onSubmit={handleJoinRoom}>
                <div className="battle-panel-head">
                  <h2 id="battle-join-title">Join a battle</h2>
                  <p>Use the host’s code or open their invite link.</p>
                </div>
                <label className="battle-field">
                  <span className="battle-code-caption">
                    <span className="battle-field-label">6-character code</span>
                    {codeError && (
                      <span id="battle-code-error" role="alert">Enter 6 letters or digits.</span>
                    )}
                  </span>
                  <input
                    type="text"
                    className="battle-input battle-code-input"
                    maxLength={6}
                    ref={codeInput}
                    placeholder="ABC123"
                    autoComplete="off"
                    autoCapitalize="characters"
                    spellCheck={false}
                    aria-label="6-character code"
                    aria-invalid={codeError}
                    aria-describedby={codeError ? "battle-code-error" : undefined}
                    onBlur={() => setCodeError(joinCode.length > 0 && joinCode.length < 6)}
                    value={joinCode}
                    onChange={(e) => {
                      setJoinCode(e.target.value.toUpperCase().replace(/[^A-Z0-9]/g, ""));
                      setCodeError(false);
                    }}
                    data-testid="mp-join-code-input"
                  />
                </label>
                <button
                  type="submit"
                  className="battle-secondary-btn"
                  disabled={pendingAction !== null || !apiBaseUrl}
                  data-testid="mp-join-btn"
                >
                  {pendingAction === "join" ? "Joining…" : "Join Battle"}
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
        <BattleLobby
          roomState={roomState}
          isHost={isHost}
          onSetEvent={(eventId) =>
            socketRef.current?.send({
              type: "set_event",
              eventId,
            })
          }
          onStartMatch={() => socketRef.current?.send({ type: "start_match" })}
        />
      )}

      {/* Independent Active Race Stage */}
      {isActiveRace && currentRound && (
        <BattleArena
          currentRound={currentRound}
          roomState={roomState}
          puzzle={puzzle}
          copiedScramble={copiedScramble}
          showMobilePreview={showMobilePreview}
          onToggleMobilePreview={() => setShowMobilePreview((v) => !v)}
          onCopyScramble={(scramble) => void handleCopyScramble(scramble)}
          opponent={opponent}
          submittedIds={submittedIds}
          finalizedIds={finalizedIds}
          timerActive={timerActive}
          immersionDismissed={immersionDismissed}
          isVisible={isVisible}
          isActiveRace={isActiveRace}
          preferences={preferences}
          activePendingSolve={activePendingSolve}
          yourSubmission={yourSubmission}
          youId={youId}
          inspectionDnfNotice={inspectionDnfNotice}
          activeRestoreAttempt={activeRestoreAttempt}
          onActiveChange={setTimerActive}
          onActivityChange={handleActivityChange}
          onAttemptStart={handleAttemptStart}
          onSolveStopped={handleSolveStopped}
          onSelectFinalPenalty={handleSelectFinalPenalty}
          onEscapePress={handleEscapePress}
        />
      )}

      {/* Match Complete + Battle Rounds Summary */}
      <BattleResults
        roomState={roomState}
        youId={youId}
        you={you}
        opponent={opponent}
        allRoundsForMatch={allRoundsForMatch}
        onApproveRematch={() => socketRef.current?.send({ type: "approve_rematch" })}
      />
    </section>
  );
}
