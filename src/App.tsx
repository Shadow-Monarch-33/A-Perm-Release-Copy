import {
  lazy,
  Suspense,
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import { Shell } from "./components/Shell";
import { Scramble, ScramblePreviewControl } from "./components/Scramble";
import { SessionSelector } from "./components/SessionSelector";
import { History } from "./components/History";
import { Settings } from "./components/Settings";
import { Statistics } from "./components/Statistics";
import { TimerWorkspace } from "./components/TimerWorkspace";
import { useTheme } from "./hooks/useTheme";
import { usePreferences } from "./hooks/usePreferences";
import { useSolves } from "./hooks/useSolves";
import { useSessions } from "./hooks/useSessions";
import { defaultSessionId } from "./data/solves";
import { latestScrambleRequest } from "./core/scramble";
import type { Penalty } from "./core/penalties";
import type { EventId } from "./core/events";
import type { ExecutionTarget } from "./execution/exercises";

const Analytics = lazy(() =>
  import("./analytics/Analytics").catch(() => ({
    default: () => (
      <p role="alert">Analytics could not load. Reload to try again.</p>
    ),
  })),
);
const Algorithms = lazy(() =>
  import("./algorithms/Algorithms").catch(() => ({
    default: () => (
      <p role="alert">
        The library could not load. Return to Timer or reload this page to try
        again.
      </p>
    ),
  })),
);
const Practice = lazy(() =>
  import("./practice/Practice").catch(() => ({
    default: () => <p role="alert">Practice could not load. Reload to try again.</p>,
  })),
);
const Multiplayer = lazy(() =>
  import("./multiplayer/Multiplayer").catch(() => ({
    default: () => (
      <p role="alert">Multiplayer could not load. Reload to try again.</p>
    ),
  })),
);

function readInitialRoomParam(): string | null {
  if (typeof window === "undefined") return null;
  const raw = new URLSearchParams(window.location.search).get("room");
  if (!raw) return null;
  const clean = raw.trim().toUpperCase();
  return /^[A-Z0-9]{6}$/.test(clean) ? clean : null;
}

export default function App() {
  const [initialRoomCode, setInitialRoomCode] = useState<string | null>(() =>
    readInitialRoomParam(),
  );
  const { preferences, update, error: preferencesError } = usePreferences();
  const theme = useTheme(preferences.theme);
  const history = useSolves();
  const currentEvent = preferences.currentEvent ?? "333";
  const sessions = useSessions(currentEvent, history.solves);
  const [scramble, setScramble] = useState("");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(false);
  const [dialogOpen, setDialogOpen] = useState(false);
  const [sessionOpen, setSessionOpen] = useState(false);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [completedSolveId, setCompletedSolveId] = useState<string | null>(null);
  const [penaltyTarget, setPenaltyTarget] = useState<string | null>(null);
  const [active, setActive] = useState(false);
  const [destination, setDestination] = useState<
    "timer" | "analytics" | "algorithms" | "practice" | "multiplayer"
  >(() => (initialRoomCode ? "multiplayer" : "timer"));
  const [analyticsVisited, setAnalyticsVisited] = useState(false);
  const [practiceLaunch, setPracticeLaunch] = useState<{
    id?: string;
    serial: number;
    execution?: ExecutionTarget;
  }>();
  const [practiceVisited, setPracticeVisited] = useState(false);
  const [libraryVisited, setLibraryVisited] = useState(false);
  const [multiplayerVisited, setMultiplayerVisited] = useState(() =>
    Boolean(initialRoomCode),
  );
  const request = useRef(latestScrambleRequest());
  const attemptContextRef = useRef<{ eventId: EventId; sessionId: string } | null>(null);
  const [reloadRecovery, setReloadRecovery] = useState<{
    wallSeconds: number;
    eventId: EventId;
  } | null>(() => {
    try {
      const raw = sessionStorage.getItem("aperm-active-attempt-v1");
      if (!raw) return null;
      sessionStorage.removeItem("aperm-active-attempt-v1");
      const parsed = JSON.parse(raw) as {
        startedWallMs?: number;
        eventId?: EventId;
      };
      if (
        typeof parsed.startedWallMs === "number" &&
        Date.now() - parsed.startedWallMs < 2 * 60 * 60 * 1000
      ) {
        return {
          wallSeconds: Math.max(0.1, (Date.now() - parsed.startedWallMs) / 1000),
          eventId: parsed.eventId ?? "333",
        };
      }
    } catch {
      // ignore storage errors
    }
    return null;
  });

  const refresh = useCallback((targetEvent: EventId = currentEvent) => {
    setLoading(true);
    setError(false);
    void request.current(
      targetEvent,
      (value: string) => {
        setScramble(value);
        setLoading(false);
      },
      () => {
        setError(true);
        setLoading(false);
      },
    );
  }, [currentEvent]);

  useEffect(() => {
    refresh(currentEvent);
  }, [currentEvent, refresh]);

  const changeEvent = (nextEvent: EventId) => {
    if (active) return; // switching protection during solve
    update({ currentEvent: nextEvent });
    refresh(nextEvent);
  };

  const complete = (
    duration: number,
    exactScramble: string,
    inspectionPenalty: Penalty,
    inspectionDuration?: number,
  ) => {
    const ctx = attemptContextRef.current ?? {
      eventId: currentEvent,
      sessionId: sessions.activeSessionId,
    };
    const id = crypto.randomUUID();
    setCompletedSolveId(id);
    setPenaltyTarget(id);
    void history.save({
      id,
      duration,
      scramble: exactScramble,
      completedAt: Date.now(),
      resultVersion: 2,
      inspectionPenalty,
      manualPenalty: "none",
      eventId: ctx.eventId,
      sessionId: ctx.sessionId,
      ...(inspectionDuration !== undefined ? { inspectionDuration } : {}),
    });
    refresh(ctx.eventId);
  };

  const sessionSolves = useMemo(
    () =>
      history.solves.filter((s) => {
        const ev = s.eventId ?? "333";
        const sid = s.sessionId ?? defaultSessionId(ev);
        return ev === currentEvent && sid === sessions.activeSessionId;
      }),
    [history.solves, currentEvent, sessions.activeSessionId],
  );

  const locked = active || history.pending;
  const enabled =
    destination === "timer" &&
    !!scramble &&
    !loading &&
    !error &&
    !history.loading &&
    !history.pending &&
    !history.unsaved &&
    !dialogOpen &&
    !sessionOpen &&
    !settingsOpen;

  return (
    <Shell
      collapsed={preferences.sidebarCollapsed}
      setCollapsed={(sidebarCollapsed) => update({ sidebarCollapsed })}
      renderHistory={(host) => (
        <History
          host={host}
          solves={sessionSolves}
          activeEvent={currentEvent}
          activeSessionName={sessions.activeSession?.name}
          loading={history.loading}
          locked={locked}
          remove={history.remove}
          clear={() => history.clear(currentEvent, sessions.activeSessionId)}
          onDialog={setDialogOpen}
          setPenalty={history.setPenalty}
        />
      )}
      scramble={
        <Scramble
          value={scramble}
          loading={loading}
          error={error}
          locked={active}
          refresh={() => refresh(currentEvent)}
          currentEvent={currentEvent}
          onEventChange={changeEvent}
          sessionControl={
            <SessionSelector
              currentEvent={currentEvent}
              sessions={sessions.sessionsForEvent(currentEvent, true)}
              activeSessionId={sessions.activeSessionId}
              solves={history.solves}
              disabled={locked}
              onSelect={(id) => sessions.selectSession(currentEvent, id)}
              onCreate={(name) => sessions.createSession(currentEvent, name)}
              onRename={sessions.renameSession}
              onArchive={sessions.archiveSession}
              onRestore={sessions.restoreSession}
              onOpenChange={setSessionOpen}
            />
          }
        />
      }
      theme={theme}
      destination={destination}
      navigate={(next) => {
        if (!active) {
          setDestination(next);
          if (next === "analytics") setAnalyticsVisited(true);
          if (next === "algorithms") setLibraryVisited(true);
          if (next === "practice") setPracticeVisited(true);
          if (next === "multiplayer") setMultiplayerVisited(true);
        }
      }}
      toggle={() => update({ theme: theme === "light" ? "dark" : "light" })}
      locked={active}
      openSettings={() => setSettingsOpen(true)}
    >
      <div className="timer-page" hidden={destination !== "timer"}>
        <div className="timer-layout">
          <div className="timer-stack">
            <TimerWorkspace
              scramble={scramble}
              enabled={enabled}
              preferences={preferences}
              onActive={(next) => {
                setActive(next);
                if (next) {
                  setReloadRecovery(null);
                  attemptContextRef.current = {
                    eventId: currentEvent,
                    sessionId: sessions.activeSessionId,
                  };
                  try {
                    sessionStorage.setItem(
                      "aperm-active-attempt-v1",
                      JSON.stringify({
                        startedWallMs: Date.now(),
                        eventId: currentEvent,
                        sessionId: sessions.activeSessionId,
                      }),
                    );
                  } catch {
                    // ignore
                  }
                  setPenaltyTarget(null);
                } else {
                  attemptContextRef.current = null;
                  try {
                    sessionStorage.removeItem("aperm-active-attempt-v1");
                  } catch {
                    // ignore
                  }
                }
              }}
              complete={complete}
              lastSolve={
                sessionSolves.find((s) => s.id === completedSolveId) ??
                (history.unsaved?.id === completedSolveId
                  ? history.unsaved
                  : undefined)
              }
            />
            <div className="post-solve-slot">
              {penaltyTarget &&
                sessionSolves.some((s) => s.id === penaltyTarget) &&
                !active && (
                  <div className="post-solve-actions" aria-label="Result penalty">
                    {([
                      ["none", "OK"],
                      ["+2", "+2"],
                      ["dnf", "DNF"],
                    ] as const).map(([value, label]) => (
                      <button
                        key={value}
                        className={`result-${value}`}
                        disabled={locked}
                        onClick={async () => {
                          const id = penaltyTarget;
                          if (await history.setPenalty(id, value))
                            setPenaltyTarget((current) =>
                              current === id ? null : current,
                            );
                        }}
                      >
                        {label}
                      </button>
                    ))}
                    {sessionSolves.find((s) => s.id === penaltyTarget)
                      ?.inspectionPenalty !== "none" && (
                      <span>Inspection penalty retained</span>
                    )}
                  </div>
                )}
            </div>
            <Statistics solves={sessionSolves} />
          </div>
        </div>
        <ScramblePreviewControl
          value={scramble}
          loading={loading}
          error={error}
          eventId={currentEvent}
        />
      </div>
      {analyticsVisited && (
        <div hidden={destination !== "analytics"}>
          <Suspense fallback={<p role="status">Loading analytics…</p>}>
            <Analytics
              currentEvent={currentEvent}
              onEventChange={changeEvent}
              solves={history.solves}
              sessions={sessions.sessions}
              activeSessionId={sessions.activeSessionId}
              onSelectSession={sessions.selectSession}
              onCreateSession={sessions.createSession}
              onRenameSession={sessions.renameSession}
              onArchiveSession={sessions.archiveSession}
              onRestoreSession={sessions.restoreSession}
              onGoToTimer={() => setDestination("timer")}
              onDialog={setDialogOpen}
            />
          </Suspense>
        </div>
      )}
      {libraryVisited && (
        <div hidden={destination !== "algorithms"}>
          <Suspense fallback={<p role="status">Loading algorithm library…</p>}>
            <Algorithms
              viewerAllowed={destination !== "practice"}
              onExecution={(target) => {
                setPracticeLaunch((previous) => ({
                  execution: target,
                  serial: (previous?.serial ?? 0) + 1,
                }));
                setPracticeVisited(true);
                setDestination("practice");
              }}
              visible={destination === "algorithms"}
              onPractice={(id) => {
                setPracticeLaunch((previous) => ({
                  id,
                  serial: (previous?.serial ?? 0) + 1,
                }));
                setPracticeVisited(true);
                setDestination("practice");
              }}
            />
          </Suspense>
        </div>
      )}
      {practiceVisited && (
        <div hidden={destination !== "practice"}>
          <Suspense fallback={<p role="status">Loading practice…</p>}>
            <Practice
              preferences={preferences}
              onActive={setActive}
              launch={practiceLaunch}
              visible={destination === "practice"}
              blocked={settingsOpen || dialogOpen}
            />
          </Suspense>
        </div>
      )}
      {multiplayerVisited && (
        <div hidden={destination !== "multiplayer"}>
          <Suspense fallback={<p role="status">Loading multiplayer…</p>}>
            <Multiplayer
              preferences={preferences}
              initialRoomCode={initialRoomCode}
              isVisible={destination === "multiplayer"}
              onClearRoomParam={() => {
                setInitialRoomCode(null);
                if (typeof window !== "undefined") {
                  const url = new URL(window.location.href);
                  if (url.searchParams.has("room")) {
                    url.searchParams.delete("room");
                    window.history.replaceState({}, "", url.toString());
                  }
                }
              }}
              onActiveChange={setActive}
            />
          </Suspense>
        </div>
      )}
      {(history.error || preferencesError) && (
        <div role="alert" className="error-banner">
          {history.error || preferencesError}
          {history.unsaved && (
            <button
              disabled={history.pending}
              onClick={() => void history.save(history.unsaved!)}
            >
              Retry saving solve
            </button>
          )}
        </div>
      )}
      {reloadRecovery && !history.error && !preferencesError && (
        <div role="status" className="error-banner recovery-banner">
          <span>
            Previous solve was interrupted by a page reload (~
            {reloadRecovery.wallSeconds.toFixed(1)}s wall-clock). Not saved automatically.
          </span>
          <button type="button" onClick={() => setReloadRecovery(null)}>
            Dismiss
          </button>
        </div>
      )}
      <Settings
        open={settingsOpen}
        close={() => setSettingsOpen(false)}
        preferences={preferences}
        update={update}
      />
    </Shell>
  );
}
