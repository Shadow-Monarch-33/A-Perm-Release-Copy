import { lazy, Suspense, useCallback, useState } from "react";
import Multiplayer from "./Multiplayer";
import "../challenges/challenges.css";
import type { Preferences } from "../data/preferences";
import type { Solve } from "../data/solves";
import type { SolvingSession } from "../data/sessions";
import type { PublicSolve } from "../challenges/communityApi";

const GhostRace = lazy(() =>
  import("../challenges/GhostRace").catch(() => ({
    default: () => (
      <p role="alert">Ghost Race could not load. Reload to retry.</p>
    ),
  })),
);

const CommunityHighlights = lazy(() =>
  import("../challenges/CommunityHighlights").catch(() => ({
    default: () => (
      <p role="alert">Community Highlights could not load. Reload to retry.</p>
    ),
  })),
);

export default function BattleModes({
  preferences,
  solves,
  sessions,
  initialRoomCode,
  isVisible,
  onClearRoomParam,
  onActiveChange,
  onOpenSettings,
  initialGhost = false,
  routeSubmode,
  onRouteSubmodeChange,
  onRoomJoinedChange,
  incomingShareHash,
  onConsumeShareHash,
  hideInternalModeBar = false,
}: {
  preferences: Preferences;
  solves: Solve[];
  sessions: SolvingSession[];
  initialRoomCode?: string | null;
  isVisible: boolean;
  onClearRoomParam: () => void;
  onActiveChange: (active: boolean) => void;
  onOpenSettings?: () => void;
  initialGhost?: boolean;
  routeSubmode?: "battle" | "ghost" | "community" | null;
  onRouteSubmodeChange?: (submode: "battle" | "ghost" | "community") => void;
  onRoomJoinedChange?: (joined: boolean) => void;
  incomingShareHash?: string | null;
  onConsumeShareHash?: () => void;
  hideInternalModeBar?: boolean;
}) {
  const [localMode, setLocalMode] = useState<"live" | "ghost" | "community">(
    initialRoomCode
      ? "live"
      : routeSubmode === "community"
        ? "community"
        : initialGhost || routeSubmode === "ghost"
          ? "ghost"
          : "live",
  );
  const [visited, setVisited] = useState(
    initialGhost || routeSubmode === "ghost",
  );
  const [communityVisited, setCommunityVisited] = useState(
    routeSubmode === "community",
  );
  const [liveVisited, setLiveVisited] = useState(
    (!initialGhost &&
      routeSubmode !== "ghost" &&
      routeSubmode !== "community") ||
      Boolean(initialRoomCode),
  );
  const [pendingCommunityGhost, setPendingCommunityGhost] = useState<{
    solve: PublicSolve;
    serial: number;
  } | null>(null);
  const [room, setRoom] = useState(false);
  const [active, setActive] = useState(false);

  const mode: "live" | "ghost" | "community" = room
    ? "live"
    : routeSubmode === "community" && !initialRoomCode
      ? "community"
      : routeSubmode === "ghost" && !initialRoomCode
        ? "ghost"
        : routeSubmode === "battle"
          ? "live"
          : localMode;

  if (mode === "ghost" && !visited) {
    setVisited(true);
  }
  if (mode === "community" && !communityVisited) {
    setCommunityVisited(true);
  }
  if ((mode === "live" || Boolean(initialRoomCode)) && !liveVisited) {
    setLiveVisited(true);
  }

  const activity = useCallback(
    (v: boolean) => {
      setActive(v);
      onActiveChange(v);
    },
    [onActiveChange],
  );

  const handleRoomActiveChange = useCallback(
    (joined: boolean) => {
      setRoom(joined);
      onRoomJoinedChange?.(joined);
    },
    [onRoomJoinedChange],
  );

  return (
    <>
      {!room && !hideInternalModeBar && (
        <div className="battle-modes" aria-label="Battle mode">
          <button
            type="button"
            aria-pressed={mode === "live"}
            disabled={active}
            onClick={() => {
              setLiveVisited(true);
              setLocalMode("live");
              onRouteSubmodeChange?.("battle");
            }}
          >
            Live Battle
          </button>
          <button
            type="button"
            aria-pressed={mode === "ghost"}
            disabled={active || room}
            onClick={() => {
              setLocalMode("ghost");
              setVisited(true);
              onRouteSubmodeChange?.("ghost");
            }}
          >
            Ghost Race
          </button>
        </div>
      )}
      {liveVisited && (
        <div hidden={mode !== "live"}>
          <Multiplayer
            preferences={preferences}
            initialRoomCode={initialRoomCode}
            isVisible={isVisible && mode === "live"}
            onClearRoomParam={onClearRoomParam}
            onActiveChange={activity}
            onRoomActiveChange={handleRoomActiveChange}
          />
        </div>
      )}
      {visited && (
        <div hidden={mode !== "ghost"}>
          <Suspense fallback={<p role="status">Loading Ghost Race…</p>}>
            <GhostRace
              preferences={preferences}
              solves={solves}
              sessions={sessions}
              visible={isVisible && mode === "ghost"}
              onActive={activity}
              onOpenSettings={onOpenSettings}
              incomingShareHash={incomingShareHash}
              onConsumeShareHash={onConsumeShareHash}
              externalGhostRequest={pendingCommunityGhost}
              routeSection={
                routeSubmode === "community"
                  ? "community"
                  : routeSubmode === "ghost"
                    ? "ghost"
                    : null
              }
            />
          </Suspense>
        </div>
      )}
      {communityVisited && (
        <div hidden={mode !== "community"}>
          <Suspense fallback={<p role="status">Loading Community Highlights…</p>}>
            <CommunityHighlights
              preferences={preferences}
              visible={isVisible && mode === "community"}
              onOpenSettings={onOpenSettings}
              onLaunchGhostRace={(solve) => {
                setVisited(true);
                setPendingCommunityGhost((prev) => ({
                  solve,
                  serial: (prev?.serial ?? 0) + 1,
                }));
                setLocalMode("ghost");
                onRouteSubmodeChange?.("ghost");
              }}
            />
          </Suspense>
        </div>
      )}
    </>
  );
}
