import { inspectionPenalty, type Penalty } from "./penalties";
export type TimerPhase =
  | "idle"
  | "inspection-start"
  | "inspecting"
  | "arming"
  | "ready"
  | "running"
  | "stopped";
export type TimerState = {
  phase: TimerPhase;
  elapsed: number;
  heldAt: number;
  startedAt: number;
  stoppedAt: number;
  inspectionStartedAt: number | null;
  inspectionElapsed: number;
  inspectionPenalty: Penalty;
};
export const initialTimer: TimerState = {
  phase: "idle",
  elapsed: 0,
  heldAt: 0,
  startedAt: 0,
  stoppedAt: -Infinity,
  inspectionStartedAt: null,
  inspectionElapsed: 0,
  inspectionPenalty: "none",
};
export const ARM_MS = 300;
export const INSPECTION_ARM_MS = 400;
export type TimerConfig = {
  holdMs: number;
  inspectionEnabled: boolean;
  inspectionHoldMs?: number;
};
export type TimerAction = "press" | "release" | "tick" | "cancel" | "dnf" | "inspect";
export function transition(
  s: TimerState,
  action: TimerAction,
  now: number,
  config: TimerConfig = { holdMs: ARM_MS, inspectionEnabled: false },
): TimerState {
  if (action === "cancel") return { ...initialTimer };
  if (action === "dnf" && s.phase === "running") {
    return {
      ...s,
      phase: "stopped",
      elapsed: Math.max(0, now - s.startedAt),
      stoppedAt: now,
    };
  }
  const resting = s.phase === "idle" || s.phase === "stopped";
  if (action === "inspect" && resting && now - s.stoppedAt >= 300)
    return { ...initialTimer, phase: "inspecting", inspectionStartedAt: now };
  if (action === "press") {
    if (s.phase === "running")
      return {
        ...s,
        phase: "stopped",
        elapsed: Math.max(0, now - s.startedAt),
        stoppedAt: now,
      };
    if (resting && (!config.inspectionEnabled || now - s.stoppedAt >= 300))
      return {
        ...s,
        phase: config.inspectionEnabled ? "inspecting" : "arming",
        heldAt: config.inspectionEnabled ? 0 : now,
        inspectionStartedAt: config.inspectionEnabled ? now : null,
        inspectionElapsed: 0,
        inspectionPenalty: "none",
      };
    if (s.phase === "inspecting") return { ...s, phase: "arming", heldAt: now };
  }
  if (action === "tick") {
    if (s.phase === "running")
      return { ...s, elapsed: Math.max(0, now - s.startedAt) };
    if (
      s.phase === "arming" ||
      s.phase === "ready" ||
      s.phase === "inspecting"
    ) {
      const phase =
        s.phase === "arming" && now - s.heldAt >= config.holdMs
          ? "ready"
          : s.phase;
      if (s.inspectionStartedAt !== null)
        return {
          ...s,
          phase,
          inspectionElapsed: Math.max(0, now - s.inspectionStartedAt),
        };
      if (phase !== s.phase) return { ...s, phase };
    }
  }
  if (action === "release") {
    if (s.phase === "inspection-start") {
      const threshold = config.inspectionHoldMs ?? INSPECTION_ARM_MS;
      if (now - s.heldAt >= threshold) {
        return { ...initialTimer, phase: "inspecting", inspectionStartedAt: now };
      }
      return {
        ...s,
        phase: s.stoppedAt === -Infinity ? "idle" : "stopped",
      };
    }
    if (
      s.phase === "ready" ||
      (s.phase === "arming" && now - s.heldAt >= config.holdMs)
    ) {
      const elapsed =
        s.inspectionStartedAt === null
          ? 0
          : Math.max(0, now - s.inspectionStartedAt);
      return {
        ...s,
        phase: "running",
        startedAt: now,
        elapsed: 0,
        inspectionElapsed: elapsed,
        inspectionPenalty: inspectionPenalty(elapsed),
      };
    }
    if (s.phase === "arming")
      return {
        ...s,
        phase:
          s.inspectionStartedAt !== null
            ? "inspecting"
            : s.stoppedAt === -Infinity
              ? "idle"
              : "stopped",
      };
  }
  return s;
}
export const isActive = (state: TimerState) =>
  !["idle", "stopped"].includes(state.phase);
export const isInspecting = (state: TimerState) =>
  state.inspectionStartedAt !== null &&
  ["inspecting", "arming", "ready"].includes(state.phase);
// Start warning when the 15-second countdown reaches six seconds remaining.
export const INSPECTION_ALERT_MS = 9000;

export function inspectionStage(ms: number) {
  return ms >= 17000
    ? "DNF · continue or cancel"
    : ms >= 15000
      ? "+2 · start before 17 seconds"
      : ms >= 12000
        ? "12 seconds elapsed"
        : ms >= 8000
          ? "8 seconds elapsed"
          : "15-second inspection";
}
export function formatTime(ms: number): string {
  const cs = Math.floor(Math.max(0, ms) / 10);
  const seconds = Math.floor(cs / 100);
  const fraction = String(cs % 100).padStart(2, "0");
  return seconds < 60
    ? `${seconds}.${fraction}`
    : `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, "0")}.${fraction}`;
}
