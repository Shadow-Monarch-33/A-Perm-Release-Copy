import { useEffect, useLayoutEffect, useRef, type RefObject } from "react";
import type { TimerPhase } from "../core/timer";
import { useOptionalInputCoordinator } from "./InputProvider";
import type { TimerMode } from "./policy";

export interface UseTimerInputParams {
  id: string;
  mode: TimerMode;
  rootRef: RefObject<HTMLElement | null>;
  visible: boolean;
  ready: boolean;
  phase: TimerPhase;
  allowCancel: boolean;
  onPress: (source: string, eventTime?: number) => void;
  onRelease: (source: string) => void;
  onCancelPreStart: () => void;
  onCancelAttempt: () => void;
  onEscape?: () => void;
  onWakeTick: () => void;
}

export function useTimerInput(params: UseTimerInputParams) {
  const coordinator = useOptionalInputCoordinator();
  const latestRef = useRef(params);
  useLayoutEffect(() => {
    latestRef.current = params;
  });

  useEffect(() => {
    if (!coordinator) return;
    return coordinator.registerSurface({
      id: params.id,
      mode: params.mode,
      root: params.rootRef.current,
      visible: params.visible,
      ready: params.ready,
      phase: params.phase,
      allowCancel: params.allowCancel,
      onPress: (...args) => latestRef.current.onPress(...args),
      onRelease: (...args) => latestRef.current.onRelease(...args),
      onCancelPreStart: () => latestRef.current.onCancelPreStart(),
      onCancelAttempt: () => latestRef.current.onCancelAttempt(),
      onEscape: () => latestRef.current.onEscape?.(),
      onWakeTick: () => latestRef.current.onWakeTick(),
    });
  }, [coordinator, params.id, params.mode, params.rootRef]);

  useLayoutEffect(() => {
    if (!coordinator) return;
    coordinator.updateSurface({
      id: params.id,
      mode: params.mode,
      root: params.rootRef.current,
      visible: params.visible,
      ready: params.ready,
      phase: params.phase,
      allowCancel: params.allowCancel,
      onPress: (...args) => latestRef.current.onPress(...args),
      onRelease: (...args) => latestRef.current.onRelease(...args),
      onCancelPreStart: () => latestRef.current.onCancelPreStart(),
      onCancelAttempt: () => latestRef.current.onCancelAttempt(),
      onEscape: () => latestRef.current.onEscape?.(),
      onWakeTick: () => latestRef.current.onWakeTick(),
    });
  });
}
