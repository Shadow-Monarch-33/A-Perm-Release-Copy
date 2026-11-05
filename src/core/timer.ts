export type TimerPhase = "idle" | "arming" | "ready" | "running" | "stopped";
export type TimerState = {
  phase: TimerPhase;
  elapsed: number;
  heldAt: number;
  startedAt: number;
  stoppedAt: number;
};
export const initialTimer: TimerState = {
  phase: "idle",
  elapsed: 0,
  heldAt: 0,
  startedAt: 0,
  stoppedAt: -Infinity,
};
export const ARM_MS = 300;
export function transition(
  s: TimerState,
  action: "press" | "release" | "tick" | "cancel",
  now: number,
): TimerState {
  if (action === "cancel") return { ...initialTimer };
  if (action === "press") {
    if (s.phase === "running")
      return {
        ...s,
        phase: "stopped",
        elapsed: Math.max(0, now - s.startedAt),
        stoppedAt: now,
      };
    if (
      (s.phase === "idle" || s.phase === "stopped") &&
      now - s.stoppedAt >= 300
    )
      return { ...s, phase: "arming", heldAt: now };
  }
  if (action === "tick") {
    if (s.phase === "arming" && now - s.heldAt >= ARM_MS)
      return { ...s, phase: "ready" };
    if (s.phase === "running")
      return { ...s, elapsed: Math.max(0, now - s.startedAt) };
  }
  if (action === "release") {
    if (
      s.phase === "ready" ||
      (s.phase === "arming" && now - s.heldAt >= ARM_MS)
    )
      return { ...s, phase: "running", startedAt: now, elapsed: 0 };
    if (s.phase === "arming")
      return { ...s, phase: s.stoppedAt === -Infinity ? "idle" : "stopped" };
  }
  return s;
}
export function formatTime(ms: number): string {
  const cs = Math.floor(Math.max(0, ms) / 10);
  const seconds = Math.floor(cs / 100);
  const fraction = String(cs % 100).padStart(2, "0");
  return seconds < 60
    ? `${seconds}.${fraction}`
    : `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, "0")}.${fraction}`;
}
