import {
  lazy,
  Suspense,
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  useSyncExternalStore,
} from "react";
import { Outlet, useLocation, useNavigate } from "react-router";
import { ListOrdered, X } from "lucide-react";
import { AppLayout } from "./app/AppLayout";
import { Scramble, ScramblePreviewControl } from "./components/Scramble";
import { SessionSelector } from "./components/SessionSelector";
import { TimerSidebarPanel } from "./components/TimerSidebarPanel";
import { Settings } from "./components/Settings";
import { TimerWorkspace } from "./components/TimerWorkspace";
import { Dialog } from "./components/ui/Dialog";
import { focusTimerSurface } from "./input/focus";
import { useTheme } from "./hooks/useTheme";
import { useOptionalInputCoordinator } from "./input/InputProvider";
import { usePreferences } from "./hooks/usePreferences";
import { useSolves } from "./hooks/useSolves";
import { useSessions } from "./hooks/useSessions";
import { defaultSessionId, type Solve } from "./data/solves";
import { latestScrambleRequest } from "./core/scramble";
import type { Penalty } from "./core/penalties";
import type { EventId } from "./core/events";
import { generateCubingHandle, isValidCubingHandle } from "./core/pseudonym";
import type { ExecutionTarget } from "./execution/exercises";
import { usePublicationSync } from "./community/usePublicationSync";
import { ChallengesLoader } from "./challenges/ChallengesLoader";
import { useActivity, useSyncActivity } from "./app/ActivityProvider";
import { NavigationGuard } from "./app/NavigationGuard";
import { UpdateNotice } from "./pwa/UpdateNotice";
import {
  getPendingShareHash,
  peekLegacyShareType,
  setPendingShareHash,
  subscribePendingShare,
} from "./app/legacyLinks";
import {
  competeSubmodeFromPathname,
  destinationFromPathname,
  isLegalPath,
  legalSectionFromPathname,
  pathForCompeteSubmode,
  pathForDestination,
  pathForLegalSection,
  pathForPracticeMode,
  pathForProgressSubview,
  practiceModeFromPathname,
  progressSubviewFromPathname,
  roomCodeFromPathname,
  stripV2Prefix,
  type CompeteRouteSubmode,
  type LegalSection,
} from "./app/routePaths";

const Analytics = lazy(() =>
  import("./analytics/Analytics").catch(() => ({
    default: () => (
      <p role="alert">Analytics could not load. Reload to try again.</p>
    ),
  })),
);
const Algorithms = import.meta.env.DEV
  ? lazy(() =>
      import("./algorithms/Algorithms").catch(() => ({
        default: () => (
          <p role="alert">
            The library could not load. Return to Timer or reload this page to try again.
          </p>
        ),
      })),
    )
  : null;
const Practice = lazy(() =>
  import("./practice/Practice").catch(() => ({
    default: () => <p role="alert">Practice could not load. Reload to try again.</p>,
  })),
);
const Multiplayer = lazy(() =>
  import("./multiplayer/BattleModes").catch(() => ({
    default: () => (
      <p role="alert">Multiplayer could not load. Reload to try again.</p>
    ),
  })),
);
const LegalPage = lazy(() =>
  import("./legal/LegalPage").catch(() => ({
    default: () => (
      <p role="alert">Legal and privacy details could not load. Reload to try again.</p>
    ),
  })),
);
export default function App({ routePrefix = "" }: { routePrefix?: string } = {}) {
  const location = useLocation();
  const rawNavigate = useNavigate();
  const appPathname =
    routePrefix && location.pathname.startsWith(routePrefix)
      ? stripV2Prefix(location.pathname)
      : location.pathname;
  const routerNavigate = useCallback(
    (to: string, opts?: { replace?: boolean }) => {
      if (routePrefix && to.startsWith("/")) {
        rawNavigate(`${routePrefix}${to}`, opts);
        return;
      }
      rawNavigate(to, opts);
    },
    [rawNavigate, routePrefix],
  );
  const activity = useActivity();
  const pendingShareHash = useSyncExternalStore(
    subscribePendingShare,
    getPendingShareHash,
  );
  const shareType = pendingShareHash
    ? peekLegacyShareType(pendingShareHash)
    : null;
  const consumePendingShareHash = useCallback(() => {
    setPendingShareHash(null);
  }, []);

  const destination = destinationFromPathname(appPathname);
  const onLegalRoute = isLegalPath(appPathname);
  const legalSection = legalSectionFromPathname(appPathname);
  const practiceRouteMode = practiceModeFromPathname(appPathname);
  const competeSubmode = competeSubmodeFromPathname(appPathname);
  const progressSubview = progressSubviewFromPathname(appPathname);
  const routeRoomCode = roomCodeFromPathname(appPathname);

  const {
    preferences,
    update,
    reload: reloadPreferences,
    error: preferencesError,
  } = usePreferences();
  const theme = useTheme(preferences.theme);
  const history = useSolves();
  const currentEvent = preferences.currentEvent ?? "333";
  const sessions = useSessions(currentEvent, history.solves);
  const [scramble, setScramble] = useState("");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(false);
  const [dialogOpen, setDialogOpen] = useState(false);
  const [mobileDrawerOpen, setMobileDrawerOpen] = useState(false);
  const [sessionOpen, setSessionOpen] = useState(false);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [scrambleModalOpen, setScrambleModalOpen] = useState(false);
  const [completedSolveId, setCompletedSolveId] = useState<string | null>(null);
  const [penaltyTarget, setPenaltyTarget] = useState<string | null>(null);

  const [soloActive, setSoloActive] = useState(false);
  const [practiceActive, setPracticeActive] = useState(false);
  const [battleActive, setBattleActive] = useState(false);
  const [battleRoomJoined, setBattleRoomJoined] = useState(false);
  const [challengesActive, setChallengesActive] = useState(false);

  useSyncActivity("solo-timer", soloActive, "timer", "Solo timer");
  useSyncActivity("practice-activity", practiceActive, "timer", "Practice session");
  useSyncActivity("battle-timer", battleActive, "timer", "Battle timer");
  useSyncActivity("battle-room", battleRoomJoined, "room", "Live Battle room");
  useSyncActivity(
    "challenges-timer",
    challengesActive,
    "timer",
    "Challenge or Ghost Race timer",
  );

  const active = activity.hasActiveTimer;
  const [analyticsVisited, setAnalyticsVisited] = useState(
    () => destination === "progress",
  );
  const [practiceLaunch, setPracticeLaunch] = useState<{
    id?: string;
    serial: number;
    execution?: ExecutionTarget;
  }>();
  const [practiceVisited, setPracticeVisited] = useState(
    () => destination === "practice",
  );
  const [libraryVisited, setLibraryVisited] = useState(
    () => destination === "algorithms",
  );
  const [multiplayerVisited, setMultiplayerVisited] = useState(
    () =>
      (destination === "compete" && competeSubmode !== "challenges") ||
      Boolean(routeRoomCode) ||
      shareType === "ghost",
  );
  const [challengesVisited, setChallengesVisited] = useState(
    () =>
      (destination === "compete" && competeSubmode === "challenges") ||
      shareType === "challenge",
  );

  if (destination === "progress" && !analyticsVisited) {
    setAnalyticsVisited(true);
  }
  if (destination === "practice" && !practiceVisited) {
    setPracticeVisited(true);
  }
  if (destination === "algorithms" && !libraryVisited) {
    setLibraryVisited(true);
  }
  if (
    ((destination === "compete" && competeSubmode !== "challenges") ||
      Boolean(routeRoomCode) ||
      shareType === "ghost") &&
    !multiplayerVisited
  ) {
    setMultiplayerVisited(true);
  }
  if (
    ((destination === "compete" && competeSubmode === "challenges") ||
      shareType === "challenge") &&
    !challengesVisited
  ) {
    setChallengesVisited(true);
  }
  const request = useRef(latestScrambleRequest());
  const coordinator = useOptionalInputCoordinator();
  const attemptContextRef = useRef<{ eventId: EventId; sessionId: string } | null>(null);
  const lastAlgorithmsPathRef = useRef<string>("/algorithms");
  if (appPathname.startsWith("/algorithms")) {
    lastAlgorithmsPathRef.current = appPathname + location.search;
  }
  const publication = usePublicationSync({
    sharePublicSolves: preferences.sharePublicSolves,
    publicDisplayName: preferences.publicDisplayName ?? "",
  });
  useEffect(() => {
    if (
      preferences.sharePublicSolves &&
      !isValidCubingHandle(preferences.publicDisplayName)
    ) {
      update({ publicDisplayName: generateCubingHandle() });
    }
  }, [preferences.sharePublicSolves, preferences.publicDisplayName, update]);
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

  const prevRouteScreenRef = useRef<string>(onLegalRoute ? "legal" : destination);
  useEffect(() => {
    const screenKey = onLegalRoute ? "legal" : destination;
    if (prevRouteScreenRef.current === screenKey) return;
    prevRouteScreenRef.current = screenKey;
    if (active || coordinator?.hasOpenOverlay()) return;
    if (!onLegalRoute && destination === "timer" && document.activeElement?.id === "timer") {
      return;
    }

    let cancelled = false;
    let observer: MutationObserver | null = null;
    const focusRouteHeading = (): boolean => {
      if (cancelled || active || coordinator?.hasOpenOverlay()) return true;
      const container = document.querySelector<HTMLElement>(
        `[data-screen="${screenKey}"]`,
      );
      if (!container || container.hidden) return false;
      if (
        document.activeElement &&
        container.contains(document.activeElement)
      ) {
        return true;
      }
      const heading = container.querySelector<HTMLElement>(
        "[data-route-heading], h1, h2",
      );
      if (!heading) return false;
      if (!heading.hasAttribute("tabindex")) {
        heading.setAttribute("tabindex", "-1");
      }
      heading.focus({ preventScroll: true });
      return document.activeElement === heading;
    };

    if (!focusRouteHeading()) {
      const targetRoot =
        document.querySelector<HTMLElement>(`[data-screen="${screenKey}"]`) ??
        document.querySelector<HTMLElement>("main") ??
        document.body;
      if (targetRoot && typeof MutationObserver !== "undefined") {
        observer = new MutationObserver(() => {
          if (focusRouteHeading()) {
            observer?.disconnect();
            observer = null;
          }
        });
        observer.observe(targetRoot, { childList: true, subtree: true });
      }
    }

    return () => {
      cancelled = true;
      observer?.disconnect();
    };
  }, [destination, onLegalRoute, active, coordinator]);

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
    const solveRecord: Solve = {
      id,
      duration,
      scramble: exactScramble,
      completedAt: Date.now(),
      resultVersion: 2 as const,
      inspectionPenalty,
      manualPenalty: "none" as const,
      eventId: ctx.eventId,
      sessionId: ctx.sessionId,
      ...(inspectionDuration !== undefined ? { inspectionDuration } : {}),
    };
    const priorSnapshot = history.solves;
    void history.save(solveRecord);
    // Wait for OK/+2/DNF confirmation (or next solve/navigation) before publishing.
    publication.stagePendingSolve(solveRecord, priorSnapshot);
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
    !onLegalRoute &&
    !!scramble &&
    !loading &&
    !error &&
    !history.loading &&
    !history.pending &&
    !history.unsaved &&
    !dialogOpen &&
    !mobileDrawerOpen &&
    !sessionOpen &&
    !settingsOpen &&
    !scrambleModalOpen;

  const handleDeleteSession = async (eventId: EventId, sessionId: string) => {
    const target = sessions.sessions.find(
      (s) => s.id === sessionId && s.eventId === eventId,
    );
    if (!target) return;
    const remainingActive = sessions
      .sessionsForEvent(eventId, false)
      .filter((s) => s.id !== sessionId);
    if (!target.archived && remainingActive.length === 0) return;
    await history.clear(eventId, sessionId);
    sessions.deleteSession(sessionId);
  };

  const sessionSelectorNode = (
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
      onDelete={(id) => handleDeleteSession(currentEvent, id)}
      onOpenChange={setSessionOpen}
    />
  );

  const handleSetHistoryPenalty = async (id: string, value: Penalty) => {
    const ok = await history.setPenalty(id, value);
    if (!ok) return false;
    const target = history.solves.find((s) => s.id === id);
    if (target) {
      publication.syncSolvedPenalty(target, value, history.solves);
    }
    return true;
  };

  const timerSidebarNode = (
    <TimerSidebarPanel
      solves={sessionSolves}
      activeSessionName={sessions.activeSession?.name}
      loading={history.loading}
      locked={locked}
      remove={history.remove}
      clear={() => history.clear(currentEvent, sessions.activeSessionId)}
      onDialog={setDialogOpen}
      setPenalty={handleSetHistoryPenalty}
      sessionControl={sessionSelectorNode}
    />
  );

  return (
    <AppLayout
      collapsed={preferences.sidebarCollapsed}
      setCollapsed={(sidebarCollapsed) => update({ sidebarCollapsed })}
      timerSidebar={timerSidebarNode}
      scramble={
        <Scramble
          value={scramble}
          loading={loading}
          error={error}
          locked={active}
          refresh={() => refresh(currentEvent)}
          currentEvent={currentEvent}
          onEventChange={changeEvent}
          onOptionsOpenChange={setScrambleModalOpen}
        />
      }
      theme={theme}
      destination={destination}
      currentPath={appPathname}
      isSecondaryRoute={onLegalRoute}
      navigate={(next) => {
        if (active) return;
        if (next === destination && !onLegalRoute) {
          if (next === "algorithms" && appPathname !== "/algorithms") {
            routerNavigate("/algorithms");
          }
          return;
        }
        publication.flushPending();
        if (next === "algorithms") {
          routerNavigate(lastAlgorithmsPathRef.current);
          return;
        }
        routerNavigate(pathForDestination(next));
      }}
      navigatePath={(nextPath) => {
        if (active) return;
        const nextDest = destinationFromPathname(nextPath);
        if (nextDest !== destination) {
          publication.flushPending();
        }
        if (nextDest === "progress") setAnalyticsVisited(true);
        if (nextDest === "algorithms") setLibraryVisited(true);
        if (nextDest === "practice") setPracticeVisited(true);
        if (nextDest === "compete") setMultiplayerVisited(true);
        routerNavigate(nextPath);
      }}
      toggle={() => update({ theme: theme === "light" ? "dark" : "light" })}
      locked={activity.isLocked}
      openSettings={() => setSettingsOpen(true)}
    >
      <NavigationGuard />
      <UpdateNotice />
      <Outlet />
      {onLegalRoute && (
        <Suspense fallback={<p role="status">Loading legal details…</p>}>
          <LegalPage
            section={legalSection}
            onNavigateSection={(nextSection: LegalSection) =>
              routerNavigate(pathForLegalSection(nextSection))
            }
            onBack={() => routerNavigate("/timer")}
            backLabel="Back to Timer"
            onOpenSettings={() => setSettingsOpen(true)}
          />
        </Suspense>
      )}
      <div className="timer-page" data-screen="timer" hidden={destination !== "timer" || onLegalRoute}>
        <div className="timer-primary">
          <div className="timer-layout">
            <TimerWorkspace
              scramble={scramble}
              enabled={enabled}
              visible={destination === "timer" && !onLegalRoute}
              preferences={preferences}
              onActive={(next) => {
                setSoloActive(next);
                if (next) {
                  publication.flushPending();
                  publication.beginNewAttempt();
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
              penaltySolve={
                penaltyTarget && !active
                  ? sessionSolves.find((s) => s.id === penaltyTarget)
                  : undefined
              }
              penaltyLocked={locked}
              sessionSolves={sessionSolves}
              publicationStatus={publication.status}
              onRetryPublication={publication.retryLastFailed}
              onDismissPublication={publication.dismissStatus}
              onSelectPenalty={async (targetSolve, value, pointerTriggered) => {
                if (await history.setPenalty(targetSolve.id, value)) {
                  setPenaltyTarget((current) =>
                    current === targetSolve.id ? null : current,
                  );
                  if (pointerTriggered) {
                    queueMicrotask(() =>
                      focusTimerSurface(coordinator, "solo-timer"),
                    );
                  }
                  publication.syncSolvedPenalty(targetSolve, value, history.solves);
                }
              }}
            />
          </div>
          <div className="timer-dock" data-testid="timer-dock">
            <button
              type="button"
              className="timer-mobile-drawer-trigger"
              disabled={locked}
              onClick={() => setMobileDrawerOpen(true)}
              aria-label={`Open stats and solve history (${sessionSolves.length} solves)`}
              data-testid="timer-mobile-drawer-btn"
            >
              <ListOrdered size={16} />
              <span>Stats &amp; History ({sessionSolves.length})</span>
            </button>
            <ScramblePreviewControl
              value={scramble}
              loading={loading}
              error={error}
              eventId={currentEvent}
            />
          </div>
        </div>
        <Dialog
          open={mobileDrawerOpen}
          onClose={() => setMobileDrawerOpen(false)}
          ariaLabelledBy="timer-mobile-drawer-title"
          className="timer-mobile-drawer"
        >
          <header className="timer-mobile-drawer-header">
            <h2 id="timer-mobile-drawer-title">Stats &amp; History</h2>
            <button
              type="button"
              autoFocus
              className="icon-button"
              aria-label="Close stats and history"
              onClick={() => setMobileDrawerOpen(false)}
            >
              <X size={18} />
            </button>
          </header>
          <div className="timer-mobile-drawer-body">
            {mobileDrawerOpen && timerSidebarNode}
          </div>
        </Dialog>
      </div>
      {analyticsVisited && (
        <div data-screen="progress" hidden={destination !== "progress"}>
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
              onDeleteSession={handleDeleteSession}
              onGoToTimer={() => routerNavigate("/timer")}
              onDialog={setDialogOpen}
              routeSubview={progressSubview}
              onRouteSubviewChange={(subview) =>
                routerNavigate(pathForProgressSubview(subview))
              }
            />
          </Suspense>
        </div>
      )}
      {import.meta.env.DEV && Algorithms && libraryVisited && (
        <div data-screen="algorithms" hidden={destination !== "algorithms"}>
          <Suspense fallback={<p role="status">Loading algorithm library…</p>}>
            <Algorithms
              viewerAllowed={destination !== "practice"}
              onExecution={(target) => {
                setPracticeLaunch((previous) => ({
                  execution: target,
                  serial: (previous?.serial ?? 0) + 1,
                }));
                setPracticeVisited(true);
                routerNavigate("/practice/execution");
              }}
              visible={destination === "algorithms"}
              onPractice={(id) => {
                setPracticeLaunch((previous) => ({
                  id,
                  serial: (previous?.serial ?? 0) + 1,
                }));
                setPracticeVisited(true);
                routerNavigate("/practice/recognition");
              }}
            />
          </Suspense>
        </div>
      )}
      {practiceVisited && (
        <div data-screen="practice" hidden={destination !== "practice"}>
          <Suspense fallback={<p role="status">Loading practice…</p>}>
            <Practice
              preferences={preferences}
              onActive={setPracticeActive}
              launch={practiceLaunch}
              visible={destination === "practice"}
              blocked={settingsOpen || dialogOpen}
              routeMode={practiceRouteMode}
              onRouteModeChange={(mode) =>
                routerNavigate(pathForPracticeMode(mode))
              }
            />
          </Suspense>
        </div>
      )}
      <div
        className="compete-page"
        data-screen="compete"
        hidden={destination !== "compete"}
      >
        {!battleRoomJoined && !active && (
          <nav className="compete-subnav" aria-label="Compete sections">
            {(
              [
                ["battle", "Live Battle"],
                ["ghost", "Ghost Race"],
                ["challenges", "Challenges"],
                ["community", "Community"],
              ] as readonly [CompeteRouteSubmode, string][]
            ).map(([submode, label]) => {
              const selected = competeSubmode === submode;
              return (
                <button
                  key={submode}
                  type="button"
                  className={`compete-subnav-item ${selected ? "active" : ""}`}
                  aria-current={selected ? "page" : undefined}
                  disabled={active}
                  onClick={() => routerNavigate(pathForCompeteSubmode(submode))}
                >
                  {label}
                </button>
              );
            })}
          </nav>
        )}
        {multiplayerVisited && (
          <div
            hidden={
              destination !== "compete" || competeSubmode === "challenges"
            }
          >
            <Suspense fallback={<p role="status">Loading multiplayer…</p>}>
              <Multiplayer
                preferences={preferences}
                solves={history.solves}
                sessions={sessions.sessions}
                initialGhost={shareType === "ghost"}
                initialRoomCode={routeRoomCode}
                hideInternalModeBar
                routeSubmode={
                  competeSubmode === "challenges" ? null : competeSubmode
                }
                onRouteSubmodeChange={(submode) =>
                  routerNavigate(pathForCompeteSubmode(submode))
                }
                isVisible={
                  destination === "compete" && competeSubmode !== "challenges"
                }
                onClearRoomParam={() => {
                  if (routeRoomCode) {
                    routerNavigate("/compete/battle", { replace: true });
                  }
                }}
                onActiveChange={setBattleActive}
                onRoomJoinedChange={setBattleRoomJoined}
                onOpenSettings={() => setSettingsOpen(true)}
                incomingShareHash={pendingShareHash}
                onConsumeShareHash={consumePendingShareHash}
              />
            </Suspense>
          </div>
        )}
        {challengesVisited && (
          <div
            hidden={
              destination !== "compete" || competeSubmode !== "challenges"
            }
          >
            <ChallengesLoader
              preferences={preferences}
              solves={history.solves}
              visible={
                destination === "compete" && competeSubmode === "challenges"
              }
              onActive={setChallengesActive}
              onOpenSettings={() => setSettingsOpen(true)}
              incomingShareHash={pendingShareHash}
              onConsumeShareHash={consumePendingShareHash}
            />
          </div>
        )}
      </div>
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
        onOpenLegal={(section) => {
          setSettingsOpen(false);
          routerNavigate(pathForLegalSection(section));
        }}
        onDataImported={async () => {
          reloadPreferences();
          await history.reload();
          sessions.reload();
          window.dispatchEvent(new CustomEvent("aperm:data-imported"));
        }}
      />
    </AppLayout>
  );
}
