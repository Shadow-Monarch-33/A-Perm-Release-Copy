import { useEffect, useLayoutEffect, useRef, useState, type RefObject } from "react";
import {
  initialTimer,
  transition,
  isActive,
  isInspecting,
  type TimerAction,
} from "../core/timer";
import { type Penalty } from "../core/penalties";
import { type Preferences } from "../data/preferences";
import { createInspectionAudio } from "../core/inspectionAudio";
export { isActive } from "../core/timer";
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
  });
  useLayoutEffect(() => {
    options.current = { scramble, enabled, complete, preferences, onActive };
  });
  const activeScramble = useRef("");
  const owner = useRef<string | null>(null);
  const attemptPreferences = useRef(preferences);
  const warned = useRef(0);
  const audio = useRef<ReturnType<typeof createInspectionAudio> | null>(null);
  function send(action: TimerAction) {
    const before = current.current;
    if ((action === "press" || action === "inspect") && !isActive(before)) {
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
    const after = transition(
      before,
      action,
      performance.now(),
      attemptPreferences.current,
    );
    if (after === before) return;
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
    if (after.phase === "stopped" && before.phase === "running")
      options.current.complete(
        after.elapsed,
        activeScramble.current,
        after.inspectionPenalty,
        after.inspectionStartedAt === null
          ? undefined
          : after.inspectionElapsed,
      );
  }
  const controls = useRef({
    press(source: string) {
      if (owner.current !== null) return;
      if (!options.current.enabled && current.current.phase !== "running")
        return;
      owner.current = source;
      setNotice("");
      send("press");
    },
    release(source: string) {
      if (owner.current !== source) return;
      owner.current = null;
      send("release");
    },
    inspect() {
      if (options.current.enabled) {
        setNotice("");
        send("inspect");
      }
    },
    lost(source: string) {
      if (owner.current === source) controls.cancel();
    },
    cancel() {
      owner.current = null;
      if (isActive(current.current)) {
        send("cancel");
        setNotice("Attempt interrupted. No solve was saved.");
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
      pointerFocus = true;
      pointerTarget = e.target instanceof Element ? e.target.closest('button, a, summary, [role="button"]') : null;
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
      if (shortcutScope && e.code === "Escape" && isActive(current.current)) { controls.cancel(); return; }
      if (shortcutScope && !(e.target instanceof Node && shortcutScope.current?.contains(e.target))) return;
      if (e.key === "Tab") pointerFocus = false;
      if (!options.current.enabled && !isActive(current.current)) return;
      if (e.code === "Escape") {
        controls.cancel();
        return;
      }
      const protectedControl = protectedTarget(e.target);
      if (e.code !== "Space" || protectedControl || (interactive(e.target) && !pointerFocus)) return;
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
      if (document.hidden) controls.cancel();
    };
    document.addEventListener("pointerdown", pointer, true);
    document.addEventListener("focusin", focus, true);
    window.addEventListener("keydown", down);
    window.addEventListener("keyup", up);
    window.addEventListener("blur", controls.cancel);
    window.addEventListener("pagehide", controls.cancel);
    document.addEventListener("visibilitychange", visibility);
    return () => {
      cancelAnimationFrame(frame);
      document.removeEventListener("pointerdown", pointer, true);
      document.removeEventListener("focusin", focus, true);
      window.removeEventListener("keydown", down);
      window.removeEventListener("keyup", up);
      window.removeEventListener("blur", controls.cancel);
      window.removeEventListener("pagehide", controls.cancel);
      document.removeEventListener("visibilitychange", visibility);
      audio.current?.dispose();
    };
  }, [controls]);
  return { state, notice, controls };
}
