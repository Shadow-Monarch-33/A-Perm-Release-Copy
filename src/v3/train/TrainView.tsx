import { ChoiceOption, ChoiceSelect } from "../../components/ui/ChoiceSelect";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useLocation, useNavigate } from "react-router";
import type { KPuzzle } from "cubing/kpuzzle";
import { puzzles } from "cubing/puzzles";
import {
  ArrowLeft,
  Brain,
  Check,
  Eye,
  ScanLine,
  Timer as TimerIcon,
  RefreshCw,
  RotateCcw,
  Trash2,
  X as XIcon,
} from "lucide-react";
import { useSyncActivity } from "../../app/ActivityProvider";
import { trainModeFromPathname, type PracticeRouteMode } from "../../app/routePaths";
import type { Preferences } from "../../data/preferences";
import { effectiveResult, type Penalty } from "../../core/penalties";
import { formatStatistic } from "../../core/statistics";
import { formatTime } from "../../core/timer";
import { CaseDiagram } from "../../algorithms/components/CaseDiagram";
import { caseStickers } from "../../algorithms/cube";
import { algorithmCases } from "../../algorithms/data/cases";
import type { VisualCase } from "../../algorithms/types";
import { collection, collections } from "../../practice/collections";
import { gradeRecall } from "../../practice/recallGrade";
import { presentation } from "../../practice/presentation";
import { selectReviewPool } from "../../practice/review";
import {
  answer,
  newSession,
  nextQuestion,
  summary,
  type Session,
} from "../../practice/session";
import { usePractice } from "../../practice/usePractice";
import {
  executionCases,
  executionFamilies,
  prepareExercise,
  type ExecutionCase,
} from "../../execution/exercises";
import {
  variantStatistics,
  type Exercise,
} from "../../execution/records";
import { useExecutionHistory } from "../../execution/useExecutionHistory";
import { ExecutionTimer } from "../../execution/ExecutionTimer";
import { CaseVisual, type LearnCollectionId } from "../learn/CaseVisual";
import "./trainWorkbench.css";
import "./executionWorkbench.css";
import { TrainLanding } from "./TrainLanding";

function mapLearnCollectionToPractice(
  col: string | null,
  stage?: string | null,
): string {
  if (stage === "eo" || stage === "co" || stage === "cp" || stage === "ep") {
    return stage;
  }
  if (col && collections.some((c) => c.id === col)) {
    return col;
  }
  switch (col) {
    case "pll":
      return "full-pll";
    case "2look-oll":
      return "co";
    case "2look-pll":
      return "cp";
    case "oll":
    default:
      return "full-oll";
  }
}

function describeRecognitionDiagram(
  entry: VisualCase,
  focus?: "eo" | "cp",
): string {
  const sides = caseStickers(entry);
  if (entry.familyId === "oll") {
    const edgeNames = [
      [1, "back"],
      [3, "left"],
      [5, "right"],
      [7, "front"],
    ] as const;
    const orientedEdges = edgeNames
      .filter(([idx]) => sides.U[idx] === "U")
      .map(([, name]) => name);
    const edgeText =
      orientedEdges.length === 4
        ? "all 4 yellow edges"
        : orientedEdges.length === 0
          ? "0 yellow edges"
          : `${orientedEdges.length} yellow ${orientedEdges.length === 1 ? "edge" : "edges"} (${orientedEdges.join(", ")})`;
    if (focus === "eo") {
      return `2-look EO diagram: ${edgeText} on top; yellow up, white down, green front at the bottom`;
    }
    const orientedCorners = [0, 2, 6, 8].filter((i) => sides.U[i] === "U").length;
    return `OLL diagram: ${edgeText}, ${orientedCorners} yellow ${orientedCorners === 1 ? "corner" : "corners"} on top; yellow up, white down, green front at the bottom`;
  }

  const faceLabel = (face: "F" | "R" | "B" | "L") => {
    const s = sides[face];
    return focus === "cp" ? `${face} corners ${s[0]}-${s[2]}` : `${face} ${s.join("-")}`;
  };
  return `${focus === "cp" ? "2-look CP" : "PLL"} diagram: ${faceLabel("F")}, ${faceLabel("R")}, ${faceLabel("B")}, ${faceLabel("L")}; yellow up, white down, green front at the bottom`;
}

function formatPracticePillLabel(id: string, fallback: string): string {
  switch (id) {
    case "full-oll":
      return "Full OLL";
    case "full-pll":
      return "Full PLL";
    case "eo":
      return "2L · EO";
    case "co":
      return "2L · CO";
    case "cp":
      return "2L · CP";
    case "ep":
      return "2L · EP";
    default:
      return fallback;
  }
}

const EMPTY_EXEC_CASES: ExecutionCase[] = [];

const TRAIN_TABS = [
  { id: "recognition", label: "Recognition", Icon: ScanLine },
  { id: "recall", label: "Recall", Icon: Brain },
  { id: "execution", label: "Execution", Icon: TimerIcon },
] as const;

function pathForTrainMode(mode: PracticeRouteMode, search = ""): string {
  return `/train/${mode}${search}`;
}

function ReviewTrack({ session }: { session: Session }) {
  return (
    <div className="v3-train-review-track" aria-hidden="true">
      {Array.from({ length: 10 }, (_, index) => {
        const attempt = session.attempts[index];
        const correct = attempt?.mode === "recognition" ? attempt.correct : attempt?.assessment === "got";
        const state = attempt ? correct ? "correct" : "missed" : index + 1 === session.question?.ordinal ? "current" : "pending";
        return <span key={index} data-state={state} />;
      })}
    </div>
  );
}

type TrainProps = {
  visible: boolean;
  settingsOpen: boolean;
  preferences: Preferences;
  onExecutionTimerActive: (active: boolean) => void;
};

export function TrainView(props: TrainProps) {
  const { pathname } = useLocation();
  const path = pathname.replace(/\/+$/, "");
  if (path === "/train" || path === "/practice") return <TrainLanding visible={props.visible} />;
  return <TrainDrill {...props} />;
}

function TrainDrill({ visible, settingsOpen, preferences, onExecutionTimerActive }: TrainProps) {
  const location = useLocation();
  const navigate = useNavigate();

  const routeMode = trainModeFromPathname(location.pathname);
  const queryParams = useMemo(
    () => new URLSearchParams(location.search),
    [location.search],
  );
  const requestedCollection = queryParams.get("collection");
  const requestedStage = queryParams.get("stage");
  const requestedExecFamily = queryParams.get("family");
  const requestedExecCase = queryParams.get("case");
  const requestedResume = queryParams.get("resume");
  const consumedResumeRef = useRef<string | null>(null);

  // Practice store (Recognition & Recall)
  const store = usePractice();
  const [allSessions, setAllSessions] = useState<Session[]>([]);
  const [sessionsLoaded, setSessionsLoaded] = useState(false);
  const explicitPracticeSet = requestedCollection || requestedStage
    ? mapLearnCollectionToPractice(requestedCollection, requestedStage)
    : null;
  const selectedPracticeCol =
    explicitPracticeSet ??
    (store.session?.config.mode === routeMode ? store.session.config.collectionId : null) ??
    allSessions.filter((session) => session.config.mode === routeMode)
      .reduce<Session | null>((latest, session) => !latest || session.updatedAt > latest.updatedAt ? session : latest, null)?.config.collectionId ??
    "full-oll";
  const [kpuzzle, setKpuzzle] = useState<KPuzzle | null>(null);
  const [kpuzzleError, setKpuzzleError] = useState(false);
  const [puzzleRetry, setPuzzleRetry] = useState(0);
  const [recallTyped, setRecallTyped] = useState("");
  const [recallError, setRecallError] = useState("");
  const questionStartRef = useRef(0);
  const questionInterruptedRef = useRef(false);
  const restoredQuestionRef = useRef<string | undefined>(undefined);
  const autoStartKeyRef = useRef<string>("");
  const focusNextRef = useRef(false);
  const responsePendingRef = useRef(false);
  const activeQuestionRef = useRef<HTMLDivElement>(null);
  const nextButtonRef = useRef<HTMLButtonElement>(null);

  // Execution state
  const execHistory = useExecutionHistory();
  const [executionActive, setExecutionActive] = useState(false);
  const executionActiveRef = useRef(false);
  const executionPickerRef = useRef<HTMLButtonElement>(null);
  const executionPickerFocusRef = useRef(false);
  const handleExecutionActive = useCallback((active: boolean) => {
    executionActiveRef.current = active;
    setExecutionActive(active);
    onExecutionTimerActive(active);
  }, [onExecutionTimerActive]);
  const executionLocked = executionActive || execHistory.pending || !!execHistory.unsaved;
  const practiceLocked = store.pending || !!store.retry;
  const hasUnsavedTrainWork = visible && !!(execHistory.unsaved || store.retry);
  // Use the existing confirmable leave dialog only while Train has a failed save.
  useSyncActivity("v3-train-unsaved", hasUnsavedTrainWork, "room", "A Train attempt awaiting save");
  useEffect(() => {
    if (!hasUnsavedTrainWork) return;
    const preventDiscard = (event: BeforeUnloadEvent) => {
      event.preventDefault();
      event.returnValue = "";
    };
    window.addEventListener("beforeunload", preventDiscard);
    return () => window.removeEventListener("beforeunload", preventDiscard);
  }, [hasUnsavedTrainWork]);
  const [execFamily, setExecFamily] = useState<string>(() =>
    executionFamilies.some((f) => f === requestedExecFamily)
      ? requestedExecFamily!
      : "oll",
  );
  const [loadedExecCases, setExecCasesList] = useState<ExecutionCase[]>([]);
  const execCasesList = loadedExecCases[0]?.family === execFamily ? loadedExecCases : EMPTY_EXEC_CASES;
  const [execLoading, setExecLoading] = useState(false);
  const [execError, setExecError] = useState(false);
  const [execReloadTick, setExecReloadTick] = useState(0);
  const [selectedExecCaseId, setSelectedExecCaseId] = useState<string>(
    () => requestedExecCase ?? "",
  );
  const [preparedExercise, setExercise] = useState<Exercise | null>(null);
  const [exerciseError, setExerciseError] = useState(false);

  useEffect(() => {
    if (requestedExecFamily && executionFamilies.some((f) => f === requestedExecFamily)) {
      setExecFamily(requestedExecFamily);
    }
    if (requestedExecFamily || requestedExecCase) {
      setSelectedExecCaseId(requestedExecCase ?? "");
    }
  }, [requestedExecFamily, requestedExecCase]);

  // Clear execution timer activity flag whenever leaving Execution mode
  useEffect(() => {
    if (routeMode !== "execution" || !visible) {
      handleExecutionActive(false);
    }
  }, [routeMode, visible, handleExecutionActive]);

  useEffect(() => {
    if (!visible || routeMode === "execution" || kpuzzle) return;
    let stale = false;
    setKpuzzleError(false);
    void puzzles["3x3x3"]
      .kpuzzle()
      .then((kp) => {
        if (!stale) {
          setKpuzzle(kp);
          setKpuzzleError(false);
        }
      })
      .catch(() => {
        if (!stale) setKpuzzleError(true);
      });
    return () => {
      stale = true;
    };
  }, [visible, routeMode, kpuzzle, puzzleRetry]);

  const { listAll: listPracticeSessions } = store;
  useEffect(() => {
    let disposed = false;
    const load = () =>
      listPracticeSessions()
        .then(({ sessions }) => {
          if (!disposed) {
            setAllSessions(sessions);
            setSessionsLoaded(true);
          }
        })
        .catch(() => {
          if (!disposed) setSessionsLoaded(true);
        });
    void load();
    const onImported = () => void load();
    window.addEventListener("aperm:data-imported", onImported);
    return () => {
      disposed = true;
      window.removeEventListener("aperm:data-imported", onImported);
    };
  }, [listPracticeSessions, store.session]);

  const reviewPlan = useMemo(
    () =>
      routeMode === "execution"
        ? null
        : selectReviewPool(allSessions, routeMode, selectedPracticeCol),
    [allSessions, routeMode, selectedPracticeCol],
  );

  const startPracticeSession = useCallback(
    async (
      mode: "recognition" | "recall",
      colId: string,
      length: 10 | 20 | null = null,
      eligibleIds?: string[],
    ) => {
      if (store.pending || store.retry || responsePendingRef.current) return;
      const col = collection(colId);
      const created = newSession({
        mode,
        collectionId: col.id,
        eligibleIds:
          eligibleIds && eligibleIds.length > 0
            ? eligibleIds
            : col.entries.map((e) => e.id),
        length,
      });
      await store.commit(created);
    },
    [store],
  );

  // Auto-ensure active Recognition or Recall session immediately (no blocking Setup)
  useEffect(() => {
    if (!visible || routeMode === "execution") return;
    if (store.loading || store.pending || store.retry || !sessionsLoaded) return;

    const current = store.session;
    const matchesTarget = (session: Session | null) =>
      session?.config.mode === routeMode &&
      session.config.collectionId === selectedPracticeCol &&
      (session.status === "active" || (session.status === "completed" && session.config.length === 10));

    if (!requestedResume) consumedResumeRef.current = null;
    if (requestedResume && consumedResumeRef.current !== requestedResume) {
      consumedResumeRef.current = requestedResume;
      const chosen = allSessions.find((session) => session.id === requestedResume &&
        session.status === "active" && matchesTarget(session));
      if (chosen && current?.id !== chosen.id) {
        restoredQuestionRef.current = chosen.question?.id;
        void store.commit(chosen);
        return;
      }
    }
    if (matchesTarget(current)) return;

    const key = `${routeMode}:${selectedPracticeCol}:${current?.id ?? "none"}:${current?.status ?? "none"}`;
    if (autoStartKeyRef.current === key) return;
    autoStartKeyRef.current = key;

    const resumable = allSessions
      .filter((session) => session.id !== current?.id && matchesTarget(session))
      .sort((a, b) => b.updatedAt - a.updatedAt)[0];

    if (resumable) {
      restoredQuestionRef.current = resumable.question?.id;
      void store.commit(resumable);
      return;
    }

    void startPracticeSession(routeMode, selectedPracticeCol);
  }, [
    visible,
    routeMode,
    selectedPracticeCol,
    requestedResume,
    sessionsLoaded,
    allSessions,
    store,
    startPracticeSession,
  ]);

  // The mounted store can momentarily hold another mode or set while we restore the target.
  const activeSession =
    store.session?.config.mode === routeMode && store.session.config.collectionId === selectedPracticeCol
      ? store.session : null;
  const currentQuestion = activeSession?.question ?? null;
  const activeAttempt = activeSession && currentQuestion
    ? activeSession.attempts.find((attempt) => attempt.id === currentQuestion.id)
    : undefined;
  const previousAttempt = activeSession?.attempts.at(-1);
  const lastRecallCorrect = previousAttempt?.mode === "recall" && previousAttempt.gradedBy === "cube" && previousAttempt.assessment === "got";
  useEffect(() => {
    setRecallTyped("");
    setRecallError("");
    questionStartRef.current = 0;
    questionInterruptedRef.current = false;
    if (focusNextRef.current && currentQuestion?.id) {
      focusNextRef.current = false;
      activeQuestionRef.current?.focus({ preventScroll: true });
    }
  }, [currentQuestion?.id]);
  useEffect(() => {
    if (visible && !settingsOpen && activeAttempt?.mode === "recognition") nextButtonRef.current?.focus({ preventScroll: true });
  }, [activeAttempt, visible, settingsOpen]);

  const pres = useMemo(() => {
    if (!kpuzzle || !activeSession || !currentQuestion) return null;
    try {
      return presentation(
        kpuzzle,
        activeSession.config.collectionId,
        currentQuestion.caseId,
        currentQuestion.auf,
      );
    } catch {
      return null;
    }
  }, [kpuzzle, activeSession, currentQuestion]);

  useEffect(() => {
    if (routeMode !== "recognition" || !currentQuestion || activeAttempt) return;
    const interrupt = () => { if (questionStartRef.current) questionInterruptedRef.current = true; };
    if (!visible || settingsOpen) {
      interrupt();
      return;
    }
    if (pres && !questionStartRef.current && !document.hidden) questionStartRef.current = performance.now();
    const onVisibility = () => { if (document.hidden) interrupt(); };
    document.addEventListener("visibilitychange", onVisibility);
    window.addEventListener("blur", interrupt);
    return () => {
      document.removeEventListener("visibilitychange", onVisibility);
      window.removeEventListener("blur", interrupt);
    };
  }, [routeMode, visible, settingsOpen, pres, currentQuestion, activeAttempt]);

  const handleRecognizeAnswer = useCallback(
    async (choiceId: string) => {
      if (!activeSession || !currentQuestion || !pres || activeAttempt || store.pending || store.retry || responsePendingRef.current) return;
      responsePendingRef.current = true;
      try {
        const interrupted = store.restoredId === currentQuestion.id || restoredQuestionRef.current === currentQuestion.id ||
          questionInterruptedRef.current || document.hidden;
        const ms = interrupted || !questionStartRef.current
          ? null
          : Math.max(0, Math.round(performance.now() - questionStartRef.current));
        await store.commit(answer(activeSession, choiceId, ms, interrupted));
      } finally {
        responsePendingRef.current = false;
      }
    },
    [activeSession, currentQuestion, pres, activeAttempt, store],
  );

  async function checkRecall() {
    if (!pres || !activeSession || !currentQuestion || activeAttempt || currentQuestion.revealed ||
        practiceLocked || responsePendingRef.current || !recallTyped.trim()) return;
    const verdict = gradeRecall(pres.start, activeSession.config.collectionId, recallTyped);
    if (verdict === "invalid") {
      setRecallError("Check your move notation. Nothing was scored.");
      return;
    }
    responsePendingRef.current = true;
    try {
      const graded = answer(activeSession, verdict === "correct" ? "got" : "missed", null, false, "cube");
      if (verdict === "correct") {
        focusNextRef.current = true;
        await store.commit(nextQuestion(graded));
      } else {
        await store.commit(graded);
      }
    } finally { responsePendingRef.current = false; }
  }

  const handleNextPracticeQuestion = useCallback(async () => {
    if (!activeSession || store.pending || store.retry || responsePendingRef.current) return;
    responsePendingRef.current = true;
    focusNextRef.current = true;
    try { await store.commit(nextQuestion(activeSession)); }
    finally { responsePendingRef.current = false; }
  }, [activeSession, store]);

  useEffect(() => {
    if (!visible || routeMode !== "recognition") return;
    if (!activeSession || !currentQuestion) return;
    if (settingsOpen) return;

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.repeat || e.defaultPrevented || e.metaKey || e.ctrlKey || e.altKey || document.hidden) return;
      if (document.querySelector('[role="dialog"], [aria-modal="true"], dialog[open], .aperm-choice-list')) return;
      const target = e.target instanceof HTMLElement ? e.target : null;
      if (target?.isContentEditable ||
          target?.closest('input, select, textarea, [role="combobox"], [contenteditable], [role="option"]')) return;
      if (!["1", "2", "3", "4"].includes(e.key) &&
          target?.closest('button, a, summary, [role="button"], [role="tab"]')) return;
      if (!activeAttempt && pres && ["1", "2", "3", "4"].includes(e.key)) {
        const idx = Number(e.key) - 1;
        const choice = currentQuestion.choices[idx];
        if (choice) {
          e.preventDefault();
          void handleRecognizeAnswer(choice);
        }
      } else if (activeAttempt && e.key === "Enter") {
        e.preventDefault();
        void handleNextPracticeQuestion();
      }
    };

    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [
    visible,
    routeMode,
    settingsOpen,
    activeSession,
    currentQuestion,
    activeAttempt,
    pres,
    handleRecognizeAnswer,
    handleNextPracticeQuestion,
  ]);

  // Execution: load cases cleanly without fake fallback algorithms
  useEffect(() => {
    if (routeMode !== "execution") return;
    let stale = false;
    setExecLoading(true);
    setExecError(false);
    setExecCasesList([]);
    setExercise(null);

    void executionCases(execFamily)
      .then((rows) => {
        if (stale) return;
        setExecCasesList(rows);
        setSelectedExecCaseId((prev) =>
          prev && rows.some((r) => r.id === prev) ? prev : (rows[0]?.id ?? ""),
        );
        setExecLoading(false);
      })
      .catch(() => {
        if (stale) return;
        setExecError(true);
        setExecLoading(false);
      });

    return () => {
      stale = true;
    };
  }, [routeMode, execFamily, execReloadTick]);

  const activeExecCase = useMemo(
    () => execCasesList.find((c) => c.id === selectedExecCaseId) ?? execCasesList[0],
    [execCasesList, selectedExecCaseId],
  );

  const exercise = preparedExercise?.caseId === activeExecCase?.id && preparedExercise?.family === execFamily
    ? preparedExercise : null;

  // Execution: prepare verified exercise cleanly
  useEffect(() => {
    if (routeMode !== "execution" || !activeExecCase) {
      setExercise(null);
      return;
    }
    let stale = false;
    setExercise(null);
    setExerciseError(false);

    void prepareExercise(activeExecCase, activeExecCase.variants[0])
      .then((ex) => {
        if (!stale) setExercise(ex);
      })
      .catch(() => {
        if (!stale) setExerciseError(true);
      });

    return () => {
      stale = true;
    };
  }, [routeMode, activeExecCase]);

  useEffect(() => {
    if (!visible || !exercise || !executionPickerFocusRef.current) return;
    const frame = requestAnimationFrame(() => {
      executionPickerFocusRef.current = false;
      executionPickerRef.current?.focus({ preventScroll: true });
    });
    return () => cancelAnimationFrame(frame);
  }, [visible, exercise]);

  const execStats = useMemo(
    () =>
      exercise ? variantStatistics(execHistory.rows, exercise.variantKey) : null,
    [execHistory.rows, exercise],
  );

  const practiceStats = useMemo(
    () => (activeSession ? summary(activeSession) : null),
    [activeSession],
  );

  const currentStreak = useMemo(() => {
    if (!activeSession) return 0;
    let streak = 0;
    for (let i = activeSession.attempts.length - 1; i >= 0; i--) {
      const a = activeSession.attempts[i];
      const ok = a.mode === "recognition" ? a.correct : a.assessment === "got";
      if (!ok) break;
      streak += 1;
    }
    return streak;
  }, [activeSession]);

  const practiceColEntries = useMemo(
    () => collection(selectedPracticeCol).entries,
    [selectedPracticeCol],
  );

  function switchTrainTab(nextMode: PracticeRouteMode) {
    if (nextMode === routeMode || executionActiveRef.current || executionLocked || practiceLocked) return;
    const params = new URLSearchParams(location.search);
    params.delete("resume");
    const query = params.toString();
    navigate(pathForTrainMode(nextMode, query ? `?${query}` : ""));
  }

  function choosePracticeSet(colId: string) {
    if (routeMode === "execution" || practiceLocked || colId === selectedPracticeCol) return;
    autoStartKeyRef.current = "";
    const params = new URLSearchParams(location.search);
    params.set("collection", colId);
    params.delete("stage");
    params.delete("resume");
    navigate(pathForTrainMode(routeMode, `?${params}`));
  }

  function chooseExecution(family: string, caseId = "") {
    if (executionActiveRef.current || executionLocked || (family === execFamily && !caseId)) return;
    executionPickerFocusRef.current = !!caseId && document.activeElement === executionPickerRef.current;
    setExecFamily(family);
    setSelectedExecCaseId(caseId);
    const params = new URLSearchParams(location.search);
    params.set("family", family);
    if (caseId) params.set("case", caseId); else params.delete("case");
    navigate(pathForTrainMode("execution", `?${params}`), { replace: true });
  }

  const activeReview = activeSession?.config.length === 10 && activeSession.status === "active";

  async function leaveReview() {
    if (!activeSession || !activeReview || practiceLocked || responsePendingRef.current) return;
    responsePendingRef.current = true;
    autoStartKeyRef.current = "";
    try {
      await store.commit({
        ...activeSession, status: "ended", question: null,
        abandonedQuestion: activeSession.question ?? undefined,
      });
    } finally {
      responsePendingRef.current = false;
    }
  }

  return (
    <section
      className="v3-stage-container v3-train-page"
      data-train-mode={routeMode}
      hidden={!visible}
      data-testid="v3-screen-train"
      data-timer-shortcuts={routeMode === "execution" ? undefined : "off"}
    >
      <header className="v3-train-head">
        <div className="v3-train-heading">
          <button type="button" className="v3-icon-btn v3-train-back" aria-label="Back to Train home"
            title="Back to Train home" disabled={executionActive || execHistory.pending || store.pending}
            onClick={() => { if (!executionActiveRef.current) navigate("/train"); }}>
            <ArrowLeft size={16} aria-hidden="true" />
          </button>
          <h1 data-v3-screen-heading>Train</h1>
        </div>
        <div className="v3-segmented" role="tablist" aria-label="Training modes">
          {TRAIN_TABS.map(({ id: tab, label, Icon }, index) => {
            const active = routeMode === tab;
            return (
              <button
                key={tab}
                id={`v3-train-mode-${tab}`}
                type="button"
                role="tab"
                aria-selected={active}
                aria-controls={`v3-train-panel-${tab}`}
                aria-disabled={!active && (executionLocked || practiceLocked) || undefined}
                tabIndex={active ? 0 : -1}
                className={`v3-seg-btn ${active ? "is-active" : ""}`}
                data-testid={`v3-train-tab-${tab}`}
                onClick={() => switchTrainTab(tab)}
                onKeyDown={(event) => {
                  if (!["ArrowLeft", "ArrowRight", "Home", "End"].includes(event.key)) return;
                  event.preventDefault();
                  if (executionActiveRef.current || executionLocked || practiceLocked) return;
                  const next = event.key === "Home" ? 0 : event.key === "End" ? TRAIN_TABS.length - 1 :
                    (index + (event.key === "ArrowLeft" ? -1 : 1) + TRAIN_TABS.length) % TRAIN_TABS.length;
                  const destination = TRAIN_TABS[next].id;
                  switchTrainTab(destination);
                  requestAnimationFrame(() => document.getElementById(`v3-train-mode-${destination}`)?.focus());
                }}
              >
                <Icon size={15} aria-hidden="true" />
                {label}
              </button>
            );
          })}
        </div>
      </header>

      <div className="v3-train-setup v3-surface-muted" data-testid="v3-train-setup">
        {/* Inline filter / selector row */}
        <div className="v3-train-bar">
          {routeMode === "execution" ? (
            <>
              <div className="v3-train-filter-group">
                <span className="v3-group-label">Family</span>
                <div className="v3-pill-row" role="group" aria-label="Execution family">
                  {executionFamilies.map((fam) => (
                    <button
                      key={fam}
                      type="button"
                      className={`v3-filter-pill ${execFamily === fam ? "is-active" : ""}`}
                      data-testid={`v3-exec-family-${fam}`}
                      aria-pressed={execFamily === fam}
                      disabled={executionLocked}
                      onClick={() => chooseExecution(fam)}
                    >
                      {fam.toUpperCase()}
                    </button>
                  ))}
                </div>
              </div>

              {execCasesList.length > 0 && (
                <ChoiceSelect
                  ref={executionPickerRef}
                  className="v3-train-select"
                  aria-label="Execution target case"
                  value={activeExecCase?.id ?? ""}
                  disabled={executionLocked || execLoading}
                  onValueChange={(value) => chooseExecution(execFamily, value)}
                  data-testid="v3-exec-case-select"
                >
                  {execCasesList.map((c) => (
                    <ChoiceOption key={c.id} value={c.id}>
                      {c.name}
                    </ChoiceOption>
                  ))}
                </ChoiceSelect>
              )}
            </>
          ) : (
            <>
              <div className="v3-train-filter-group">
                <span className="v3-group-label">Case set</span>
                <div className="v3-pill-row" role="group" aria-label="Practice case set">
                  {collections.map((col) => (
                    <button
                      key={col.id}
                      type="button"
                      className={`v3-filter-pill ${selectedPracticeCol === col.id ? "is-active" : ""}`}
                      data-testid={`v3-train-col-${col.id}`}
                      aria-label={col.name}
                      title={col.name}
                      aria-pressed={selectedPracticeCol === col.id}
                      disabled={practiceLocked}
                      onClick={() => choosePracticeSet(col.id)}
                    >
                      {formatPracticePillLabel(col.id, col.name)}
                    </button>
                  ))}
                </div>
              </div>
              <div className="v3-train-trailing">
                {reviewPlan && (
                  <button
                    type="button"
                    className={`v3-pill-btn v3-train-review-trigger ${activeSession?.config.length === 10 ? "is-active" : ""}`}
                    data-testid="v3-train-review-10q"
                    disabled={practiceLocked || (activeSession?.config.length === 10 && activeSession.status === "active")}
                    onClick={() => {
                      autoStartKeyRef.current = "";
                      void startPracticeSession(
                        routeMode,
                        selectedPracticeCol,
                        10,
                        reviewPlan.eligibleIds,
                      );
                    }}
                  >
                    {activeSession?.config.length === 10 && activeSession.status === "active"
                      ? "10Q round in progress"
                      : reviewPlan.kind === "missed"
                        ? `Review ${reviewPlan.missedCount} missed · 10Q`
                        : "10-question warm-up"}
                  </button>
                )}
                <div className="v3-train-meta-strip">
                  <span className="v3-mono">
                    {practiceStats?.answered ?? 0} solved
                  </span>
                  {practiceStats?.percent !== null && practiceStats?.percent !== undefined && (
                    <>
                      <span className="v3-dot">·</span>
                      <span className="v3-train-accuracy v3-mono">
                        {Math.round(practiceStats.percent)}% {routeMode === "recall" ? "got it" : "accuracy"}
                      </span>
                    </>
                  )}
                  {currentStreak > 0 && (
                    <>
                      <span className="v3-dot">·</span>
                      <span className="v3-streak-badge v3-mono">
                        {currentStreak} streak
                      </span>
                    </>
                  )}
                  {activeReview ? (
                    <button type="button" className="v3-link-btn v3-train-leave-review"
                      disabled={practiceLocked} onClick={() => void leaveReview()}>End round</button>
                  ) : (
                    <button type="button" className="v3-icon-btn" title="Reset practice session"
                      aria-label="Reset practice session" disabled={practiceLocked}
                      onClick={() => {
                        autoStartKeyRef.current = "";
                        void startPracticeSession(routeMode, selectedPracticeCol);
                      }}>
                      <RotateCcw size={14} />
                    </button>
                  )}
                </div>
              </div>
            </>
          )}
        </div>
      </div>

      {/* Shared Error Banners */}
      {store.error && routeMode !== "execution" && (
        <div role="alert" className="v3-collection-alert">
          <p>{store.error}</p>
          {store.retry && (
            <button
              type="button"
              className="v3-btn-secondary"
              disabled={store.pending}
              onClick={() => void store.retrySave()}
            >
              Retry save
            </button>
          )}
        </div>
      )}

      {kpuzzleError && routeMode !== "execution" && (
        <div role="alert" className="v3-collection-alert">
          <p>Could not load the case diagram.</p>
          <button type="button" className="v3-btn-secondary" onClick={() => setPuzzleRetry((tick) => tick + 1)}>Retry</button>
        </div>
      )}

      {/* RECOGNITION & RECALL SHARED CENTRAL STAGE */}
      {routeMode !== "execution" && (
        <div className="v3-train-room v3-train-workspace" data-testid={`v3-train-room-${routeMode}`}
          id={`v3-train-panel-${routeMode}`} role="tabpanel" aria-labelledby={`v3-train-mode-${routeMode}`}>
          {activeSession?.config.length === 10 &&
          activeSession.status === "completed" ? (
            (() => {
              const completed = activeSession;
              const s = summary(completed);
              const col = collection(completed.config.collectionId);
              const isPartialTwoLook =
                col.id === "eo" || col.id === "cp";
              const hasCanonicalExec =
                !isPartialTwoLook &&
                executionFamilies.some((f) => f === col.family);
              return (
                <div className="v3-train-summary" data-testid="v3-train-review-summary">
                  <h2 className="v3-train-summary-title">
                    {s.correct} of {s.answered}{" "}
                    {completed.config.mode === "recognition"
                      ? "recognised"
                      : "recalled"}
                  </h2>
                  <ReviewTrack session={completed} />
                  <p className="v3-train-summary-meta">
                    {s.percent !== null ? `${Math.round(s.percent)}%` : "—"}
                    {s.meanResponseMs !== null
                      ? ` · Mean ${(s.meanResponseMs / 1000).toFixed(2)}s`
                      : ""}
                  </p>
                  <div className="v3-train-summary-actions">
                    <button
                      type="button"
                      className="v3-btn-primary"
                      data-testid="v3-train-review-done"
                      onClick={() => {
                        autoStartKeyRef.current = "";
                        void startPracticeSession(
                          routeMode,
                          completed.config.collectionId,
                          null,
                        );
                      }}
                    >
                      Done · Back to Train
                    </button>
                  </div>
                  {s.missedIds.length > 0 ? (
                    <div className="v3-train-missed-list">
                      <p className="v3-train-prompt">Missed cases</p>
                      <ul>
                        {s.missedIds.map((id) => (
                          <li key={id} className="v3-train-missed-item">
                            <span>{col.label(id)}</span>
                            {hasCanonicalExec ? (
                              <button
                                type="button"
                                className="v3-btn-secondary"
                                onClick={() =>
                                  navigate(
                                    `/train/execution?family=${encodeURIComponent(col.family)}&case=${encodeURIComponent(id)}`,
                                  )
                                }
                              >
                                Train Execution
                              </button>
                            ) : (
                              <button
                                type="button"
                                className="v3-btn-secondary"
                                onClick={() =>
                                  navigate(
                                    `/train/recall?collection=${encodeURIComponent(col.id)}`,
                                  )
                                }
                              >
                                Practice Recall
                              </button>
                            )}
                          </li>
                        ))}
                      </ul>
                    </div>
                  ) : (
                    <p className="v3-train-summary-meta">
                      No missed cases in this 10-question round.
                    </p>
                  )}
                </div>
              );
            })()
          ) : kpuzzleError ? null : kpuzzle && currentQuestion && !pres ? (
            <div className="v3-collection-alert" role="alert">
              <p>This case could not be displayed. Try another case set or start a new drill.</p>
            </div>
          ) : !activeSession || !currentQuestion || !pres ? (
            <div className="v3-train-skeleton" role="status" aria-label="Preparing training question">
              <div className="v3-skel-diagram" />
              <div className="v3-skel-line" />
            </div>
          ) : (
            <div className="v3-train-stage" ref={activeQuestionRef} tabIndex={-1}>
              <div className="v3-train-cube-center">
                <div className="v3-train-cube-mat">
                  <CaseDiagram
                    entry={pres.entry}
                    vivid={routeMode === "recognition"}
                    focus={
                      activeSession.config.collectionId === "eo" ||
                      activeSession.config.collectionId === "cp"
                        ? activeSession.config.collectionId
                        : undefined
                    }
                    label={
                      !activeAttempt &&
                      !currentQuestion.revealed
                        ? describeRecognitionDiagram(
                            pres.entry,
                            activeSession.config.collectionId === "eo" ||
                              activeSession.config.collectionId === "cp"
                              ? activeSession.config.collectionId
                              : undefined,
                          )
                        : undefined
                    }
                  />
                </div>
                {activeSession.config.length === 10 && (
                  <>
                    <ReviewTrack session={activeSession} />
                    <p className="v3-train-review-status" data-testid="v3-train-review-status">
                      {activeSession.config.eligibleIds.length === 1
                        ? `Repeating 1 missed case · Question ${currentQuestion.ordinal} of 10`
                        : `Question ${currentQuestion.ordinal} of 10`}
                    </p>
                  </>
                )}
                {pres.alignment && (activeAttempt || currentQuestion.revealed) && (
                  <span className="v3-auf-chip v3-mono">
                    AUF {pres.alignment}
                  </span>
                )}
              </div>

              {routeMode === "recognition" ? (
                <div className="v3-recognition-panel">
                  <div className="v3-train-prompt-row">
                    <h2 className="v3-train-prompt">Identify the case</h2>
                    <span className="v3-train-key-hint">Keys 1–4</span>
                  </div>
                  <div className="v3-choice-grid">
                    {currentQuestion.choices.map((choiceId, idx) => {
                      const entry = practiceColEntries.find((e) => e.id === choiceId);
                      const isCorrectChoice = choiceId === currentQuestion.caseId;
                      const isPicked = activeAttempt?.mode === "recognition" && activeAttempt.answer === choiceId;
                      let stateClass = "";
                      if (activeAttempt) {
                        if (isCorrectChoice) stateClass = "is-correct";
                        else if (isPicked) stateClass = "is-wrong";
                      }
                      const displayName =
                        entry && entry.familyId === "oll" && entry.nickname
                          ? `${entry.name} · ${entry.nickname}`
                          : entry?.name ?? choiceId;

                      return (
                        <button
                          key={choiceId}
                          type="button"
                          className={`v3-choice-card ${stateClass}`}
                          disabled={Boolean(activeAttempt) || practiceLocked}
                          data-testid={`v3-train-choice-${choiceId}`}
                          onClick={() => void handleRecognizeAnswer(choiceId)}
                        >
                          <kbd className="v3-choice-key v3-mono">{idx + 1}</kbd>
                          <span className="v3-choice-label">{displayName}</span>
                          {stateClass && (
                            <span className="v3-choice-result" aria-hidden="true">
                              {isCorrectChoice ? <Check size={17} /> : <XIcon size={17} />}
                            </span>
                          )}
                        </button>
                      );
                    })}
                  </div>

                  {activeAttempt && activeAttempt.mode === "recognition" && (
                    <div
                      className={`v3-train-verdict ${activeAttempt.correct ? "is-correct" : "is-wrong"}`}
                      role="status"
                      data-testid="v3-train-feedback"
                    >
                      <div className="v3-verdict-main">
                        <strong>
                          {activeAttempt.correct
                            ? "Correct"
                            : `Answer: ${pres.entry.name}`}
                        </strong>
                        <code className="v3-mono">{pres.reference.notation}</code>
                      </div>
                      <button
                        type="button"
                        className="v3-btn-primary"
                        data-testid="v3-train-next-btn"
                        ref={nextButtonRef}
                        disabled={practiceLocked}
                        onClick={() => void handleNextPracticeQuestion()}
                      >
                        Next Case
                      </button>
                    </div>
                  )}
                </div>
              ) : (
                <div className="v3-recall-panel">
                  <h2 className="v3-train-prompt">Recall the algorithm</h2>
                  <label className="v3-recall-scratch" htmlFor="v3-recall-scratchpad">Your algorithm <span role="status">{lastRecallCorrect && !recallTyped && !currentQuestion.revealed ? "Previous case: correct ✓" : "Optional"}</span></label>
                  <input
                    type="text"
                    className="v3-recall-input v3-mono"
                    id="v3-recall-scratchpad"
                    value={recallTyped}
                    onChange={(e) => { setRecallTyped(e.target.value); setRecallError(""); }}
                    readOnly={!!activeAttempt || currentQuestion.revealed}
                    onKeyDown={(event) => {
                      if (event.key === "Enter" && !event.repeat && !event.nativeEvent.isComposing && !practiceLocked && !currentQuestion.revealed) {
                        event.preventDefault();
                        void checkRecall();
                      }
                    }}
                    placeholder="Your moves…"
                    autoCapitalize="off"
                    autoCorrect="off"
                    spellCheck={false}
                    aria-label="Your algorithm"
                    data-testid="v3-recall-input"
                  />

                  {recallError && <span role="alert">{recallError}</span>}
                  {activeAttempt?.mode === "recall" && activeAttempt.gradedBy === "cube" ? (
                    <div className="v3-recall-revealed" data-testid="v3-recall-verdict">
                      <strong role="status">Not solved for this stage</strong>
                      <span className="v3-recall-reference">Reference algorithm</span>
                      <code className="v3-primary-alg v3-mono">{pres.variant.notation}</code>
                      <button type="button" className="v3-btn-primary" disabled={practiceLocked} onClick={() => void handleNextPracticeQuestion()}>Next Case</button>
                    </div>
                  ) : !currentQuestion.revealed ? (
                    <div className="v3-recall-grade-row">
                      <button type="button" className="v3-btn-primary" data-testid="v3-recall-check-btn"
                        disabled={practiceLocked || !recallTyped.trim()} onClick={() => void checkRecall()}>Check moves</button>
                    <button
                      type="button"
                      className="v3-btn-secondary"
                      data-testid="v3-recall-reveal-btn"
                      disabled={practiceLocked}
                      onClick={() =>
                        void store.commit({
                          ...activeSession,
                          question: { ...currentQuestion, revealed: true },
                        })
                      }
                    >
                      <Eye size={15} />
                      <span>Reveal Algorithm</span>
                    </button>
                    </div>
                  ) : (
                    <div className="v3-recall-revealed" data-testid="v3-recall-answer">
                      <span className="v3-recall-reference">Reference algorithm</span>
                      <code className="v3-primary-alg v3-mono">
                        {pres.variant.notation}
                      </code>
                      <div className="v3-recall-grade-row">
                        <button
                          type="button"
                          className="v3-btn-primary"
                          data-testid="v3-recall-got-btn"
                          disabled={practiceLocked}
                          onClick={async () => {
                            if (responsePendingRef.current) return;
                            responsePendingRef.current = true;
                            focusNextRef.current = true;
                            try { await store.commit(nextQuestion(answer(activeSession, "got", null, false))); }
                            finally { responsePendingRef.current = false; }
                          }}
                        >
                          <Check size={15} />
                          <span>Got it</span>
                        </button>
                        <button
                          type="button"
                          className="v3-btn-secondary"
                          data-testid="v3-recall-missed-btn"
                          disabled={practiceLocked}
                          onClick={async () => {
                            if (responsePendingRef.current) return;
                            responsePendingRef.current = true;
                            focusNextRef.current = true;
                            try { await store.commit(nextQuestion(answer(activeSession, "missed", null, false))); }
                            finally { responsePendingRef.current = false; }
                          }}
                        >
                          <XIcon size={15} />
                          <span>Missed</span>
                        </button>
                      </div>
                    </div>
                  )}
                </div>
              )}
            </div>
          )}
        </div>
      )}

      {/* EXECUTION MODE */}
      {routeMode === "execution" && (
        <div className="v3-train-room v3-train-workspace" data-testid="v3-train-room-execution"
          id="v3-train-panel-execution" role="tabpanel" aria-labelledby="v3-train-mode-execution">
          {(execHistory.error || execHistory.unsaved) && (
            <div className="v3-collection-alert v3-train-exec-error" role="alert">
              <p>{execHistory.error || "This attempt hasn’t saved yet."}</p>
              {execHistory.unsaved && <button type="button" className="v3-btn-secondary"
                data-testid="v3-exec-retry-save" disabled={execHistory.pending}
                onClick={() => { if (execHistory.unsaved) void execHistory.save(execHistory.unsaved); }}>
                Retry save
              </button>}
            </div>
          )}
          {execLoading ? (
            <div className="v3-train-skeleton" role="status" aria-label="Loading execution cases">
              <div className="v3-skel-diagram" />
              <div className="v3-skel-alg" />
            </div>
          ) : execError || exerciseError ? (
            <div className="v3-collection-alert" role="alert">
              <p>Could not prepare the verified execution case.</p>
              <button
                type="button"
                className="v3-btn-secondary"
                onClick={() => setExecReloadTick((n) => n + 1)}
              >
                <RefreshCw size={14} />
                <span>Retry</span>
              </button>
            </div>
          ) : !activeExecCase || !exercise ? (
            <div className="v3-train-skeleton" role="status">
              <div className="v3-skel-diagram" />
              <div className="v3-skel-alg" />
            </div>
          ) : (
            <div className="v3-exec-layout">
              <div className="v3-exec-case-stage">
                <h2 className="v3-exec-case-title">{exercise.caseName}</h2>
                <div className="v3-exec-case-figure">
                  <CaseVisual
                    collection={
                      (execFamily === "oll" ||
                      execFamily === "pll" ||
                      execFamily === "f2l" ||
                      execFamily === "cmll" ||
                      execFamily === "coll"
                        ? execFamily
                        : "oll") as LearnCollectionId
                    }
                    entry={
                      algorithmCases.find((c) => c.id === activeExecCase.id) ?? {
                        id: activeExecCase.id,
                        name: activeExecCase.name,
                        familyId: execFamily,
                        classification: activeExecCase.family.toUpperCase(),
                        corners: [],
                        edges: [],
                        variants: activeExecCase.variants,
                        references: [],
                        contentVersion: 1,
                        subgroup: activeExecCase.family.toUpperCase(),
                      }
                    }
                    size={112}
                  />
                </div>
                <div className="v3-exec-alg-info">
                  <div className="v3-exec-reference">
                    <span>Setup scramble</span>
                    <code className="v3-exec-setup v3-mono">{exercise.setup}</code>
                  </div>
                  <div className="v3-exec-reference is-secondary">
                    <span>Algorithm</span>
                    <code className="v3-primary-alg v3-mono" data-testid="v3-exec-alg">{exercise.notation}</code>
                  </div>
                </div>
              </div>

              <div className="v3-exec-timer-wrap">
                <ExecutionTimer
                  exercise={exercise}
                  enabled={
                    visible &&
                    routeMode === "execution" &&
                    !settingsOpen &&
                    !execHistory.loading &&
                    !execHistory.loadFailed &&
                    !execHistory.pending &&
                    !execHistory.unsaved
                  }
                  visible={visible && routeMode === "execution"}
                  preferences={preferences}
                  onActive={handleExecutionActive}
                  save={(attempt) => void execHistory.save(attempt)}
                  last={execStats?.rows[0]}
                />
              </div>

              {execStats && (
                <div className="v3-exec-stats-block">
                  <dl className="v3-baseline-metrics" aria-label="Execution statistics">
                    <div>
                      <dt>PB</dt>
                      <dd className="v3-mono">{formatStatistic(execStats.pb)}</dd>
                    </div>
                    <div>
                      <dt>Ao5</dt>
                      <dd className="v3-mono">{formatStatistic(execStats.ao5)}</dd>
                    </div>
                    <div>
                      <dt>Mean</dt>
                      <dd className="v3-mono">
                        {execStats.mean !== null ? formatTime(execStats.mean) : "—"}
                      </dd>
                    </div>
                    <div>
                      <dt>Count</dt>
                      <dd className="v3-mono">{execStats.total}</dd>
                    </div>
                  </dl>

                  {execStats.rows.length > 0 && (
                    <details className="v3-exec-history">
                      <summary>Recent attempts</summary>
                      <ul className="v3-exec-attempts" aria-label="Recent execution attempts">
                        {execStats.rows.slice(0, 8).map((row) => {
                          const res = effectiveResult(row);
                          const setPen = (p: Penalty) =>
                            void execHistory.penalty(
                              row.id,
                              row.manualPenalty === p ? "none" : p,
                            );
                          return (
                            <li key={row.id} className="v3-exec-attempt-row">
                              <span className="v3-mono">{res.label}</span>
                              <div className="v3-exec-row-actions">
                                <button
                                  type="button"
                                  className={`v3-mini-btn ${row.manualPenalty === "+2" ? "is-active" : ""}`}
                                  disabled={executionLocked}
                                  onClick={() => { if (!executionActiveRef.current) setPen("+2"); }}
                                >
                                  +2
                                </button>
                                <button
                                  type="button"
                                  className={`v3-mini-btn ${row.manualPenalty === "dnf" ? "is-active" : ""}`}
                                  disabled={executionLocked}
                                  onClick={() => { if (!executionActiveRef.current) setPen("dnf"); }}
                                >
                                  DNF
                                </button>
                                <button
                                  type="button"
                                  className="v3-mini-btn"
                                  aria-label="Delete execution attempt"
                                  disabled={executionLocked}
                                  onClick={() => { if (!executionActiveRef.current) void execHistory.remove(row.id); }}
                                >
                                  <Trash2 size={12} />
                                </button>
                              </div>
                            </li>
                          );
                        })}
                      </ul>
                    </details>
                  )}
                </div>
              )}
            </div>
          )}
        </div>
      )}
    </section>
  );
}
