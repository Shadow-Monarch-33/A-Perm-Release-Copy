import { useEffect, useLayoutEffect, useRef, useState, type RefObject } from "react";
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

const NON_STOP_KEYS = new Set([
  "Shift",
  "Control",
  "Alt",
  "Meta",
  "AltGraph",
  "CapsLock",
  "NumLock",
  "ScrollLock",
  "Fn",
  "FnLock",
  "Hyper",
  "Super",
  "Symbol",
  "SymbolLock",
  "ContextMenu",
  "WakeUp",
]);

export function isStoppableKeyEvent(e: KeyboardEvent): boolean {
  if (e.repeat || e.isComposing || e.keyCode === 229) return false;
  if (e.ctrlKey || e.metaKey || e.altKey) return false;
  if (NON_STOP_KEYS.has(e.key)) return false;
  return true;
}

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
  ) => void,
  preferences: Preferences,
  onActive: (active: boolean) => void,
  shortcutScope?: RefObject<HTMLElement | null>,
  timerOptions?: UseTimerOptions,
) {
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
  const activePointers = useRef<Set<number>>(new Set());
  const solveStartSource = useRef<string | null>(null);
  const solveStartedAt = useRef<number>(0);
  const startingPointers = useRef<Set<number>>(new Set());
  const restoredRef = useRef(false);
  const attemptLockedRef = useRef(false);

  function expireInspectionDNF(now: number, before: TimerState) {
    if (options.current.singleAttempt) {
      attemptLockedRef.current = true;
    }
    const inspElapsed =
      before.inspectionStartedAt !== null
        ? Math.max(0, now - before.inspectionStartedAt)
        : 17000;
    owner.current = null;
    startingPointers.current.clear();
    solveStartSource.current = null;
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
      attemptPreferences.current = options.current.preferences;
      activeScramble.current = options.current.scramble;
      warned.current = 0;
      startingPointers.current.clear();
      solveStartSource.current = null;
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
          !audio.current?.warn(stage)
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
      startingPointers.current.clear();
      solveStartSource.current = null;
      options.current.complete(
        after.elapsed,
        activeScramble.current,
        after.inspectionPenalty,
        after.inspectionStartedAt === null
          ? undefined
          : after.inspectionElapsed,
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
      startingPointers.current.clear();
      solveStartSource.current = null;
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
      startingPointers.current.clear();
      solveStartSource.current = null;
      if (isActive(current.current)) {
        send("cancel");
        setNotice("Attempt cancelled. No solve was saved.");
      }
    },
  }).current;
  useEffect(() => {
    let frame: number;
    function update() {
      send("tick");
      frame = requestAnimationFrame(update);
    }
    frame = requestAnimationFrame(update);
    let pointerFocus = false;
    let pointerTarget: Element | null = null;
    const pointer = (e: PointerEvent) => {
      activePointers.current.add(e.pointerId);
      pointerFocus = true;
      pointerTarget = e.target instanceof Element ? e.target.closest('button, a, summary, [role="button"]') : null;
    };
    const pointerEnd = (e: PointerEvent) => {
      activePointers.current.delete(e.pointerId);
      startingPointers.current.delete(e.pointerId);
      if (activePointers.current.size === 0) {
        solveStartSource.current = null;
      }
    };
    const focus = (e: FocusEvent) => {
      if (e.target !== pointerTarget) {
        pointerFocus = pointerFocus && !!pointerTarget?.closest('dialog');
        pointerTarget = e.target instanceof Element ? e.target : null;
      }
    };
    const protectedTarget = (target: EventTarget | null) => {
      if (!(target instanceof Element)) return false;
      const off=target.closest('[data-timer-shortcuts="off"]');
      return !!target.closest('input, textarea, select, [contenteditable], dialog') || !!off && (!shortcutScope || !!shortcutScope.current?.contains(off));
    };
    const interactive = (target: EventTarget | null) => protectedTarget(target) || target instanceof Element && !!target.closest('button, a, summary');
    function down(e: KeyboardEvent) {
      if (document.hidden) return;
      if (shortcutScope && e.code === "Escape" && isActive(current.current)) {
        if (!options.current.allowCancel) {
          options.current.onEscapePress?.();
          return;
        }
        controls.cancel();
        return;
      }
      if (shortcutScope && !(e.target instanceof Node && shortcutScope.current?.contains(e.target))) return;
      if (e.key === "Tab") pointerFocus = false;
      if (!options.current.enabled && !isActive(current.current)) return;
      if (e.code === "Escape") {
        if (!options.current.allowCancel) {
          options.current.onEscapePress?.();
          return;
        }
        controls.cancel();
        return;
      }
      if (current.current.phase === "running") {
        if (isStoppableKeyEvent(e)) {
          e.preventDefault();
          controls.press("keyboard");
        }
        return;
      }
      const protectedControl = protectedTarget(e.target);
      if (e.code !== "Space" || protectedControl || (interactive(e.target) && !pointerFocus)) {
        return;
      }
      e.preventDefault();
      if (!e.repeat) controls.press("keyboard");
    }
    function up(e: KeyboardEvent) {
      // A stop can disable starting while its save/scramble is pending; still release the held key.
      if (
        !options.current.enabled &&
        !isActive(current.current) &&
        owner.current !== "keyboard"
      )
        return;
      if (e.code === "Space") {
        if (owner.current === "keyboard" || !interactive(e.target)) e.preventDefault();
        controls.release("keyboard");
      }
    }
    const visibility = () => {
      if (document.hidden) {
        // Never interrupt running or inspecting solves on tab switch.
        // Only clear an unfinished pre-start key/pointer hold if the user leaves before releasing.
        if (owner.current !== null && current.current.phase !== "running" && current.current.phase !== "inspecting") {
          controls.cancelPreStart();
        }
      } else {
        send("tick");
      }
    };
    const onWindowBlur = () => {
      // Never cancel running or inspecting solves on window blur; only release an unstarted hold.
      if (owner.current !== null && current.current.phase !== "running" && current.current.phase !== "inspecting") {
        controls.cancelPreStart();
      }
    };
    const onWindowFocus = () => {
      send("tick");
    };
    document.addEventListener("pointerdown", pointer, true);
    document.addEventListener("pointerup", pointerEnd, true);
    document.addEventListener("pointercancel", pointerEnd, true);
    document.addEventListener("focusin", focus, true);
    window.addEventListener("keydown", down);
    window.addEventListener("keyup", up);
    window.addEventListener("blur", onWindowBlur);
    window.addEventListener("focus", onWindowFocus);
    document.addEventListener("visibilitychange", visibility);
    return () => {
      cancelAnimationFrame(frame);
      document.removeEventListener("pointerdown", pointer, true);
      document.removeEventListener("pointerup", pointerEnd, true);
      document.removeEventListener("pointercancel", pointerEnd, true);
      document.removeEventListener("focusin", focus, true);
      window.removeEventListener("keydown", down);
      window.removeEventListener("keyup", up);
      window.removeEventListener("blur", onWindowBlur);
      window.removeEventListener("focus", onWindowFocus);
      document.removeEventListener("visibilitychange", visibility);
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

  return { state, notice, controls };
}
