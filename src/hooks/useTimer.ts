import { useEffect, useRef, useState } from "react";
import { initialTimer, transition, type TimerState } from "../core/timer";
export function useTimer(
  scramble: string,
  enabled: boolean,
  complete: (duration: number, scramble: string) => void,
) {
  const [state, setState] = useState(initialTimer);
  const [notice, setNotice] = useState("");
  const current = useRef(state);
  const options = useRef({ scramble, enabled, complete });
  useEffect(() => {
    options.current = { scramble, enabled, complete };
  });
  const activeScramble = useRef("");
  const owner = useRef<string | null>(null);
  function send(action: "press" | "release" | "tick" | "cancel") {
    const before = current.current;
    const after = transition(before, action, performance.now());
    if (after === before) return;
    if (after.phase === "running" && before.phase !== "running")
      activeScramble.current = options.current.scramble;
    current.current = after;
    setState(after);
    if (after.phase === "stopped" && before.phase === "running")
      options.current.complete(after.elapsed, activeScramble.current);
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
    lost(source: string) {
      if (owner.current === source) controls.cancel();
    },
    cancel() {
      owner.current = null;
      if (["arming", "ready", "running"].includes(current.current.phase)) {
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
    const editable = (target: EventTarget | null) =>
      target instanceof HTMLElement &&
      !!target.closest(
        "input, textarea, select, button, a, summary, [contenteditable], dialog",
      );
    function down(event: KeyboardEvent) {
      if (event.code !== "Space" || editable(event.target)) return;
      event.preventDefault();
      if (!event.repeat) controls.press("keyboard");
    }
    function up(event: KeyboardEvent) {
      if (event.code === "Space") {
        if (!editable(event.target)) event.preventDefault();
        controls.release("keyboard");
      }
    }
    const visibility = () => {
      if (document.hidden) controls.cancel();
    };
    window.addEventListener("keydown", down);
    window.addEventListener("keyup", up);
    window.addEventListener("blur", controls.cancel);
    document.addEventListener("visibilitychange", visibility);
    window.addEventListener("pagehide", controls.cancel);
    return () => {
      cancelAnimationFrame(frame);
      window.removeEventListener("keydown", down);
      window.removeEventListener("keyup", up);
      window.removeEventListener("blur", controls.cancel);
      document.removeEventListener("visibilitychange", visibility);
      window.removeEventListener("pagehide", controls.cancel);
    };
  }, [controls]);
  return { state, notice, controls };
}
export const isActive = (state: TimerState) =>
  ["arming", "ready", "running"].includes(state.phase);
