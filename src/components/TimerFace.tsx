import { useContext, useEffect, useRef, type RefObject } from "react";
import {
  formatTime,
  INSPECTION_ALERT_MS,
  isInspecting,
  inspectionStage,
  type TimerState,
} from "../core/timer";
import { TimerDigits, TimerStatus, V3TimerAppearance } from "./TimerReadout";
import { effectiveResult } from "../core/penalties";

const labels = {
  idle: "Hold to get ready",
  "inspection-start": "Release to inspect",
  inspecting: "Inspection · hold to get ready",
  arming: "Keep holding…",
  ready: "Ready. Release to start",
  running: "Solving · any key to stop · Esc for DNF",
  stopped: "Hold for your next solve",
};

export type TimerControls = {
  press: (source: string, eventTime?: number) => void;
  release: (source: string) => void;
  cancel: () => void;
  cancelPreStart?: () => void;
  lost: (source: string) => void;
  inspect: () => void;
  tick?: () => void;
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
  inspectionHoldResult,
  surfaceRef,
  embedded = false,
  immersiveEmbedded = false,
  escapeStops = true,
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
  inspectionHoldResult?: string;
  embedded?: boolean;
  immersiveEmbedded?: boolean;
  escapeStops?: boolean;
  surfaceRef?: RefObject<HTMLDivElement | null>;
}) {
  const hasMiniAppearance = useContext(V3TimerAppearance) && (embedded || kind === "execution");
  const inspecting = isInspecting(state);
  const isHoldingForInspection =
    state.phase === "inspection-start" && inspectionHoldResult !== undefined;
  const isImmersive =
    (!hasMiniAppearance || immersiveEmbedded) && kind === "solve" &&
    (isHoldingForInspection || inspecting || state.phase === "running");
  const mini = hasMiniAppearance && !isImmersive;
  const activePointerRef = useRef<number | null>(null);
  const phaseRef = useRef(state.phase);
  phaseRef.current = state.phase;

  useEffect(() => {
    if (isImmersive) {
      const prev = document.body.style.overflow;
      document.body.style.overflow = "hidden";
      return () => {
        document.body.style.overflow = prev;
      };
    }
  }, [isImmersive]);

  useEffect(() => {
    const onGlobalPointerUp = (e: PointerEvent) => {
      if (activePointerRef.current !== e.pointerId) return;
      activePointerRef.current = null;
      controls.release(`pointer-${e.pointerId}`);
    };
    const onGlobalPointerCancel = (e: PointerEvent) => {
      if (activePointerRef.current !== e.pointerId) return;
      activePointerRef.current = null;
      const phase = phaseRef.current;
      if (phase === "running") return;
      if (
        phase === "arming" ||
        phase === "ready" ||
        phase === "inspection-start"
      ) {
        controls.cancelPreStart?.();
      } else {
        controls.cancel();
      }
    };
    window.addEventListener("pointerup", onGlobalPointerUp);
    window.addEventListener("pointercancel", onGlobalPointerCancel);
    return () => {
      window.removeEventListener("pointerup", onGlobalPointerUp);
      window.removeEventListener("pointercancel", onGlobalPointerCancel);
    };
  }, [controls]);

  const penalty =
    state.inspectionElapsed >= 17000
      ? "dnf"
      : state.inspectionElapsed >= 15000
        ? "plus"
        : "";
  const value = isHoldingForInspection ? inspectionHoldResult : inspecting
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
  const readinessMessage =
    enabled || state.phase === "running"
      ? state.phase === "idle" && inspectionEnabled
        ? "Press Space or tap to inspect"
        : kind === "execution"
          ? state.phase === "running"
            ? "Executing · press to stop"
            : labels[state.phase].replace("solve", "execution")
          : state.phase === "running" && !escapeStops
            ? "Solving · any key to stop"
            : labels[state.phase]
      : "Preparing your timer…";

  return (
    <div
      ref={surfaceRef}
      id={kind === "execution" ? "execution-timer" : "timer"}
      className={`timer-area ${displayPhase} ${isImmersive ? "immersive-timer" : ""} ${mini ? "aperm-mini-timer" : ""} ${inspecting ? "inspection" : ""} ${inspecting ? penalty : ""}`}
      data-timer-presentation={mini ? "mini" : undefined}
      data-timer-ready={enabled ? "true" : "false"}
      data-immersive={isImmersive ? "true" : "false"}
      data-phase={state.phase}
      data-inspection-tone={inspecting ? (state.inspectionElapsed >= INSPECTION_ALERT_MS ? "late" : "normal") : undefined}
      role="button"
      tabIndex={0}
      aria-label={isHoldingForInspection
        ? `Solve timer. ${value}. Release to inspect, or press Escape to cancel.`
        : `${kind === "execution" ? "Execution" : "Solve"} timer. Hold Space or Enter when focused, or press and hold here, release when ready, then press to stop.`}
      aria-disabled={!enabled && state.phase !== "running"}
      onPointerDown={(e) => {
        if (e.pointerType === "mouse" && e.button !== 0) return;
        activePointerRef.current = e.pointerId;
        controls.press(`pointer-${e.pointerId}`, e.timeStamp);
      }}
      onPointerUp={(e) => {
        if (activePointerRef.current === e.pointerId) {
          activePointerRef.current = null;
        }
        controls.release(`pointer-${e.pointerId}`);
      }}
      onPointerCancel={(e) => {
        if (activePointerRef.current === e.pointerId) {
          activePointerRef.current = null;
        }
        if (state.phase === "running") return;
        if (
          state.phase === "arming" ||
          state.phase === "ready" ||
          state.phase === "inspection-start"
        ) {
          controls.cancelPreStart?.();
        } else {
          controls.cancel();
        }
      }}
      onContextMenu={(e) => e.preventDefault()}
    >
      <TimerStatus as="div" live hidden={isImmersive}>{readinessMessage}</TimerStatus>
      <TimerDigits value={value} immersive={isImmersive} />
      <span className="sr-only" aria-live="polite">
        {state.phase === "stopped" ? `Result ${value}` : ""}
      </span>
      <p
        className={`inspection-warning ${isImmersive ? "sr-only" : ""}`}
        aria-live="polite"
      >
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
              <span className="touch-hint">Tap to inspect</span>
            </>
          ) : state.phase === "inspection-start" ? (
            <>
              <span className="keyboard-hint">
                Release to start the inspection countdown
              </span>
              <span className="touch-hint">Lift to start the inspection countdown</span>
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
      <p
        className={`interruption ${isImmersive ? "sr-only" : ""}`}
        role="status"
      >
        {notice}
      </p>
    </div>
  );
}
