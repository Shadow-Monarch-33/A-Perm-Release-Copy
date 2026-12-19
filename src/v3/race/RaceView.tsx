import { lazy, Suspense, useEffect, useMemo, useState } from "react";
import { useLocation, useNavigate } from "react-router";
import { ArrowLeft, ArrowRight, Flag, Ghost, Timer, Users } from "lucide-react";
import { normalizePathname, v3RoomCodeFromPathname } from "../../app/routePaths";
import { parseRoomQuery, peekLegacyShareType } from "../../app/legacyLinks";
import type { Preferences } from "../../data/preferences";
import type { SolvingSession } from "../../data/sessions";
import type { Solve } from "../../data/solves";
import type { PublicSolve } from "../../challenges/communityApi";
import { ChallengesLoader } from "../../challenges/ChallengesLoader";
import { RaceExchange, RaceFriendAction } from "./RaceExchange";
import "./raceWorkbench.css";
import "./raceDesign.css";

const Multiplayer = lazy(() =>
  import("../../multiplayer/Multiplayer").catch(() => ({
    default: () => (
      <p role="alert">Live Battle could not load. Reload to try again.</p>
    ),
  })),
);

const GhostRace = lazy(() =>
  import("../../challenges/GhostRace").catch(() => ({
    default: () => (
      <p role="alert">Ghost Race could not load. Reload to try again.</p>
    ),
  })),
);

const CommunityHighlights = lazy(() =>
  import("../../challenges/CommunityHighlights").catch(() => ({
    default: () => (
      <p role="alert">
        Community Highlights could not load. Reload to try again.
      </p>
    ),
  })),
);

export type V3RaceSubview = "hub" | "battle" | "ghost" | "challenges" | "community";

const SOLO_MODES = [
  { id: "ghost", title: "Ghost Race", hint: "Chase a recorded solve.", Icon: Ghost },
  { id: "challenges", title: "Challenges", hint: "Try today’s Daily or pick a challenge.", Icon: Flag },
  { id: "community", title: "Community Highlights", hint: "Browse solves from other cubers.", Icon: Users },
] as const;

export function raceViewFromRoute({
  pathname,
  search,
  pendingShareHash,
}: {
  pathname: string;
  search: string;
  pendingShareHash: string | null;
}): { view: V3RaceSubview; roomCode: string | null } {
  const path = normalizePathname(pathname);
  const pathRoom = v3RoomCodeFromPathname(path);
  const queryRoom = parseRoomQuery(search);
  const roomCode = pathRoom ?? queryRoom;

  if (roomCode) {
    return { view: "battle", roomCode };
  }
  if (path === "/race/battle" || path.startsWith("/race/battle/") || path === "/compete/battle") {
    return { view: "battle", roomCode: null };
  }
  if (path === "/race/ghost" || path.startsWith("/race/ghost/") || path === "/compete/ghost") {
    return { view: "ghost", roomCode: null };
  }
  if (path === "/race/challenges" || path.startsWith("/race/challenges/") || path === "/compete/challenges") {
    return { view: "challenges", roomCode: null };
  }
  if (path === "/race/community" || path.startsWith("/race/community/") || path === "/compete/community") {
    return { view: "community", roomCode: null };
  }

  if (pendingShareHash) {
    const shareType = peekLegacyShareType(pendingShareHash);
    if (shareType === "ghost") return { view: "ghost", roomCode: null };
    return { view: "challenges", roomCode: null };
  }

  return { view: "hub", roomCode: null };
}

export function RaceView({
  visible,
  preferences,
  solves,
  sessions,
  incomingShareHash,
  onConsumeShareHash,
  onClearRoomParam,
  onRaceTimerActive,
  onRoomJoinedChange,
  roomJoined,
  raceActive,
  onOpenSettings,
}: {
  visible: boolean;
  preferences: Preferences;
  solves: Solve[];
  sessions: SolvingSession[];
  incomingShareHash: string | null;
  onConsumeShareHash: () => void;
  onClearRoomParam: () => void;
  onRaceTimerActive: (active: boolean) => void;
  onRoomJoinedChange: (joined: boolean) => void;
  roomJoined: boolean;
  raceActive: boolean;
  onOpenSettings: () => void;
}) {
  const location = useLocation();
  const navigate = useNavigate();

  const { view, roomCode } = useMemo(
    () =>
      raceViewFromRoute({
        pathname: location.pathname,
        search: location.search,
        pendingShareHash: incomingShareHash,
      }),
    [location.pathname, location.search, incomingShareHash],
  );

  const [joinCode, setJoinCode] = useState("");
  const [liveVisited, setLiveVisited] = useState(view === "battle");
  const [ghostVisited, setGhostVisited] = useState(view === "ghost");
  const [challengesVisited, setChallengesVisited] = useState(view === "challenges");
  const [communityVisited, setCommunityVisited] = useState(view === "community");
  const [pendingCommunityGhost, setPendingCommunityGhost] = useState<{
    solve: PublicSolve;
    serial: number;
  } | null>(null);

  useEffect(() => {
    if (view === "battle") setLiveVisited(true);
    else if (view === "ghost") setGhostVisited(true);
    else if (view === "challenges") setChallengesVisited(true);
    else if (view === "community") setCommunityVisited(true);
  }, [view]);

  useEffect(() => {
    if (view !== "battle") {
      onRoomJoinedChange(false);
    }
  }, [view, onRoomJoinedChange]);

  useEffect(() => {
    return () => {
      onRoomJoinedChange(false);
      onRaceTimerActive(false);
    };
  }, [onRoomJoinedChange, onRaceTimerActive]);

  function handleJoinSubmit(e: React.FormEvent) {
    e.preventDefault();
    const cleaned = joinCode.trim().toUpperCase().replace(/[^A-Z0-9]/g, "");
    if (cleaned.length === 6) {
      navigate(`/race/battle/${cleaned}`);
    }
  }

  const backToHub = (
    <button
      type="button"
      className="v3-link-btn v3-back-btn"
      aria-label="Race Hub"
      title="Back to Race Hub"
      data-testid="v3-race-back-hub"
      onClick={() => navigate("/race")}
    >
      <ArrowLeft size={15} />
      <span>Race Hub</span>
    </button>
  );

  return (
    <section
      className={`v3-stage-container v3-race-page ${view === "battle" ? "v3-race-battle" : ""}`}
      hidden={!visible}
      data-testid="v3-screen-race"
      data-race-view={view}
    >
      {view === "hub" && (
        <header className="v3-section-head v3-race-hub-heading">
          <h1 data-v3-screen-heading>Race</h1>
          <RaceFriendAction />
        </header>
      )}

      {view !== "hub" && view !== "battle" && !roomJoined && !raceActive && (
        <div className="v3-race-subnav">
          {backToHub}

          <div className="v3-pill-row" role="navigation" aria-label="Switch race mode">
            {(
              [
                ["battle", "Battle", "/race/battle"],
                ["ghost", "Ghost Race", "/race/ghost"],
                ["challenges", "Challenges", "/race/challenges"],
                ["community", "Community", "/race/community"],
              ] as const
            ).map(([id, label, dest]) => (
              <button
                key={id}
                type="button"
                className={`v3-filter-pill ${view === id ? "is-active" : ""}`}
                aria-current={view === id ? "page" : undefined}
                data-race-destination={id}
                onClick={() => navigate(dest)}
              >
                {label}
              </button>
            ))}
          </div>
        </div>
      )}

      {(challengesVisited || view === "challenges") && (
        <div hidden={view !== "challenges"} className="v3-race-pane v3-race-daily-workspace">
          <ChallengesLoader
            preferences={preferences}
            solves={solves}
            visible={visible && view === "challenges"}
            onActive={onRaceTimerActive}
            onOpenSettings={onOpenSettings}
            incomingShareHash={incomingShareHash}
            onConsumeShareHash={onConsumeShareHash}
          />
        </div>
      )}

      {view === "hub" && (
        <div className="v3-race-hub" data-testid="v3-race-hub">

          <section className="v3-race-live-section" aria-labelledby="race-live-title">
            <div className="v3-race-hero v3-surface-card">
              <div className="v3-race-entry-row">
                <div className="v3-race-battle-intro"><Timer size={25} aria-hidden="true" /><div><h2 id="race-live-title">Live 1v1 Battle</h2><p>Race another cuber on the same scramble.</p></div></div>
                <button
                  type="button"
                  className="v3-btn-primary"
                  data-testid="v3-race-enter-battle"
                  onClick={() => navigate("/race/battle")}
                >
                  <span>Enter Live Battle</span>
                  <ArrowRight size={15} aria-hidden="true" />
                </button>
              </div>

              <form className="v3-race-join-form" onSubmit={handleJoinSubmit}>
                <label htmlFor="v3-race-room-code">Room code</label>
                <div className="v3-race-join-controls">
                  <input
                    type="text"
                    id="v3-race-room-code"
                    maxLength={6}
                    pattern="[A-Z0-9]{6}"
                    required
                    placeholder="ABC123"
                    autoComplete="off"
                    autoCapitalize="characters"
                    spellCheck={false}
                    value={joinCode}
                    onChange={(e) => setJoinCode(e.target.value.toUpperCase().replace(/[^A-Z0-9]/g, ""))}
                    aria-label="Enter 6-character battle room code"
                    className="v3-race-code-input v3-mono"
                    data-testid="v3-race-code-input"
                  />
                  <button
                    type="submit"
                    className="v3-btn-secondary"
                    disabled={joinCode.length !== 6}
                    data-testid="v3-race-code-join-btn"
                  >
                    Join
                  </button>
                </div>
              </form>
            </div>
          </section>

          <section className="v3-race-solo-section" aria-label="Solo and community race modes">
            <div className="v3-race-grid" role="navigation" aria-label="Other race modes">
              {SOLO_MODES.map(({ id, title, hint, Icon }) => (
                <button
                  key={id}
                  type="button"
                  className="v3-race-tile v3-surface-muted"
                  aria-label={title}
                  data-race-destination={id}
                  data-testid={`v3-race-card-${id}`}
                  onClick={() => navigate(`/race/${id}`)}
                >
                  <Icon className="v3-race-mode-icon" size={21} aria-hidden="true" />
                  <span><strong>{title}</strong><small>{hint}</small></span>
                  <ArrowRight size={16} className="v3-tile-arrow" aria-hidden="true" />
                </button>
              ))}
            </div>
          </section>
        </div>
      )}

      {view === "hub" && <RaceExchange />}

      {liveVisited && (
        <div hidden={view !== "battle"} className="v3-race-arena-wrap">
          <Suspense fallback={<p role="status">Loading Live Battle…</p>}>
            <Multiplayer
              preferences={preferences}
              backToHub={backToHub}
              initialRoomCode={roomCode}
              isVisible={visible && view === "battle"}
              onClearRoomParam={onClearRoomParam}
              onActiveChange={onRaceTimerActive}
              onRoomActiveChange={onRoomJoinedChange}
            />
          </Suspense>
        </div>
      )}

      {ghostVisited && (
        <div hidden={view !== "ghost"} className="v3-race-pane">
          <Suspense fallback={<p role="status">Loading Ghost Race…</p>}>
            <GhostRace
              preferences={preferences}
              solves={solves}
              sessions={sessions}
              visible={visible && view === "ghost"}
              onActive={onRaceTimerActive}
              onOpenSettings={onOpenSettings}
              incomingShareHash={incomingShareHash}
              onConsumeShareHash={onConsumeShareHash}
              externalGhostRequest={pendingCommunityGhost}
              routeSection={view === "ghost" ? "ghost" : null}
            />
          </Suspense>
        </div>
      )}

      {communityVisited && (
        <div hidden={view !== "community"} className="v3-race-pane">
          <Suspense fallback={<p role="status">Loading Community Highlights…</p>}>
            <CommunityHighlights
              preferences={preferences}
              visible={visible && view === "community"}
              onOpenSettings={onOpenSettings}
              onLaunchGhostRace={(solve) => {
                setGhostVisited(true);
                setPendingCommunityGhost((prev) => ({
                  solve,
                  serial: (prev?.serial ?? 0) + 1,
                }));
                navigate("/race/ghost");
              }}
            />
          </Suspense>
        </div>
      )}
    </section>
  );
}
