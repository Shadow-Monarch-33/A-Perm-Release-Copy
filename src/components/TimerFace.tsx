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
  press: (source: string) => void;
  release: (source: string) => void;
  cancel: () => void;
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

  const inspectionArmed = state.phase === "inspection-start" && performance.now() - state.heldAt >= 1500;
  const displayPhase = state.phase === "inspection-start" ? (inspectionArmed ? "ready" : "arming") : state.phase;

  return (
    <div
      id={kind === "execution" ? "execution-timer" : "timer"}
      className={`timer-area ${displayPhase} ${isImmersive ? "immersive-timer" : ""} ${inspecting ? "inspection" : ""} ${inspecting ? penalty : ""}`}
      role="button"
      tabIndex={0}
      aria-label={`${kind === "execution" ? "Execution" : "Solve"} timer. Hold Space or press and hold here, release when ready, then press to stop.`}
      aria-disabled={!enabled && state.phase !== "running"}
      onPointerDown={(e) => {
        if (!e.isPrimary || e.button !== 0) return;
        e.currentTarget.setPointerCapture(e.pointerId);
        controls.press(`pointer-${e.pointerId}`);
      }}
      onPointerUp={(e) => controls.release(`pointer-${e.pointerId}`)}
      onPointerCancel={controls.cancel}
      onLostPointerCapture={(e) => controls.lost(`pointer-${e.pointerId}`)}
      onContextMenu={(e) => e.preventDefault()}
    >
      <div className={`timer-status ${isImmersive ? "sr-only" : ""}`} aria-live="polite">
        <span className="status-dot" />
        {enabled || state.phase === "running"
          ? state.phase === "idle" && inspectionEnabled
            ? "Hold Space or touch & hold to inspect"
            : state.phase === "inspection-start"
              ? inspectionArmed ? "Ready. Release to inspect" : "Keep holding to inspect…"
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
          {inspecting ? (
            <span>Hold · release when ready · Esc to cancel</span>
          ) : inspectionEnabled && ["idle", "stopped"].includes(state.phase) ? (
            <span>Hold ~1.5s · release to begin inspection</span>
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
