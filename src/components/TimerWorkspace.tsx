import { useRef } from "react";
import type { Solve } from "../data/solves";
import { effectiveResult, type Penalty } from "../core/penalties";
import { useTimer } from "../hooks/useTimer";
import { isInspecting } from "../core/timer";
import { TimerFace } from "./TimerFace";
import { Statistics } from "./Statistics";
import { PenaltyActions } from "./ui/PenaltyActions";
import type { Preferences } from "../data/preferences";
import { useTimerInput } from "../input/useTimerInput";
import { isPointerActivation } from "../input/focus";
import { PublicationStatus } from "../community/PublicationStatus";
import type { PublicationSyncStatus } from "../community/usePublicationSync";

export function TimerWorkspace({
  scramble,
  enabled,
  visible = true,
  preferences,
  onActive,
  complete,
  lastSolve,
  penaltySolve,
  penaltyLocked = false,
  onSelectPenalty,
  sessionSolves = [],
  publicationStatus,
  onRetryPublication,
  onDismissPublication,
}: {
  scramble: string;
  enabled: boolean;
  visible?: boolean;
  preferences: Preferences;
  onActive: (active: boolean) => void;
  complete: (
    duration: number,
    scramble: string,
    penalty: Penalty,
    inspectionDuration?: number,
  ) => void;
  lastSolve?: Solve;
  penaltySolve?: Solve;
  penaltyLocked?: boolean;
  onSelectPenalty?: (
    solve: Solve,
    penalty: Penalty,
    pointerTriggered: boolean,
  ) => void;
  sessionSolves?: Solve[];
  publicationStatus?: PublicationSyncStatus;
  onRetryPublication?: () => void;
  onDismissPublication?: () => void;
}) {
  const surfaceRef = useRef<HTMLDivElement | null>(null);
  const timer = useTimer(scramble, enabled, complete, preferences, onActive);

  useTimerInput({
    id: "solo-timer",
    mode: "solo",
    rootRef: surfaceRef,
    visible,
    ready: enabled,
    phase: timer.state.phase,
    allowCancel: true,
    onPress: timer.controls.press,
    onRelease: timer.controls.release,
    onCancelPreStart: timer.controls.cancelPreStart,
    onCancelAttempt: timer.controls.cancel,
    onWakeTick: timer.controls.tick,
  });

  return (
    <div className="timer-stack">
      <h1 className="sr-only">Timer</h1>
      <div className="timer-column">
        <TimerFace
          surfaceRef={surfaceRef}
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
        {!isInspecting(timer.state) &&
          timer.state.phase === "inspection-start" && (
            <button
              className="text-button cancel-inspection"
              onClick={timer.controls.cancel}
            >
              Cancel inspection
            </button>
          )}
      </div>

      <div className="post-solve-slot">
        {penaltySolve && (
          <>
            <PenaltyActions
              className="post-solve-actions"
              ariaLabel="Result penalty"
              value={penaltySolve.manualPenalty ?? "none"}
              disabled={penaltyLocked}
              onSelect={(value, event) =>
                onSelectPenalty?.(
                  penaltySolve,
                  value,
                  isPointerActivation(event),
                )
              }
            />
            {penaltySolve.inspectionPenalty !== "none" && (
              <span>Inspection penalty retained</span>
            )}
          </>
        )}
        {publicationStatus && (
          <PublicationStatus
            status={publicationStatus}
            onRetry={() => onRetryPublication?.()}
            onDismiss={() => onDismissPublication?.()}
          />
        )}
      </div>

      <Statistics solves={sessionSolves} />
    </div>
  );
}
