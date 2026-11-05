import { formatTime, type TimerState } from "../core/timer";
const labels = {
  idle: "Hold to get ready",
  arming: "Keep holding…",
  ready: "Ready. Release to start",
  running: "Solving · press to stop",
  stopped: "Hold for your next solve",
};
type Controls = {
  press: (source: string) => void;
  release: (source: string) => void;
  cancel: () => void;
  lost: (source: string) => void;
};
export function TimerFace({
  state,
  enabled,
  controls,
  notice,
}: {
  state: TimerState;
  enabled: boolean;
  controls: Controls;
  notice: string;
}) {
  return (
    <div
      id="timer"
      className={`timer-area ${state.phase}`}
      role="button"
      tabIndex={0}
      aria-label="Solve timer. Hold Space or press and hold here, release when ready, then press to stop."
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
      <div className="timer-status" aria-live="polite">
        <span className="status-dot" />
        {enabled || state.phase === "running"
          ? labels[state.phase]
          : "Preparing your timer…"}
      </div>
      <div
        className={`timer-digits ${state.elapsed >= 60000 ? "minutes" : ""}`}
        data-testid="timer-digits"
      >
        {formatTime(state.elapsed)}
      </div>
      <p className="timer-hint">
        <span className="keyboard-hint">
          Hold <kbd>space</kbd> · release to start · press to stop
        </span>
        <span className="touch-hint">
          Hold here · release to start · tap to stop
        </span>
      </p>
      <p className="interruption" role="status">
        {notice}
      </p>
    </div>
  );
}
