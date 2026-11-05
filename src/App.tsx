import {
  lazy,
  Suspense,
  useCallback,
  useEffect,
  useRef,
  useState,
} from "react";
import { Settings2 } from "lucide-react";
import { Shell } from "./components/Shell";
import { History } from "./components/History";
import { Settings } from "./components/Settings";
import { PenaltyControl } from "./components/PenaltyControl";
import { TimerWorkspace } from "./components/TimerWorkspace";
import { useTheme } from "./hooks/useTheme";
import { usePreferences } from "./hooks/usePreferences";
import { useSolves } from "./hooks/useSolves";
import { latestScrambleRequest } from "./core/scramble";
import type { Penalty } from "./core/penalties";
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
export default function App() {
  const { preferences, update, error: preferencesError } = usePreferences();
  const theme = useTheme(preferences.theme);
  const history = useSolves();
  const [scramble, setScramble] = useState("");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(false);
  const [dialogOpen, setDialogOpen] = useState(false);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [active, setActive] = useState(false);
  const [destination, setDestination] = useState<"timer" | "algorithms">(
    "timer",
  );
  const [libraryVisited, setLibraryVisited] = useState(false);
  const request = useRef(latestScrambleRequest());
  const refresh = useCallback(() => {
    setLoading(true);
    setError(false);
    void request.current(
      (value) => {
        setScramble(value);
        setLoading(false);
      },
      () => {
        setError(true);
        setLoading(false);
      },
    );
  }, []);
  useEffect(refresh, [refresh]);
  const complete = (
    duration: number,
    exactScramble: string,
    inspectionPenalty: Penalty,
    inspectionDuration?: number,
  ) => {
    void history.save({
      id: crypto.randomUUID(),
      duration,
      scramble: exactScramble,
      completedAt: Date.now(),
      resultVersion: 2,
      inspectionPenalty,
      manualPenalty: "none",
      ...(inspectionDuration !== undefined ? { inspectionDuration } : {}),
    });
    refresh();
  };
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
    !settingsOpen;
  return (
    <Shell
      theme={theme}
      destination={destination}
      navigate={(next) => {
        if (!active) {
          setDestination(next);
          if (next === "algorithms") setLibraryVisited(true);
        }
      }}
      toggle={() => update({ theme: theme === "light" ? "dark" : "light" })}
      locked={active}
      openSettings={() => setSettingsOpen(true)}
    >
      <div className="timer-page" hidden={destination !== "timer"}>
        <div className="page-heading">
          <div>
            <h1>3×3 timer</h1>
            <p>A little focus. A better solve.</p>
          </div>
          <div className="quick-controls">
            <button
              className="inspection-toggle"
              aria-label="Toggle inspection"
              aria-pressed={preferences.inspectionEnabled}
              disabled={locked}
              onClick={() =>
                update({ inspectionEnabled: !preferences.inspectionEnabled })
              }
            >
              <span className="status-dot" />
              Inspection{" "}
              <strong>{preferences.inspectionEnabled ? "On" : "Off"}</strong>
            </button>
            <button
              className="icon-button"
              aria-label="Open settings"
              disabled={locked}
              onClick={() => setSettingsOpen(true)}
            >
              <Settings2 size={19} />
            </button>
          </div>
        </div>
        <div className="timer-layout">
          <div className="timer-stack">
            <TimerWorkspace
              scramble={scramble}
              loading={loading}
              error={error}
              enabled={enabled}
              preferences={preferences}
              onActive={setActive}
              complete={complete}
              refresh={refresh}
              lastSolve={history.solves[0]}
            />
            {history.solves[0] && (
              <PenaltyControl
                solve={history.solves[0]}
                locked={locked}
                change={history.setPenalty}
                compact
              />
            )}
          </div>
          <History
            solves={history.solves}
            loading={history.loading}
            locked={locked}
            remove={history.remove}
            clear={history.clear}
            onDialog={setDialogOpen}
            setPenalty={history.setPenalty}
          />
        </div>
      </div>
      {libraryVisited && (
        <div hidden={destination !== "algorithms"}>
          <Suspense fallback={<p role="status">Loading algorithm library…</p>}>
            <Algorithms visible={destination === "algorithms"} />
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
      <Settings
        open={settingsOpen}
        close={() => setSettingsOpen(false)}
        preferences={preferences}
        update={update}
      />
    </Shell>
  );
}
