import { useEffect, useLayoutEffect, useRef, useState } from "react";
import {
  initialTimer,
  transition,
  isActive,
  isInspecting,
  type TimerAction,
  type TimerState,
} from "../core/timer";
import { type Penalty } from "../core/penalties";
import { type Preferences } from "../data/preferences";
import { createInspectionAudio } from "../core/inspectionAudio";
export { isActive } from "../core/timer";
export { isStoppableKeyEvent } from "../input/policy";

export interface UseTimerOptions {
  allowCancel?: boolean;
  autoExpireInspectionDNF?: boolean;
  singleAttempt?: boolean;
  onEscapePress?: () => void;
  restoreAttempt?: {
    phase: "inspecting" | "running";
    wallStartMs: number;
    inspectionPenalty?: Penalty;
  } | null;
}

export function useTimer(
  scramble: string,
  enabled: boolean,
  complete: (
    duration: number,
    scramble: string,
    penalty: Penalty,
    inspectionDuration?: number,
    manualPenalty?: Penalty,
  ) => void,
  preferences: Preferences,
  onActive: (active: boolean) => void,
  _legacyScope?: unknown,
  timerOptions?: UseTimerOptions,
) {
  void _legacyScope;
  const [state, setState] = useState(initialTimer);
  const [notice, setNotice] = useState("");
  const current = useRef(state);
  const options = useRef({
    scramble,
    enabled,
    complete,
    preferences,
    onActive,
    allowCancel: timerOptions?.allowCancel ?? true,
    autoExpireInspectionDNF: timerOptions?.autoExpireInspectionDNF ?? false,
    singleAttempt: timerOptions?.singleAttempt ?? false,
    onEscapePress: timerOptions?.onEscapePress,
  });
  useLayoutEffect(() => {
    options.current = {
      scramble,
      enabled,
      complete,
      preferences,
      onActive,
      allowCancel: timerOptions?.allowCancel ?? true,
      autoExpireInspectionDNF: timerOptions?.autoExpireInspectionDNF ?? false,
      singleAttempt: timerOptions?.singleAttempt ?? false,
      onEscapePress: timerOptions?.onEscapePress,
    };
  });
  const activeScramble = useRef("");
  const owner = useRef<string | null>(null);
  const attemptPreferences = useRef(preferences);
  const warned = useRef(0);
  const audio = useRef<ReturnType<typeof createInspectionAudio> | null>(null);
  const solveStartedAt = useRef<number>(0);
  const restoredRef = useRef(false);
  const attemptLockedRef = useRef(false);
  const pendingManualPenaltyRef = useRef<Penalty | undefined>(undefined);
  const [stoppedManualPenalty, setStoppedManualPenalty] = useState<Penalty>("none");

  function expireInspectionDNF(now: number, before: TimerState) {
    if (options.current.singleAttempt) {
      attemptLockedRef.current = true;
    }
    const inspElapsed =
      before.inspectionStartedAt !== null
        ? Math.max(0, now - before.inspectionStartedAt)
        : 17000;
    owner.current = null;
    const stopped: TimerState = {
      ...initialTimer,
      phase: "stopped",
      stoppedAt: now,
      inspectionStartedAt: before.inspectionStartedAt,
      inspectionElapsed: inspElapsed,
      inspectionPenalty: "dnf",
    };
    current.current = stopped;
    setState(stopped);
    if (isActive(before)) {
      options.current.onActive(false);
    }
    options.current.complete(
      0,
      activeScramble.current || options.current.scramble,
      "dnf",
      inspElapsed,
    );
  }

  function send(action: TimerAction) {
    const before = current.current;
    const now = performance.now();
    if ((action === "press" || action === "inspect") && !isActive(before)) {
      pendingManualPenaltyRef.current = undefined;
      setStoppedManualPenalty("none");
      attemptPreferences.current = options.current.preferences;
      activeScramble.current = options.current.scramble;
      warned.current = 0;
      if (
        attemptPreferences.current.warningSound &&
        attemptPreferences.current.inspectionWarnings
      ) {
        audio.current ??= createInspectionAudio();
        audio.current.unlock();
      }
    }
    if (
      options.current.autoExpireInspectionDNF &&
      isInspecting(before) &&
      before.inspectionStartedAt !== null &&
      now - before.inspectionStartedAt >= 17000 &&
      (action === "tick" || action === "release" || action === "press")
    ) {
      expireInspectionDNF(now, before);
      return;
    }
    const after = transition(
      before,
      action,
      now,
      attemptPreferences.current,
    );
    if (after === before) return;
    if (
      options.current.autoExpireInspectionDNF &&
      isInspecting(after) &&
      after.inspectionStartedAt !== null &&
      now - after.inspectionStartedAt >= 17000
    ) {
      expireInspectionDNF(now, after);
      return;
    }
    if (before.phase !== "running" && after.phase === "running") {
      solveStartedAt.current = now;
    }
    current.current = after;
    setState(after);
    if (isActive(before) !== isActive(after))
      options.current.onActive(isActive(after));
    if (isInspecting(after) && attemptPreferences.current.inspectionWarnings) {
      const stage =
        after.inspectionElapsed >= 12000
          ? 12
          : after.inspectionElapsed >= 8000
            ? 8
            : 0;
      if (stage > warned.current) {
        warned.current = stage;
        if (
          attemptPreferences.current.warningSound &&
          !audio.current?.warn(stage, attemptPreferences.current.warningVolume)
        )
          setNotice(
            "Sound unavailable. Visual inspection warnings are active.",
          );
      }
    }
    if (after.phase === "stopped" && before.phase === "running") {
      if (options.current.singleAttempt) {
        attemptLockedRef.current = true;
      }
      owner.current = null;
      const finalManualPenalty = pendingManualPenaltyRef.current;
      pendingManualPenaltyRef.current = undefined;
      setStoppedManualPenalty(finalManualPenalty ?? "none");
      options.current.complete(
        after.elapsed,
        activeScramble.current,
        after.inspectionPenalty,
        after.inspectionStartedAt === null
          ? undefined
          : after.inspectionElapsed,
        finalManualPenalty,
      );
    }
  }

  const controls = useRef({
    press(source: string, eventTime?: number) {
      if (attemptLockedRef.current) return;
      if (typeof document !== "undefined" && document.hidden) return;
      if (owner.current !== null) return;
      if (!options.current.enabled && current.current.phase !== "running")
        return;
      if (current.current.phase === "running") {
        if (eventTime !== undefined && eventTime <= solveStartedAt.current) {
          return;
        }
      }
      owner.current = source;
      setNotice("");
      send("press");
      if (current.current.phase === "stopped") {
        owner.current = null;
      }
    },
    release(source: string) {
      if (attemptLockedRef.current) return;
      if (owner.current !== source) return;
      owner.current = null;
      send("release");
    },
    inspect() {
      if (attemptLockedRef.current) return;
      if (options.current.enabled) {
        setNotice("");
        send("inspect");
      }
    },
    lost() {
      // No-op: lost pointer capture during gesture lift must never abort the solve
    },
    cancelPreStart() {
      owner.current = null;
      const phase = current.current.phase;
      if (phase === "running" || phase === "inspecting") return;
      if (phase === "arming" || phase === "ready") {
        if (current.current.inspectionStartedAt !== null) {
          const reverted = { ...current.current, phase: "inspecting" as const };
          current.current = reverted;
          setState(reverted);
          return;
        }
        send("cancel");
      } else if (phase === "inspection-start") {
        send("cancel");
      }
    },
    cancel() {
      if (!options.current.allowCancel) return;
      owner.current = null;
      if (isActive(current.current)) {
        send("cancel");
        setNotice("");
      }
    },
    cancelAsDnf() {
      if (!options.current.allowCancel) return;
      owner.current = null;
      if (current.current.phase === "running") {
        pendingManualPenaltyRef.current = "dnf";
        send("dnf");
        setNotice("");
      } else if (isActive(current.current)) {
        pendingManualPenaltyRef.current = undefined;
        send("cancel");
        setNotice("");
      }
    },
    tick() {
      send("tick");
    },
    /**
     * Put a finished timer back to 0.00 (e.g. after switching puzzle), so the
     * previous puzzle's time is not shown above an empty session. Keeps
     * stoppedAt so the short re-press guard after a stop still applies.
     */
    clearResult() {
      if (current.current.phase !== "stopped") return;
      const cleared = { ...initialTimer, stoppedAt: current.current.stoppedAt };
      current.current = cleared;
      setState(cleared);
      setStoppedManualPenalty("none");
    },
  }).current;

  useEffect(() => {
    let frame: number;
    function update() {
      send("tick");
      frame = requestAnimationFrame(update);
    }
    frame = requestAnimationFrame(update);
    return () => {
      cancelAnimationFrame(frame);
      audio.current?.dispose();
    };
  }, [controls]);

  // Guaranteed inspection DNF timeout even if requestAnimationFrame is throttled (e.g. background tab / phone lock)
  useEffect(() => {
    if (
      !timerOptions?.autoExpireInspectionDNF ||
      state.inspectionStartedAt === null ||
      !isInspecting(state)
    ) {
      return;
    }
    const remainingMs = Math.max(
      0,
      17000 - (performance.now() - state.inspectionStartedAt),
    );
    const id = window.setTimeout(() => {
      send("tick");
    }, remainingMs + 15);
    return () => window.clearTimeout(id);
  }, [timerOptions?.autoExpireInspectionDNF, state.inspectionStartedAt, state.phase]);

  // Restore an in-progress Battle attempt (e.g. after refresh/reconnect)
  useEffect(() => {
    const restore = timerOptions?.restoreAttempt;
    if (restoredRef.current || !restore || !enabled || isActive(current.current)) {
      return;
    }
    restoredRef.current = true;
    const now = performance.now();
    const elapsedMs = Math.max(0, Date.now() - restore.wallStartMs);
    attemptPreferences.current = preferences;
    activeScramble.current = scramble;
    if (restore.phase === "inspecting") {
      if (timerOptions?.autoExpireInspectionDNF && elapsedMs >= 17000) {
        const stopped: TimerState = {
          ...initialTimer,
          phase: "stopped",
          stoppedAt: now,
          inspectionStartedAt: now - elapsedMs,
          inspectionElapsed: elapsedMs,
          inspectionPenalty: "dnf",
        };
        current.current = stopped;
        setState(stopped);
        complete(0, scramble, "dnf", elapsedMs);
        return;
      }
      const next: TimerState = {
        ...initialTimer,
        phase: "inspecting",
        inspectionStartedAt: now - elapsedMs,
        inspectionElapsed: elapsedMs,
      };
      current.current = next;
      setState(next);
      onActive(true);
    } else if (restore.phase === "running") {
      const startedAt = now - elapsedMs;
      solveStartedAt.current = startedAt;
      const next: TimerState = {
        ...initialTimer,
        phase: "running",
        startedAt,
        elapsed: elapsedMs,
        inspectionPenalty: restore.inspectionPenalty ?? "none",
      };
      current.current = next;
      setState(next);
      onActive(true);
    }
  }, [enabled, timerOptions?.restoreAttempt]);

  return { state, notice, controls, stoppedManualPenalty };
}
