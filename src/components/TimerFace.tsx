import { useEffect } from "react";
import {
  formatTime,
  isInspecting,
  inspectionStage,
  type TimerState,
} from "../core/timer";
import { effectiveResult } from "../core/penalties";
const labels = {
  idle: "Hold to get ready",
  "inspection-start": "Keep holding to inspect…",
  inspecting: "Inspection · hold to get ready",
  arming: "Keep holding…",
  ready: "Ready. Release to start",
  running: "Solving · press to stop",
  stopped: "Hold for your next solve",
};
export type TimerControls = {
  press: (source: string, eventTime?: number) => void;
  release: (source: string) => void;
  cancel: () => void;
  cancelPreStart?: () => void;
  lost: (source: string) => void;
  inspect: () => void;
};
export function TimerFace({
  state,
  kind = "solve",
  enabled,
  controls,
  notice,
  inspectionEnabled,
  hideRunningTime,
  warnings,
  stoppedResult,
}: {
  state: TimerState;
  kind?: "solve" | "execution";
  enabled: boolean;
  controls: TimerControls;
  notice: string;
  inspectionEnabled: boolean;
  hideRunningTime: boolean;
  warnings: boolean;
  stoppedResult?: string;
}) {
  const inspecting = isInspecting(state);
  const isImmersive = kind === "solve" && (inspecting || state.phase === "running");

  useEffect(() => {
    if (isImmersive) {
      const prev = document.body.style.overflow;
      document.body.style.overflow = "hidden";
      return () => {
        document.body.style.overflow = prev;
      };
    }
  }, [isImmersive]);

  const penalty =
    state.inspectionElapsed >= 17000
      ? "dnf"
      : state.inspectionElapsed >= 15000
        ? "plus"
        : "";
  const value = inspecting
    ? state.inspectionElapsed >= 17000
      ? "DNF"
      : state.inspectionElapsed >= 15000
        ? "+2"
        : String(
            Math.max(0, Math.ceil((15000 - state.inspectionElapsed) / 1000)),
          )
    : state.phase === "running" && hideRunningTime
      ? "Solving"
      : state.phase === "stopped"
        ? (stoppedResult ??
          effectiveResult({
            duration: state.elapsed,
            inspectionPenalty: state.inspectionPenalty,
          }).label)
        : formatTime(state.elapsed);

  const displayPhase = state.phase;

  return (
    <div
      id={kind === "execution" ? "execution-timer" : "timer"}
      className={`timer-area ${displayPhase} ${isImmersive ? "immersive-timer" : ""} ${inspecting ? "inspection" : ""} ${inspecting ? penalty : ""}`}
      role="button"
      tabIndex={0}
      aria-label={`${kind === "execution" ? "Execution" : "Solve"} timer. Hold Space or press and hold here, release when ready, then press to stop.`}
      aria-disabled={!enabled && state.phase !== "running"}
      onPointerDown={(e) => {
        if (e.pointerType === "mouse" && e.button !== 0) return;
        controls.press(`pointer-${e.pointerId}`, e.timeStamp);
      }}
      onPointerUp={(e) => controls.release(`pointer-${e.pointerId}`)}
      onPointerCancel={() => {
        if (state.phase === "running") return;
        if (state.phase === "arming" || state.phase === "ready") {
          controls.cancelPreStart?.();
        } else {
          controls.cancel();
        }
      }}
      onContextMenu={(e) => e.preventDefault()}
    >
      <div className={`timer-status ${isImmersive ? "sr-only" : ""}`} aria-live="polite">
        <span className="status-dot" />
        {enabled || state.phase === "running"
          ? state.phase === "idle" && inspectionEnabled
            ? "Press Space or tap to inspect"
            : kind === "execution" ? labels[state.phase].replace("Solving", "Executing").replace("solve", "execution") : labels[state.phase]
          : "Preparing your timer…"}
      </div>
      <div
        className={`timer-digits ${isImmersive ? "immersive-digits" : ""} ${value.includes(":") ? "minutes" : ""} ${value === "Solving" ? "hidden-time" : ""}`}
        data-testid="timer-digits"
      >
        {value}
      </div>
      <p className={`inspection-warning ${isImmersive ? "sr-only" : ""}`} aria-live="polite">
        {inspecting
          ? warnings
            ? inspectionStage(state.inspectionElapsed)
            : "Inspection in progress"
          : state.phase === "running" && state.inspectionPenalty !== "none"
            ? `Inspection: ${state.inspectionPenalty === "dnf" ? "DNF" : "+2"}`
            : ""}
      </p>
      {!isImmersive && (
        <p className="timer-hint">
          {inspectionEnabled && ["idle", "stopped"].includes(state.phase) ? (
            <>
              <span className="keyboard-hint">
                Press <kbd>space</kbd> to inspect
              </span>
              <span className="touch-hint">
                Tap to inspect
              </span>
            </>
          ) : (
            <>
              <span className="keyboard-hint">
                Hold <kbd>space</kbd> · release to start · press to stop
              </span>
              <span className="touch-hint">
                Hold here · release to start · tap to stop
              </span>
            </>
          )}
        </p>
      )}
      <p className={`interruption ${isImmersive ? "sr-only" : ""}`} role="status">
        {notice}
      </p>
    </div>
  );
}
