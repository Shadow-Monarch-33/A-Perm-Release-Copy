import { ChoiceOption, ChoiceSelect } from "../../components/ui/ChoiceSelect";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useLocation, useNavigate } from "react-router";
import type { KPuzzle } from "cubing/kpuzzle";
import { puzzles } from "cubing/puzzles";
import {
  Check,
  Eye,
  RefreshCw,
  RotateCcw,
  Trash2,
  X as XIcon,
} from "lucide-react";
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

export function TrainView({
  visible,
  settingsOpen,
  preferences,
  onExecutionTimerActive,
}: {
  visible: boolean;
  settingsOpen: boolean;
  preferences: Preferences;
  onExecutionTimerActive: (active: boolean) => void;
}) {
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

  // Practice store (Recognition & Recall)
  const store = usePractice();
  const [allSessions, setAllSessions] = useState<Session[]>([]);
  const [sessionsLoaded, setSessionsLoaded] = useState(false);
  const [selectedPracticeCol, setSelectedPracticeCol] = useState<string>(() =>
    requestedCollection || requestedStage
      ? mapLearnCollectionToPractice(requestedCollection, requestedStage)
      : "full-oll",
  );

  useEffect(() => {
    if (requestedCollection || requestedStage) {
      setSelectedPracticeCol(
        mapLearnCollectionToPractice(requestedCollection, requestedStage),
      );
    }
  }, [requestedCollection, requestedStage]);
  const [kpuzzle, setKpuzzle] = useState<KPuzzle | null>(null);
  const [kpuzzleError, setKpuzzleError] = useState(false);
  const [recallTyped, setRecallTyped] = useState("");
  const questionStartRef = useRef<number>(performance.now());
  const autoStartKeyRef = useRef<string>("");

  // Execution state
  const execHistory = useExecutionHistory();
  const [execFamily, setExecFamily] = useState<string>(() =>
    executionFamilies.some((f) => f === requestedExecFamily)
      ? requestedExecFamily!
      : "oll",
  );
  const [execCasesList, setExecCasesList] = useState<ExecutionCase[]>([]);
  const [execLoading, setExecLoading] = useState(false);
  const [execError, setExecError] = useState(false);
  const [execReloadTick, setExecReloadTick] = useState(0);
  const [selectedExecCaseId, setSelectedExecCaseId] = useState<string>(
    () => requestedExecCase ?? "",
  );
  const [exercise, setExercise] = useState<Exercise | null>(null);
  const [exerciseError, setExerciseError] = useState(false);

  useEffect(() => {
    if (requestedExecFamily && executionFamilies.some((f) => f === requestedExecFamily)) {
      setExecFamily(requestedExecFamily);
    }
    if (requestedExecCase) {
      setSelectedExecCaseId(requestedExecCase);
    }
  }, [requestedExecFamily, requestedExecCase]);

  // Clear execution timer activity flag whenever leaving Execution mode
  useEffect(() => {
    if (routeMode !== "execution") {
      onExecutionTimerActive(false);
    }
  }, [routeMode, onExecutionTimerActive]);

  // Load 3x3 KPuzzle once for accurate AUF presentation
  useEffect(() => {
    let stale = false;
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
  }, []);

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
      if (store.pending) return;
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
    if (
      current &&
      current.config.length === 10 &&
      (current.status === "active" || current.status === "completed") &&
      current.config.mode === routeMode
    ) {
      return;
    }

    const matchesTarget =
      current &&
      current.status === "active" &&
      current.config.mode === routeMode &&
      current.config.collectionId === selectedPracticeCol;

    if (matchesTarget) return;

    const key = `${routeMode}:${selectedPracticeCol}:${current?.id ?? "none"}:${current?.status ?? "none"}`;
    if (autoStartKeyRef.current === key) return;
    autoStartKeyRef.current = key;

    const resumable10Q = allSessions
      .filter(
        (s) =>
          s.status === "active" &&
          s.config.length === 10 &&
          s.config.mode === routeMode &&
          s.config.collectionId === selectedPracticeCol,
      )
      .sort((a, b) => b.updatedAt - a.updatedAt)[0];

    if (resumable10Q) {
      void store.commit(resumable10Q);
      return;
    }

    void startPracticeSession(routeMode, selectedPracticeCol);
  }, [
    visible,
    routeMode,
    selectedPracticeCol,
    sessionsLoaded,
    allSessions,
    store,
    startPracticeSession,
  ]);

  // Reset typed recall and timing when question advances
  const currentQuestion = store.session?.question ?? null;
  useEffect(() => {
    setRecallTyped("");
    questionStartRef.current = performance.now();
  }, [currentQuestion?.id]);

  // Keyboard shortcuts 1-4 / Enter in Recognition when not typing in inputs
  const activeSession: Session | null = store.session;
  const activeAttempt = activeSession && currentQuestion
    ? activeSession.attempts.find((a) => a.id === currentQuestion.id)
    : undefined;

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

  const handleRecognizeAnswer = useCallback(
    async (choiceId: string) => {
      if (!activeSession || !currentQuestion || activeAttempt || store.pending) {
        return;
      }
      const restored = store.restoredId === currentQuestion.id;
      const ms = restored
        ? null
        : Math.max(0, Math.round(performance.now() - questionStartRef.current));
      await store.commit(answer(activeSession, choiceId, ms, restored));
    },
    [activeSession, currentQuestion, activeAttempt, store],
  );

  const handleNextPracticeQuestion = useCallback(async () => {
    if (!activeSession || store.pending) return;
    await store.commit(nextQuestion(activeSession));
  }, [activeSession, store]);

  useEffect(() => {
    if (!visible || routeMode !== "recognition") return;
    if (!activeSession || !currentQuestion) return;
    if (settingsOpen) return;

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.metaKey || e.ctrlKey || e.altKey) return;
      if (document.querySelector('[role="dialog"], [aria-modal="true"]')) return;
      const target = e.target as HTMLElement | null;
      if (
        target &&
        (target.tagName === "INPUT" ||
          target.tagName === "SELECT" ||
          target.tagName === "TEXTAREA" ||
          target.tagName === "BUTTON" ||
          target.tagName === "A" ||
          target.tagName === "SUMMARY" ||
          target.isContentEditable ||
          Boolean(
            target.closest(
              'button, a, input, select, textarea, [role="button"], [role="dialog"], [aria-modal="true"]',
            ),
          ))
      ) {
        return;
      }
      if (!activeAttempt && ["1", "2", "3", "4"].includes(e.key)) {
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
    if (execHistory.pending) return;
    if (nextMode === "execution") {
      onExecutionTimerActive(false);
    }
    navigate(pathForTrainMode(nextMode, location.search));
  }

  return (
    <section
      className="v3-stage-container v3-train-page"
      hidden={!visible}
      data-testid="v3-screen-train"
      data-timer-shortcuts={routeMode === "execution" ? undefined : "off"}
    >
      <header className="v3-train-head">
        <h1 data-v3-screen-heading>Train</h1>
        <div className="v3-segmented" role="tablist" aria-label="Training modes">
          {(["recognition", "recall", "execution"] as const).map((tab) => {
            const active = routeMode === tab;
            const label =
              tab === "recognition"
                ? "Recognition"
                : tab === "recall"
                  ? "Recall"
                  : "Execution";
            return (
              <button
                key={tab}
                type="button"
                role="tab"
                aria-selected={active}
                className={`v3-seg-btn ${active ? "is-active" : ""}`}
                data-testid={`v3-train-tab-${tab}`}
                onClick={() => switchTrainTab(tab)}
              >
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
                      onClick={() => {
                        setExecFamily(fam);
                        setSelectedExecCaseId("");
                      }}
                    >
                      {fam.toUpperCase()}
                    </button>
                  ))}
                </div>
              </div>

              {execCasesList.length > 0 && (
                <ChoiceSelect
                  className="v3-train-select"
                  aria-label="Execution target case"
                  value={activeExecCase?.id ?? ""}
                  onValueChange={(value) => setSelectedExecCaseId(value)}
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
                      onClick={() => {
                        setSelectedPracticeCol(col.id);
                        autoStartKeyRef.current = "";
                        void startPracticeSession(routeMode, col.id);
                      }}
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
                    disabled={store.pending}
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
                    {reviewPlan.kind === "missed"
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
                      <span className="v3-mono">
                        {Math.round(practiceStats.percent)}% accuracy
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
                  <button
                    type="button"
                    className="v3-icon-btn"
                    title="Reset practice session"
                    aria-label="Reset practice session"
                    disabled={store.pending}
                    onClick={() => {
                      autoStartKeyRef.current = "";
                      void startPracticeSession(routeMode, selectedPracticeCol);
                    }}
                  >
                    <RotateCcw size={14} />
                  </button>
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
          <p>3×3 puzzle model failed to load for live AUF diagrams.</p>
        </div>
      )}

      {/* RECOGNITION & RECALL SHARED CENTRAL STAGE */}
      {routeMode !== "execution" && (
        <div className="v3-train-room v3-train-workspace" data-testid={`v3-train-room-${routeMode}`}>
          {store.session?.config.length === 10 &&
          store.session.status === "completed" &&
          store.session.config.mode === routeMode ? (
            (() => {
              const completed = store.session;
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
          ) : !activeSession || !currentQuestion || !pres ? (
            <div className="v3-train-skeleton" role="status" aria-label="Preparing training question">
              <div className="v3-skel-diagram" />
              <div className="v3-skel-line" />
            </div>
          ) : (
            <div className="v3-train-stage">
              <div className="v3-train-cube-center">
                <div className="v3-train-cube-mat">
                  <CaseDiagram
                    entry={pres.entry}
                    focus={
                      activeSession.config.collectionId === "eo" ||
                      activeSession.config.collectionId === "cp"
                        ? activeSession.config.collectionId
                        : undefined
                    }
                    label={
                      routeMode === "recognition" &&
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
                    <p className="v3-train-prompt">Identify the case</p>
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
                          disabled={Boolean(activeAttempt) || store.pending}
                          data-testid={`v3-train-choice-${choiceId}`}
                          onClick={() => void handleRecognizeAnswer(choiceId)}
                        >
                          <span className="v3-choice-key v3-mono">{idx + 1}</span>
                          <span className="v3-choice-label">{displayName}</span>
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
                        disabled={store.pending}
                        onClick={() => void handleNextPracticeQuestion()}
                      >
                        Next Case
                      </button>
                    </div>
                  )}
                </div>
              ) : (
                <div className="v3-recall-panel">
                  <p className="v3-train-prompt">
                    Recall the moves before revealing
                  </p>
                  <input
                    type="text"
                    className="v3-recall-input v3-mono"
                    value={recallTyped}
                    onChange={(e) => setRecallTyped(e.target.value)}
                    placeholder="Optional scratchpad…"
                    aria-label="Recall algorithm scratchpad"
                    data-testid="v3-recall-input"
                  />

                  {!currentQuestion.revealed ? (
                    <button
                      type="button"
                      className="v3-btn-primary"
                      data-testid="v3-recall-reveal-btn"
                      disabled={store.pending}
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
                  ) : (
                    <div className="v3-recall-revealed" data-testid="v3-recall-answer">
                      <code className="v3-primary-alg v3-mono">
                        {pres.variant.notation}
                      </code>
                      <div className="v3-recall-grade-row">
                        <button
                          type="button"
                          className="v3-btn-primary"
                          data-testid="v3-recall-got-btn"
                          disabled={store.pending}
                          onClick={async () => {
                            const updated = answer(activeSession, "got", null, false);
                            await store.commit(nextQuestion(updated));
                          }}
                        >
                          <Check size={15} />
                          <span>Got it</span>
                        </button>
                        <button
                          type="button"
                          className="v3-btn-secondary"
                          data-testid="v3-recall-missed-btn"
                          disabled={store.pending}
                          onClick={async () => {
                            const updated = answer(activeSession, "missed", null, false);
                            await store.commit(nextQuestion(updated));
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
        <div className="v3-train-room v3-train-workspace" data-testid="v3-train-room-execution">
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
                  <h2>{exercise.caseName}</h2>
                  <code className="v3-primary-alg v3-mono" data-testid="v3-exec-alg">
                    {exercise.notation}
                  </code>
                  <p className="v3-exec-setup v3-mono">
                    Setup: {exercise.setup}
                  </p>
                </div>
              </div>

              <div className="v3-exec-timer-wrap">
                <ExecutionTimer
                  exercise={exercise}
                  enabled={
                    visible &&
                    routeMode === "execution" &&
                    !settingsOpen &&
                    !execHistory.pending &&
                    !execHistory.unsaved
                  }
                  visible={visible && routeMode === "execution"}
                  preferences={preferences}
                  onActive={onExecutionTimerActive}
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
                                  onClick={() => setPen("+2")}
                                >
                                  +2
                                </button>
                                <button
                                  type="button"
                                  className={`v3-mini-btn ${row.manualPenalty === "dnf" ? "is-active" : ""}`}
                                  onClick={() => setPen("dnf")}
                                >
                                  DNF
                                </button>
                                <button
                                  type="button"
                                  className="v3-mini-btn"
                                  aria-label="Delete execution attempt"
                                  onClick={() => void execHistory.remove(row.id)}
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
