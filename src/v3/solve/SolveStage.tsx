import { useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { effectiveResult, type Penalty } from "../../core/penalties";
import type { EventId } from "../../core/events";
import { formatTime, isInspecting } from "../../core/timer";
import type { Solve } from "../../data/solves";
import type { Preferences } from "../../data/preferences";
import { useTimer } from "../../hooks/useTimer";
import { useTimerInput } from "../../input/useTimerInput";
import { isPointerActivation } from "../../input/focus";
import { TimerFace } from "../../components/TimerFace";
import { PenaltyActions } from "../../components/ui/PenaltyActions";
import { PublicationStatus } from "../../community/PublicationStatus";
import type { PublicationSyncStatus } from "../../community/usePublicationSync";
import { LivingCube } from "../cube/LivingCube";
import { classifySolveOutcome } from "./resultFeedback";

export function SolveStage({
  eventId,
  scramble,
  previewPending,
  enabled,
  visible,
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
  mobilePreviewOpen,
  onPreviewControlClick,
  footerSlot,
}: {
  eventId: EventId;
  scramble: string;
  previewPending: boolean;
  enabled: boolean;
  visible: boolean;
  preferences: Preferences;
  onActive: (active: boolean) => void;
  complete: (
    duration: number,
    scramble: string,
    penalty: Penalty,
    inspectionDuration?: number,
    manualPenalty?: Penalty,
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
  mobilePreviewOpen: boolean;
  onPreviewControlClick: (event: { detail: number }) => void;
  footerSlot?: ReactNode;
}) {
  const surfaceRef = useRef<HTMLDivElement | null>(null);
  const timer = useTimer(scramble, enabled, complete, preferences, onActive);
  const [snapSolvedSerial, setSnapSolvedSerial] = useState(0);
  const snappedSolveIdsRef = useRef<Set<string>>(new Set());

  // Switching puzzle starts fresh: don't keep showing the last puzzle's time.
  const shownEventRef = useRef(eventId);
  useEffect(() => {
    if (shownEventRef.current === eventId) return;
    shownEventRef.current = eventId;
    timer.controls.clearResult();
  }, [eventId, timer.controls]);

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
    onCancelAttempt: timer.controls.cancelAsDnf,
    onWakeTick: timer.controls.tick,
  });

  const activeSolve =
    timer.state.phase === "stopped" && lastSolve?.duration === timer.state.elapsed
      ? lastSolve
      : undefined;

  const outcome = useMemo(
    () =>
      activeSolve ? classifySolveOutcome(activeSolve, sessionSolves) : null,
    [activeSolve, sessionSolves],
  );

  useEffect(() => {
    if (
      activeSolve &&
      outcome?.kind === "pb" &&
      !snappedSolveIdsRef.current.has(activeSolve.id)
    ) {
      snappedSolveIdsRef.current.add(activeSolve.id);
      setSnapSolvedSerial((n) => n + 1);
    }
  }, [activeSolve, outcome?.kind]);

  const inspecting = isInspecting(timer.state);
  const inspectionHold = timer.state.phase === "inspection-start";
  const immersive = inspectionHold || inspecting || timer.state.phase === "running";
  // Solve history is newest first and already scoped to the active session and puzzle.
  const previousSolve = sessionSolves[0];
  const suspendedCube =
    immersive ||
    timer.state.phase === "arming" ||
    timer.state.phase === "ready";

  return (
    <div
      className="v3-solve-stage"
      data-preview-puzzle={eventId === "sq1" ? "sq1" : undefined}
      data-timer-phase={timer.state.phase}
      data-immersive={immersive ? "true" : "false"}
    >
      <div className="v3-solve-center">
        <div className="v3-timer-column">
          <h1 className="sr-only">Solve Timer</h1>
          <TimerFace
            surfaceRef={surfaceRef}
            state={timer.state}
            enabled={enabled}
            controls={timer.controls}
            notice={timer.notice}
            inspectionEnabled={preferences.inspectionEnabled}
            hideRunningTime={preferences.hideRunningTime}
            warnings={preferences.inspectionWarnings}
            inspectionHoldResult={
              inspectionHold ? (previousSolve ? effectiveResult(previousSolve).label : "0.00") : undefined
            }
            stoppedResult={
              activeSolve
                ? effectiveResult(activeSolve).label
                : timer.stoppedManualPenalty === "dnf"
                  ? "DNF"
                  : undefined
            }
          />

          {outcome && outcome.kind !== "normal" && outcome.kind !== "dnf" && (
            <div
              className={`v3-outcome-pill ${outcome.kind === "pb" ? "is-pb" : "is-today"}`}
              role="status"
              data-testid="v3-solve-outcome"
            >
              {outcome.kind === "pb" ? (
                <>
                  <span>PERSONAL BEST</span>
                  {outcome.deltaMs !== null && outcome.deltaMs > 0 && (
                    <span className="v3-mono">
                      ↓ {formatTime(outcome.deltaMs)}
                    </span>
                  )}
                </>
              ) : (
                <span>fastest today</span>
              )}
            </div>
          )}

          <div className="v3-post-solve-slot">
            {penaltySolve && (
              <>
                <PenaltyActions
                  className="post-solve-actions v3-penalty-actions"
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
                  <span className="v3-muted-note">Inspection penalty retained</span>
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
          {footerSlot}
        </div>

        <aside
          className={`v3-cube-companion ${mobilePreviewOpen ? "is-mobile-open" : ""}`}
          aria-label="Scramble cube state"
        >
          <LivingCube
            eventId={eventId}
            scramble={previewPending ? "" : scramble}
            snapSolvedSerial={snapSolvedSerial}
            suspended={suspendedCube || !visible}
            mobilePreviewOpen={mobilePreviewOpen}
            compact
            onModeToggle={onPreviewControlClick}
            showModeToggle
          />
        </aside>
      </div>
    </div>
  );
}
