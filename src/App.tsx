import { useCallback, useEffect, useRef, useState } from "react";
import { Box, ShieldCheck } from "lucide-react";
import { Shell } from "./components/Shell";
import { Scramble } from "./components/Scramble";
import { TimerFace } from "./components/TimerFace";
import { History } from "./components/History";
import { useTheme } from "./hooks/useTheme";
import { useSolves } from "./hooks/useSolves";
import { useTimer, isActive } from "./hooks/useTimer";
import { latestScrambleRequest } from "./core/scramble";
export default function App() {
  const theme = useTheme();
  const history = useSolves();
  const [scramble, setScramble] = useState("");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(false);
  const [dialogOpen, setDialogOpen] = useState(false);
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
  const timer = useTimer(
    scramble,
    !!scramble &&
      !loading &&
      !error &&
      !history.loading &&
      !history.pending &&
      !history.unsaved &&
      !dialogOpen,
    (duration, exactScramble) => {
      void history.save({
        id: crypto.randomUUID(),
        duration,
        scramble: exactScramble,
        completedAt: Date.now(),
      });
      refresh();
    },
  );
  const active = isActive(timer.state);
  const locked = active || history.pending;
  return (
    <Shell theme={theme.theme} toggle={theme.toggle} locked={active}>
      <div className="page-heading">
        <div>
          <h1>3×3 timer</h1>
          <p>A little focus. A better solve.</p>
        </div>
        <span className="event-label">
          <Box size={16} />
          3×3×3
        </span>
      </div>
      <div className="timer-layout">
        <div className="timer-column">
          <Scramble
            value={scramble}
            loading={loading}
            error={error}
            locked={active}
            refresh={refresh}
          />
          <TimerFace
            state={timer.state}
            enabled={
              !!scramble &&
              !loading &&
              !error &&
              !history.loading &&
              !history.pending &&
              !history.unsaved &&
              !dialogOpen
            }
            controls={timer.controls}
            notice={timer.notice}
          />
          <div className="timer-footer">
            <span>
              <ShieldCheck size={15} />
              No account. Just you and your cube.
            </span>
            <span>300 ms hold</span>
          </div>
        </div>
        <History
          solves={history.solves}
          loading={history.loading}
          locked={locked}
          remove={history.remove}
          clear={history.clear}
          onDialog={setDialogOpen}
        />
      </div>
      {(history.error || theme.error) && (
        <div role="alert" className="error-banner">
          {history.error || theme.error}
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
      <footer className="page-footer">
        <span>Made for the next solve.</span>
        <span>CubeLab · Local first</span>
      </footer>
    </Shell>
  );
}
