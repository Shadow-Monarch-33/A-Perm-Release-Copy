import { useEffect, useRef, useState } from "react";
import { useTimer } from "../hooks/useTimer";
import { TimerFace } from "../components/TimerFace";
import { effectiveResult } from "../core/penalties";
import type { Preferences } from "../data/preferences";
import type { Exercise, ExecutionAttempt } from "./records";
import { useTimerInput } from "../input/useTimerInput";

export function ExecutionTimer({
  exercise,
  enabled,
  visible = true,
  preferences,
  onActive,
  save,
  last,
}: {
  exercise: Exercise;
  enabled: boolean;
  visible?: boolean;
  preferences: Preferences;
  onActive: (active: boolean) => void;
  save: (a: ExecutionAttempt) => void;
  last?: ExecutionAttempt;
}) {
  const scope = useRef<HTMLDivElement>(null);
  const surfaceRef = useRef<HTMLDivElement | null>(null);
  const [latest, setLatest] = useState<string | null>(null);
  const timer = useTimer(
    exercise.setup,
    enabled,
    (duration) => {
      const a: ExecutionAttempt = {
        ...exercise,
        version: 1,
        id: crypto.randomUUID(),
        duration,
        completedAt: Date.now(),
        manualPenalty: "none",
      };
      setLatest(a.id);
      save(a);
    },
    { ...preferences, inspectionEnabled: false, warningSound: false },
    onActive,
    scope,
  );

  useTimerInput({
    id: "execution-timer",
    mode: "execution",
    rootRef: surfaceRef,
    visible,
    ready: enabled,
    phase: timer.state.phase,
    allowCancel: true,
    onPress: timer.controls.press,
    onRelease: timer.controls.release,
    onCancelPreStart: timer.controls.cancelPreStart,
    onCancelAttempt: timer.controls.cancel,
    onWakeTick: timer.controls.tick,
  });

  useEffect(() => {
    if (!enabled) timer.controls.cancel();
  }, [enabled, timer.controls]);

  useEffect(() => {
    surfaceRef.current?.focus({ preventScroll: true });
    return () => timer.controls.cancel();
  }, [timer.controls]);

  return (
    <div ref={scope} className="execution-timer">
      <TimerFace
        surfaceRef={surfaceRef}
        kind="execution"
        state={timer.state}
        enabled={enabled}
        controls={timer.controls}
        notice={timer.notice.replace(
          "No solve was saved.",
          "No execution was saved.",
        )}
        inspectionEnabled={false}
        hideRunningTime={preferences.hideRunningTime}
        warnings={false}
        stoppedResult={
          last?.id === latest ? effectiveResult(last).label : undefined
        }
      />
    </div>
  );
}
