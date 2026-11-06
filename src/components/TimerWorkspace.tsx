import type { Solve } from "../data/solves";
import { effectiveResult } from "../core/penalties";
import { useTimer, isActive } from "../hooks/useTimer";
import { isInspecting } from "../core/timer";
import { TimerFace } from "./TimerFace";
import { Scramble } from "./Scramble";
import type { Preferences } from "../data/preferences";
import type { Penalty } from "../core/penalties";
export function TimerWorkspace({
  scramble,
  loading,
  error,
  enabled,
  preferences,
  onActive,
  complete,
  refresh,
  lastSolve,
}: {
  scramble: string;
  loading: boolean;
  error: boolean;
  enabled: boolean;
  preferences: Preferences;
  onActive: (active: boolean) => void;
  complete: (
    duration: number,
    scramble: string,
    penalty: Penalty,
    inspectionDuration?: number,
  ) => void;
  refresh: () => void;
  lastSolve?: Solve;
}) {
  const timer = useTimer(scramble, enabled, complete, preferences, onActive);
  const active = isActive(timer.state);
  return (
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
        enabled={enabled}
        controls={timer.controls}
        notice={timer.notice}
        inspectionEnabled={preferences.inspectionEnabled}
        hideRunningTime={preferences.hideRunningTime}
        warnings={preferences.inspectionWarnings}
        stoppedResult={
          lastSolve?.duration === timer.state.elapsed
            ? effectiveResult(lastSolve).label
            : undefined
        }
      />
      {(isInspecting(timer.state) || timer.state.phase === "inspection-start") && <button className="text-button cancel-inspection" onClick={timer.controls.cancel}>Cancel inspection</button>}

    </div>
  );
}
