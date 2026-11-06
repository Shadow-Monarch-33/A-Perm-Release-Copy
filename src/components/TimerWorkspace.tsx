import type { Solve } from "../data/solves";
import { effectiveResult } from "../core/penalties";
import { useTimer } from "../hooks/useTimer";
import { isInspecting } from "../core/timer";
import { TimerFace } from "./TimerFace";
import type { Preferences } from "../data/preferences";
import type { Penalty } from "../core/penalties";
export function TimerWorkspace({
  scramble,
  enabled,
  preferences,
  onActive,
  complete,
  lastSolve,
}: {
  scramble: string;
  enabled: boolean;
  preferences: Preferences;
  onActive: (active: boolean) => void;
  complete: (
    duration: number,
    scramble: string,
    penalty: Penalty,
    inspectionDuration?: number,
  ) => void;
  lastSolve?: Solve;
}) {
  const timer = useTimer(scramble, enabled, complete, preferences, onActive);
  return (
    <div className="timer-column">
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
