import { V3TimerAppearance } from "../components/TimerReadout";
import { PuzzleSelector } from "../components/PuzzleSelector";
import { SpecialSolveWorkspace } from "./solve/special/SpecialSolveWorkspace";
import type { PendingEventId } from "../core/events";
import { lazy, Suspense, useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Search } from "lucide-react";
import { Outlet, useLocation, useNavigate } from "react-router";
import { NavigationGuard } from "../app/NavigationGuard";
import { UpdateNotice } from "../pwa/UpdateNotice";
import {
  isLegalPath,
  isProfilePath,
  legalSectionFromPathname,
  pathForLegalSection,
  pathForV3Mode,
  v3ModeFromPathname,
  isLegacyV3ProfilePath,
  pathForProfileAnalytics,
  profileAnalyticsSubviewFromPath,
  type LegalSection,
  type V3Mode,
} from "../app/routePaths";
import { useActivity, useSyncActivity } from "../app/ActivityProvider";
import { useOptionalInputCoordinator } from "../input/InputProvider";
import { focusTimerSurface } from "../input/focus";
import { usePreferences } from "../hooks/usePreferences";
import { useTheme } from "../hooks/useTheme";
import { useSolves } from "../hooks/useSolves";
import { useSessions } from "../hooks/useSessions";
import { defaultSessionId, type Solve } from "../data/solves";
import { latestScrambleRequest } from "../core/scramble";
import { getPuzzle, type EventId } from "../core/events";
import type { Penalty } from "../core/penalties";
import { generateCubingHandle, isValidCubingHandle } from "../core/pseudonym";
import { usePublicationSync } from "../community/usePublicationSync";
import { Settings } from "../components/Settings";
import { LivingCubeProvider } from "./cube/LivingCubeContext";
import { V3Shell } from "./shell/V3Shell";
import { SolveView } from "./solve/SolveView";
import { TrainView } from "./train/TrainView";
import { RaceView } from "./race/RaceView";
import { ProfileAnalytics } from "./me/ProfileAnalytics";
import { ProfileView } from "./me/ProfileView";
import { PublicCuberCardView } from "./me/PublicCuberCard";
import { useCuberActivity, useCuberActivityPreference } from "./me/publicCuberCards";
import { AccountDialog, type AuthModalMode } from "./me/AccountDialog";
import { AccountDrawer } from "./me/AccountDrawer";
import { useOptionalAccount } from "../accounts/AccountProvider";
import type { ExecutionTarget } from "../execution/exercises";
import {
  getPendingShareHash,
  parseRoomQuery,
  setPendingShareHash,
  subscribePendingShare,
} from "../app/legacyLinks";

// The public beta never imports or emits the lesson implementation.
const LearnView = import.meta.env.DEV
  ? lazy(() => import("./learn/LearnView").then(({ LearnView }) => ({ default: LearnView })))
  : null;
const KeyboardSolve = lazy(() => import("./solve/keyboard/KeyboardSolve"));
const KEYBOARD_PATH = "/solve/keyboard";
const SocialHub = lazy(() => import("./social").then(({ SocialHub }) => ({ default: SocialHub })));
const SocialPublicProfile = lazy(() => import("./social").then(({ SocialPublicProfile }) => ({ default: SocialPublicProfile })));
const legacyCardIdPattern = /^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i;
const peopleTabs = ["friends", "following", "followers", "requests", "discover", "privacy", "blocked"] as const;

const LegalPage = lazy(() =>
  import("../legal/LegalPage").catch(() => ({
    default: () => (
      <p role="alert">
        Legal and privacy details could not load. Reload to try again.
      </p>
    ),
  })),
);

export default function Aperm3App() {
  const location = useLocation();
  const routerNavigate = useNavigate();
  const activity = useActivity();
  const coordinator = useOptionalInputCoordinator();

  const mode = v3ModeFromPathname(location.pathname);
  const onKeyboardRoute = /^\/solve\/keyboard\/?$/.test(location.pathname);
  const onLegalRoute = isLegalPath(location.pathname);
  const onProfileRoute = isProfilePath(location.pathname);
  const publicCardId = /^\/u\/([^/]+)\/?$/.exec(location.pathname)?.[1];
  const onSocialRoute = /^\/profile\/social\/?$/.test(location.pathname);
  const onOwnerProfileRoute = onProfileRoute && !onSocialRoute;
  const profileBackTarget = useRef<{
    path: { pathname: string; search: string; hash: string };
    state: unknown;
  }>({ path: { pathname: "/solve", search: "", hash: "" }, state: null });
  const legalBackTarget = useRef(profileBackTarget.current);
  useEffect(() => {
    const { pathname, search, hash, state } = location;
    const current = { path: { pathname, search, hash }, state };
    if (!onLegalRoute) legalBackTarget.current = current;
    const legalFromOwnerProfile = onLegalRoute &&
      isProfilePath(legalBackTarget.current.path.pathname) &&
      !/^\/profile\/social\/?$/.test(legalBackTarget.current.path.pathname);
    // Analytics tabs and legal pages opened from Profile keep its original Back destination.
    if (!onOwnerProfileRoute && !legalFromOwnerProfile && !isLegacyV3ProfilePath(pathname)) {
      profileBackTarget.current = current;
    }
  }, [location, onLegalRoute, onOwnerProfileRoute]);
  const onSocialProfileRoute = Boolean(publicCardId && !legacyCardIdPattern.test(publicCardId));
  const isSecondaryRoute = onLegalRoute || Boolean(publicCardId);
  const requestedPeopleTab = new URLSearchParams(location.search).get("tab");
  const peopleTab = peopleTabs.find((tab) => tab === requestedPeopleTab) ?? "discover";
  const analyticsSubview = profileAnalyticsSubviewFromPath(location.pathname);
  useEffect(() => {
    if (!isLegacyV3ProfilePath(location.pathname)) return;
    routerNavigate(
      { pathname: pathForProfileAnalytics(analyticsSubview), search: location.search },
      { replace: true },
    );
  }, [analyticsSubview, location.pathname, location.search, routerNavigate]);
  const legalSection = legalSectionFromPathname(location.pathname);

  const {
    preferences,
    update,
    reload: reloadPreferences,
  } = usePreferences();
  const theme = useTheme(preferences.theme);
  const history = useSolves();
  const currentEvent: EventId = preferences.currentEvent ?? "333";
  const sessions = useSessions(currentEvent, history.solves);
  const [profilePuzzle, setProfilePuzzle] = useState<EventId | null>(null);
  const profileEvent = profilePuzzle ?? currentEvent;

  const [scramble, setScramble] = useState("");
  const [scrambleLoading, setScrambleLoading] = useState(true);
  const [scrambleError, setScrambleError] = useState(false);

  const [completedSolveId, setCompletedSolveId] = useState<string | null>(null);
  const [penaltyTarget, setPenaltyTarget] = useState<string | null>(null);

  const [soloActive, setSoloActive] = useState(false);
  const [specialEvent, setSpecialEvent] = useState<PendingEventId | null>(null);
  const [specialActive, setSpecialActive] = useState(false);
  const [execActive, setExecActive] = useState(false);
  const [raceActive, setRaceActive] = useState(false);
  const [battleRoomJoined, setBattleRoomJoined] = useState(false);
  const [pendingShareHash, setLocalShareHash] = useState<string | null>(() =>
    getPendingShareHash(),
  );

  const [settingsOpen, setSettingsOpen] = useState(false);
  const [sessionOpen, setSessionOpen] = useState(false);
  const [optionsOpen, setOptionsOpen] = useState(false);
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [nestedHistoryDialog, setNestedHistoryDialog] = useState(false);
  const [authModalOpen, setAuthModalOpen] = useState(false);
  const [restoreSocialSession, setRestoreSocialSession] = useState(false);
  const [authModalMode, setAuthModalMode] = useState<AuthModalMode>("login");
  const [accountDrawerMode, setAccountDrawerMode] = useState<"manage" | "logout" | null>(null);
  const accountDrawerOpen = accountDrawerMode !== null;

  const account = useOptionalAccount();
  const presenceAccountId = account?.scope.kind === "account" ? account.scope.accountId : undefined;
  const automaticActivity = useCuberActivity(presenceAccountId);
  const activityPreference = useCuberActivityPreference(presenceAccountId);
  const profileActivity = activityPreference.mode === "invisible" ? "offline"
    : automaticActivity === "offline" || activityPreference.mode === "automatic"
      ? automaticActivity : activityPreference.mode;
  useEffect(() => {
    if (account?.oauthError && account.scope.kind === "guest") {
      setAuthModalMode("login");
      setAuthModalOpen(true);
    }
  }, [account?.oauthError, account?.scope.kind]);

  useSyncActivity("v3-special-timer", specialActive, "timer", "Special event practice");
  useSyncActivity("v3-solo-timer", soloActive, "timer", "Solo timer");
  useSyncActivity("v3-exec-timer", execActive, "timer", "Execution timer");
  useSyncActivity("v3-race-timer", raceActive, "timer", "Race timer");

  useEffect(() => {
    setLocalShareHash(getPendingShareHash());
    return subscribePendingShare(() => setLocalShareHash(getPendingShareHash()));
  }, []);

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
        Number.isFinite(parsed.startedWallMs)
      ) {
        return {
          wallSeconds: Math.max(0.1, (Date.now() - parsed.startedWallMs) / 1000),
          eventId: parsed.eventId ?? "333",
        };
      }
    } catch {
      // sessionStorage unavailable
    }
    return null;
  });

  useEffect(() => {
    if (
      preferences.sharePublicSolves &&
      !isValidCubingHandle(preferences.publicDisplayName)
    ) {
      update({ publicDisplayName: generateCubingHandle() });
    }
  }, [preferences.sharePublicSolves, preferences.publicDisplayName, update]);

  const publication = usePublicationSync({
    sharePublicSolves: preferences.sharePublicSolves,
    publicDisplayName: preferences.publicDisplayName,
  });

  const requestRef = useRef(latestScrambleRequest());
  const attemptContextRef = useRef<{ eventId: EventId; sessionId: string } | null>(
    null,
  );

  const refreshScramble = useCallback(
    (targetEvent: EventId = currentEvent) => {
      setScrambleLoading(true);
      setScrambleError(false);
      void requestRef.current(
        targetEvent,
        (value: string) => {
          setScramble(value);
          setScrambleLoading(false);
        },
        () => {
          setScrambleError(true);
          setScrambleLoading(false);
        },
      );
    },
    [currentEvent],
  );

  const physicalScrambleEvent = useRef<EventId | null>(null);
  const wasKeyboardRoute = useRef(onKeyboardRoute);
  useEffect(() => {
    const returning = wasKeyboardRoute.current;
    wasKeyboardRoute.current = onKeyboardRoute;
    if (onKeyboardRoute || (returning && physicalScrambleEvent.current === currentEvent)) return;
    physicalScrambleEvent.current = currentEvent;
    refreshScramble(currentEvent);
  }, [currentEvent, onKeyboardRoute, refreshScramble]);

  const changeEvent = useCallback(
    (nextEvent: EventId) => {
      if (activity.isLocked) return;
      publication.flushPending();
      update({ currentEvent: nextEvent });
      refreshScramble(nextEvent);
    },
    [activity.isLocked, publication, update, refreshScramble],
  );

  const completeSolve = useCallback(
    (
      duration: number,
      exactScramble: string,
      inspectionPenalty: Penalty,
      inspectionDuration?: number,
      manualPenalty: Penalty = "none",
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
        manualPenalty,
        inspectionDuration,
        eventId: ctx.eventId,
        sessionId: ctx.sessionId,
      };
      const priorSnapshot = history.solves;
      void history.save(solveRecord);
      publication.stagePendingSolve(solveRecord, priorSnapshot);
      refreshScramble(ctx.eventId);
    },
    [currentEvent, sessions.activeSessionId, history, publication, refreshScramble],
  );

  const sessionSolves = useMemo(
    () =>
      history.solves.filter((s) => {
        const ev = s.eventId ?? "333";
        const sid = s.sessionId ?? defaultSessionId(ev);
        return ev === currentEvent && sid === sessions.activeSessionId;
      }),
    [history.solves, currentEvent, sessions.activeSessionId],
  );

  const penaltySolve = useMemo(() => {
    if (!penaltyTarget || activity.isLocked) return undefined;
    return sessionSolves.find((s) => s.id === penaltyTarget);
  }, [penaltyTarget, activity.isLocked, sessionSolves]);

  const handleSetHistoryPenalty = useCallback(
    async (id: string, value: Penalty) => {
      const ok = await history.setPenalty(id, value);
      if (!ok) return false;
      const target = history.solves.find((s) => s.id === id);
      if (target) {
        publication.syncSolvedPenalty(target, value, history.solves);
      }
      return true;
    },
    [history, publication],
  );

  const handleDeleteSession = useCallback(
    async (eventId: EventId, sessionId: string) => {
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
    },
    [sessions, history],
  );

  const handleNavigateMode = useCallback(
    (nextMode: V3Mode) => {
      if (activity.isLocked) return;
      publication.flushPending();
      routerNavigate(nextMode === "me" ? "/profile/social?tab=following" : pathForV3Mode(nextMode));
    },
    [activity.isLocked, publication, routerNavigate],
  );

  // Let dialogs restore focus to their opener. Only a different route should
  // move focus to a page heading (or the Solve surface).
  const focusedRoute = useRef("");
  const focusRoute = location.pathname + (onSocialRoute ? location.search : "");
  useEffect(() => {
    if (authModalOpen) {
      // If the dialog opens before this route's heading gets its scheduled
      // focus, let the dialog restore its opener rather than taking it back.
      focusedRoute.current = focusRoute;
      return;
    }
    if (
      focusedRoute.current === focusRoute ||
      activity.hasActiveTimer ||
      settingsOpen ||
      sessionOpen ||
      optionsOpen ||
      drawerOpen ||
      nestedHistoryDialog ||
      accountDrawerOpen
    ) {
      return;
    }
    if (mode === "solve" && !isSecondaryRoute && !onKeyboardRoute) {
      if (specialEvent) return;
      const id = requestAnimationFrame(() => {
        focusedRoute.current = focusRoute;
        focusTimerSurface(coordinator, "solo-timer");
      });
      return () => cancelAnimationFrame(id);
    }
    const id = requestAnimationFrame(() => {
      const heading = Array.from(document.querySelectorAll<HTMLElement>(
        ".v3-main [data-v3-screen-heading], .v3-main [data-route-heading], .v3-main h1",
      )).find((candidate) => candidate.getClientRects().length > 0);
      if (heading) {
        focusedRoute.current = focusRoute;
        if (!heading.hasAttribute("tabindex")) heading.setAttribute("tabindex", "-1");
        heading.focus({ preventScroll: true });
      }
    });
    return () => cancelAnimationFrame(id);
  }, [
    mode,
    isSecondaryRoute,
    onSocialRoute,
    onKeyboardRoute,
    focusRoute,
    specialEvent,
    activity.hasActiveTimer,
    settingsOpen,
    sessionOpen,
    optionsOpen,
    drawerOpen,
    nestedHistoryDialog,
    authModalOpen,
    accountDrawerOpen,
    coordinator,
  ]);

  // Name the browser tab after the screen, so tabs, history and screen
  // readers say "Learn" or "Train" instead of always "3×3 Timer".
  useEffect(() => {
    const screen = onLegalRoute
      ? "Legal & privacy"
      : publicCardId
        ? "Cuber profile"
        : onKeyboardRoute
          ? "Keyboard Cube"
          : onSocialRoute
            ? "Social"
            : mode === "learn"
              ? "Learn"
              : mode === "train"
                ? "Train"
                : mode === "race"
                  ? "Race"
                  : mode === "me"
                    ? "Profile"
                    : specialEvent
                      ? "Solve"
                      : `${getPuzzle(currentEvent).shortName} Timer`;
    document.title = `A Perm · ${screen}`;
  }, [mode, onLegalRoute, publicCardId, onKeyboardRoute, onSocialRoute, specialEvent, currentEvent]);

  const onSolveScreen = mode === "solve" && !isSecondaryRoute && !onKeyboardRoute;
  const onRegularSolveScreen = onSolveScreen && !specialEvent;
  const solveEnabled =
    onRegularSolveScreen &&
    !settingsOpen &&
    !sessionOpen &&
    !optionsOpen &&
    !drawerOpen &&
    !nestedHistoryDialog &&
    !authModalOpen &&
    !accountDrawerOpen &&
    !history.loading &&
    !history.pending &&
    !history.unsaved &&
    !scrambleLoading &&
    !scrambleError &&
    Boolean(scramble);

  const errorBanner = history.error || sessions.storageError;

  const openSocial = (tab: typeof peopleTabs[number] = "discover") => {
    if (activity.isLocked) return;
    publication.flushPending();
    void routerNavigate(`/profile/social?tab=${tab}`);
  };
  const openSocialSignIn = () => {
    setRestoreSocialSession(account?.scope.kind === "account");
    setAuthModalMode("login");
    setAuthModalOpen(true);
  };

  return (
    <V3TimerAppearance.Provider value>
    <LivingCubeProvider>
      <V3Shell
        mode={onSocialProfileRoute ? "me" : mode}
        receded={activity.hasActiveTimer || battleRoomJoined}
        isSecondaryRoute={isSecondaryRoute && !onSocialProfileRoute}
        isSocialRoute={onSocialRoute || onSocialProfileRoute}
        locked={activity.isLocked}
        theme={theme}
        profileActivity={profileActivity}
        onNavigateMode={handleNavigateMode}
        onNavigateProfile={() => {
          publication.flushPending();
          routerNavigate("/profile");
        }}
        onSignInForNotifications={openSocialSignIn}
        onToggleTheme={() =>
          update({ theme: theme === "light" ? "dark" : "light" })
        }
        onOpenSettings={() => setSettingsOpen(true)}
        onOpenAuth={(nextMode) => {
          setAuthModalMode(nextMode);
          setAuthModalOpen(true);
        }}
        onOpenAccountDrawer={() => setAccountDrawerMode("manage")}
        onOpenLogout={() => setAccountDrawerMode("logout")}
        authenticationOverlay={
          <AccountDialog
            open={authModalOpen}
            initialMode={authModalMode}
            reauthenticate={restoreSocialSession}
            onClose={() => {
              setRestoreSocialSession(false);
              setAuthModalOpen(false);
            }}
          />
        }
      >
        <NavigationGuard />
        <UpdateNotice />
        <Outlet />

        {onKeyboardRoute && (
          <Suspense fallback={<p className="v3-stage-container" role="status">Loading Keyboard Cube…</p>}>
            <KeyboardSolve key={presenceAccountId ?? "guest"} scope={presenceAccountId ?? "guest"} preferences={preferences}
              enabled={!settingsOpen && !authModalOpen && !accountDrawerOpen && !activity.entries.some(e=>e.kind==="timer" && e.id!=="v3-keyboard-cube")}
              onBack={() => routerNavigate("/solve")} />
          </Suspense>
        )}

        {onSolveScreen && specialEvent && (
          <SpecialSolveWorkspace key={specialEvent} eventId={specialEvent} onActiveChange={setSpecialActive}
            selector={(locked) => <PuzzleSelector compact currentEvent={currentEvent}
              activeSpecialEvent={specialEvent} onSelectSpecial={setSpecialEvent}
              disabled={locked || activity.isLocked}
              onSelect={(eventId) => { setSpecialEvent(null); changeEvent(eventId); }}
            />}
          />
        )}

        <SolveView
          visible={onRegularSolveScreen}
          currentEvent={currentEvent}
          scramble={scramble}
          loading={scrambleLoading}
          error={scrambleError}
          locked={activity.isLocked}
          enabled={solveEnabled}
          preferences={preferences}
          sessionSolves={sessionSolves}
          allSolves={history.solves}
          historyLoading={history.loading}
          sessions={sessions.sessionsForEvent(currentEvent, true)}
          activeSessionId={sessions.activeSessionId}
          activeSessionName={sessions.activeSession?.name}
          completedSolveId={completedSolveId}
          penaltySolve={penaltySolve}
          publicationStatus={publication.status}
          onEventChange={changeEvent}
          onSpecialEventChange={setSpecialEvent}
          onKeyboardMode={() => {
            if (activity.isLocked) return;
            publication.flushPending();
            void routerNavigate(KEYBOARD_PATH);
          }}
          onRefreshScramble={() => refreshScramble(currentEvent)}
          onActiveChange={(next) => {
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
          onComplete={completeSolve}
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
          onSetHistoryPenalty={handleSetHistoryPenalty}
          onRemoveSolve={history.remove}
          onClearSession={() =>
            history.clear(currentEvent, sessions.activeSessionId)
          }
          onSelectSession={(id) => sessions.selectSession(currentEvent, id)}
          onCreateSession={(name) => sessions.createSession(currentEvent, name)}
          onRenameSession={sessions.renameSession}
          onArchiveSession={sessions.archiveSession}
          onRestoreSession={sessions.restoreSession}
          onDeleteSession={(id) => handleDeleteSession(currentEvent, id)}
          onRetryPublication={publication.retryLastFailed}
          onDismissPublication={publication.dismissStatus}
          onSessionOpenChange={setSessionOpen}
          onOptionsOpenChange={setOptionsOpen}
          onDrawerOpenChange={setDrawerOpen}
          onNestedHistoryDialog={setNestedHistoryDialog}
          reloadRecovery={reloadRecovery}
          onDismissRecovery={() => setReloadRecovery(null)}
          errorBanner={errorBanner}
          unsavedSolve={history.unsaved}
          onRetrySave={() => {
            if (history.unsaved) {
              void history.save(history.unsaved);
            }
          }}
          retryDisabled={history.pending || history.loading}
        />

        {onLegalRoute && (
          <div className="v3-stage-container v3-legal-stage">
            <Suspense fallback={<p role="status">Loading legal details…</p>}>
              <LegalPage
                section={legalSection}
                onNavigateSection={(next: LegalSection) =>
                  routerNavigate({ pathname: pathForLegalSection(next), search: location.search })
                }
                onBack={() => {
                  const { path, state } = legalBackTarget.current;
                  routerNavigate(path, { replace: true, state });
                }}
                onOpenSettings={() => setSettingsOpen(true)}
              />
            </Suspense>
          </div>
        )}

        {publicCardId && (legacyCardIdPattern.test(publicCardId) ? (
          <PublicCuberCardView key={publicCardId} shareId={publicCardId} />
        ) : (
          <Suspense fallback={<p role="status">Loading cuber profile…</p>}>
            <SocialPublicProfile key={publicCardId} handle={publicCardId} defaultEvent={currentEvent} viewerActivity={profileActivity} onSignIn={openSocialSignIn} />
          </Suspense>
        ))}

        {onSocialRoute && (
          <Suspense fallback={<p role="status">Loading people…</p>}>
            <SocialHub key={peopleTab} initialTab={peopleTab} onSignIn={openSocialSignIn} />
          </Suspense>
        )}

        {onOwnerProfileRoute && (
          <ProfileView
            onBack={() => {
              const { path, state } = profileBackTarget.current;
              routerNavigate(path, { replace: true, state });
            }}
            publicDisplayName={preferences.publicDisplayName}
            profileActivity={profileActivity}
            activityPreference={activityPreference}
            allSolves={history.solves}
            sessions={sessions.sessions}
            currentEvent={profileEvent}
            onPuzzleChange={setProfilePuzzle}
            onOpenSettings={() => setSettingsOpen(true)}
            onOpenAccount={() => setAccountDrawerMode("manage")}
            onOpenAuth={(nextMode) => {
              setAuthModalMode(nextMode);
              setAuthModalOpen(true);
            }}
            onGoToSolve={() => handleNavigateMode("solve")}
            onGoToLearn={import.meta.env.DEV ? () => handleNavigateMode("learn") : undefined}
            socialActions={
              <>
                <button type="button" className="v3-pill-btn v3-profile-discover-entry" onClick={() => openSocial("discover")}>
                  <Search size={15} aria-hidden />
                  <span>Find cubers</span>
                </button>
              </>
            }
          >
            <ProfileAnalytics
              currentEvent={profileEvent}
              onEventChange={setProfilePuzzle}
              solves={history.solves}
              sessions={sessions.sessions}
              activeSessionId={sessions.getSessionIdForEvent(profileEvent)}
              onSelectSession={sessions.selectSession}
              onCreateSession={sessions.createSession}
              onRenameSession={sessions.renameSession}
              onArchiveSession={sessions.archiveSession}
              onRestoreSession={sessions.restoreSession}
              onDeleteSession={handleDeleteSession}
              onGoToSolve={() => handleNavigateMode("solve")}
              onOpenLegal={(section) => routerNavigate(pathForLegalSection(section))}
              onAnalyticsDialog={setNestedHistoryDialog}
              subview={analyticsSubview}
              onSubviewChange={(subview) => routerNavigate({ pathname: pathForProfileAnalytics(subview), search: location.search })}
            />
          </ProfileView>
        )}

        {!isSecondaryRoute && mode === "learn" && import.meta.env.PROD && (
          <section className="v3-learn-soon" aria-labelledby="learn-label">
            <p id="learn-label" className="v3-learn-soon-label">Learn</p>
            <h1 data-v3-screen-heading>Coming soon</h1>
            <button type="button" className="v3-btn-primary" onClick={() => handleNavigateMode("train")}>
              Go to Train
            </button>
          </section>
        )}

        {!isSecondaryRoute && mode === "learn" && import.meta.env.DEV && LearnView && (
          <Suspense fallback={<p role="status">Loading Learn…</p>}>
            <LearnView
              visible={true}
              onTrainExecution={(target: ExecutionTarget) => {
                publication.flushPending();
                const q = new URLSearchParams({
                  family: target.family,
                  case: target.caseId,
                });
                routerNavigate(`/train/execution?${q.toString()}`);
              }}
              onTrainRecognition={(collection?: string, stage?: string) => {
                publication.flushPending();
                const params = new URLSearchParams();
                if (collection) params.set("collection", collection);
                if (stage) params.set("stage", stage);
                const qs = params.toString();
                routerNavigate(`/train/recognition${qs ? `?${qs}` : ""}`);
              }}
            />
          </Suspense>
        )}

        {!isSecondaryRoute && mode === "train" && (
          <TrainView
            visible={true}
            settingsOpen={settingsOpen}
            preferences={preferences}
            onExecutionTimerActive={setExecActive}
          />
        )}

        {!isSecondaryRoute && mode === "race" && (
          <RaceView
            visible={true}
            preferences={preferences}
            solves={history.solves}
            sessions={sessions.sessions}
            incomingShareHash={pendingShareHash}
            onConsumeShareHash={() => setPendingShareHash(null)}
            onClearRoomParam={() => {
              if (parseRoomQuery(location.search)) {
                routerNavigate(
                  { pathname: location.pathname, search: "" },
                  { replace: true },
                );
              }
            }}
            onRaceTimerActive={setRaceActive}
            onRoomJoinedChange={setBattleRoomJoined}
            roomJoined={battleRoomJoined}
            raceActive={raceActive}
            onOpenSettings={() => setSettingsOpen(true)}
          />
        )}


        <Settings
          open={settingsOpen}
          close={() => setSettingsOpen(false)}
          preferences={preferences}
          update={update}
          showInspectionFootnote={false}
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

        <AccountDrawer
          open={accountDrawerOpen}
          logoutOnly={accountDrawerMode === "logout"}
          theme={theme}
          onToggleTheme={() =>
            update({ theme: theme === "light" ? "dark" : "light" })
          }
          onOpenSettings={() => setSettingsOpen(true)}
          onClose={() => setAccountDrawerMode(null)}
        />
      </V3Shell>
    </LivingCubeProvider>
    </V3TimerAppearance.Provider>
  );
}
