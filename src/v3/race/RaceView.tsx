import { lazy, Suspense, useEffect, useMemo, useState } from "react";
import { useLocation, useNavigate } from "react-router";
import { ArrowLeft, ArrowRight, Ghost, Globe, Swords, Trophy } from "lucide-react";
import { normalizePathname, v3RoomCodeFromPathname } from "../../app/routePaths";
import { parseRoomQuery, peekLegacyShareType } from "../../app/legacyLinks";
import type { Preferences } from "../../data/preferences";
import type { SolvingSession } from "../../data/sessions";
import type { Solve } from "../../data/solves";
import type { PublicSolve } from "../../challenges/communityApi";
import { ChallengesLoader } from "../../challenges/ChallengesLoader";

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
    } else {
      navigate("/race/battle");
    }
  }

  return (
    <section
      className={`v3-stage-container v3-race-page ${view === "battle" ? "v3-race-battle" : ""}`}
      hidden={!visible}
      data-testid="v3-screen-race"
    >
      {view === "hub" && (
        <div className="v3-race-hub" data-testid="v3-race-hub">
          <header className="v3-section-head">
            <div>
              <h1 data-v3-screen-heading>Race</h1>
              <p className="v3-section-sub">
                Head-to-head rooms, ghost races, and scramble challenges.
              </p>
            </div>
          </header>

          {/* Live Multiplayer Battle */}
          <section className="v3-race-live-section" aria-label="Live 1v1 Battle">
            <div className="v3-group-label">Live Multiplayer</div>
            <div className="v3-race-hero v3-surface-card">
              <div className="v3-race-hero-copy">
                <div className="v3-race-title-line">
                  <Swords size={20} aria-hidden="true" className="v3-race-accent" />
                  <h2>Live 1v1 Battle</h2>
                </div>
                <p>
                  Create a shared scramble room, send a 6-character code, and race point-by-point in real time.
                </p>
                <div className="v3-race-hero-actions">
                  <button
                    type="button"
                    className="v3-btn-primary"
                    data-testid="v3-race-enter-battle"
                    onClick={() => navigate("/race/battle")}
                  >
                    <span>Enter Live Battle</span>
                    <ArrowRight size={15} />
                  </button>

                  <form className="v3-race-join-form" onSubmit={handleJoinSubmit}>
                    <input
                      type="text"
                      maxLength={6}
                      value={joinCode}
                      onChange={(e) => setJoinCode(e.target.value.toUpperCase())}
                      placeholder="Room code"
                      aria-label="Enter 6-character battle room code"
                      className="v3-race-code-input v3-mono"
                      data-testid="v3-race-code-input"
                    />
                    <button
                      type="submit"
                      className="v3-btn-secondary"
                      data-testid="v3-race-code-join-btn"
                    >
                      Join
                    </button>
                  </form>
                </div>
              </div>
            </div>
          </section>

          {/* Solo & Async Competitive Destinations */}
          <section className="v3-race-solo-section" aria-label="Solo and community race modes">
            <div className="v3-group-label">Solo &amp; Community</div>
            <div className="v3-race-grid" role="navigation" aria-label="Other race modes">
              <button
                type="button"
                className="v3-race-tile v3-surface-muted"
                data-testid="v3-race-card-ghost"
                onClick={() => navigate("/race/ghost")}
              >
                <div className="v3-race-tile-head">
                  <Ghost size={18} aria-hidden="true" />
                  <ArrowRight size={14} className="v3-tile-arrow" aria-hidden="true" />
                </div>
                <strong>Ghost Race</strong>
                <p>Replay any PB, local solve, shared link, or community solve against a live target clock.</p>
              </button>

              <button
                type="button"
                className="v3-race-tile v3-surface-muted"
                data-testid="v3-race-card-challenges"
                onClick={() => navigate("/race/challenges")}
              >
                <div className="v3-race-tile-head">
                  <Trophy size={18} aria-hidden="true" />
                  <ArrowRight size={14} className="v3-tile-arrow" aria-hidden="true" />
                </div>
                <strong>Challenges</strong>
                <p>Fixed-scramble Sprints, Ao5 Duels, PB Hunts, and rotating Daily Events.</p>
              </button>

              <button
                type="button"
                className="v3-race-tile v3-surface-muted"
                data-testid="v3-race-card-community"
                onClick={() => navigate("/race/community")}
              >
                <div className="v3-race-tile-head">
                  <Globe size={18} aria-hidden="true" />
                  <ArrowRight size={14} className="v3-tile-arrow" aria-hidden="true" />
                </div>
                <strong>Community Highlights</strong>
                <p>Browse opted-in verified solves by event and launch any run as a Ghost Race.</p>
              </button>
            </div>
          </section>
        </div>
      )}

      {view !== "hub" && !roomJoined && !raceActive && (
        <div className="v3-race-subnav">
          <button
            type="button"
            className="v3-link-btn"
            data-testid="v3-race-back-hub"
            onClick={() => navigate("/race")}
          >
            <ArrowLeft size={15} />
            <span>Race Hub</span>
          </button>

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
                onClick={() => navigate(dest)}
              >
                {label}
              </button>
            ))}
          </div>
        </div>
      )}

      {liveVisited && (
        <div hidden={view !== "battle"} className="v3-race-arena-wrap">
          <Suspense fallback={<p role="status">Loading Live Battle…</p>}>
            <Multiplayer
              preferences={preferences}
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
        <div hidden={view !== "ghost"}>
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

      {challengesVisited && (
        <div hidden={view !== "challenges"}>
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

      {communityVisited && (
        <div hidden={view !== "community"}>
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
