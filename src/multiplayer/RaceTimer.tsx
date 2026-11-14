import { useCallback, useEffect, useRef } from "react";
import { effectiveResult, type Penalty } from "../core/penalties";
import { isInspecting } from "../core/timer";
import type { Preferences } from "../data/preferences";
import { useTimer } from "../hooks/useTimer";
import { TimerFace } from "../components/TimerFace";
import type { RoundSubmission } from "./types";

export function RaceTimer({
  scramble,
  roundId,
  enabled,
  preferences,
  submittedResult,
  onActiveChange,
  onActivityChange,
  onSubmitResult,
  onUpdatePenalty,
}: {
  scramble: string;
  roundId: string;
  enabled: boolean;
  preferences: Preferences;
  submittedResult?: RoundSubmission;
  onActiveChange: (active: boolean) => void;
  onActivityChange?: (activity: "scrambling" | "inspecting" | "solving") => void;
  onSubmitResult: (
    durationMs: number,
    penalty: Penalty,
    inspectionPenalty: Penalty,
  ) => void;
  onUpdatePenalty?: (penalty: Penalty) => void;
}) {
  const canTime = enabled && !submittedResult;
  const lastReportedRef = useRef<string>("");

  useEffect(() => {
    lastReportedRef.current = "";
  }, [roundId]);

  const handleComplete = useCallback(
    (duration: number, _scramble: string, inspectionPenalty: Penalty) => {
      onSubmitResult(duration, "none", inspectionPenalty);
    },
    [onSubmitResult],
  );

  const timer = useTimer(
    scramble,
    canTime,
    handleComplete,
    preferences,
    onActiveChange,
  );

  useEffect(() => {
    if (!canTime || !onActivityChange) return;
    let next: "scrambling" | "inspecting" | "solving" | null = null;
    if (timer.state.phase === "running") {
      next = "solving";
    } else if (isInspecting(timer.state)) {
      next = "inspecting";
    } else if (timer.state.phase === "idle") {
      next = "scrambling";
    }
    if (next && lastReportedRef.current !== `${roundId}:${next}`) {
      lastReportedRef.current = `${roundId}:${next}`;
      onActivityChange(next);
    }
  }, [canTime, onActivityChange, roundId, timer.state]);

  if (submittedResult) {
    const formatted = effectiveResult({
      duration: submittedResult.durationMs,
      manualPenalty: submittedResult.penalty,
      inspectionPenalty: submittedResult.inspectionPenalty,
    });
    const penaltyClass =
      formatted.label === "DNF"
        ? "penalty-dnf"
        : formatted.added > 0
          ? "penalty-plus2"
          : "";
    return (
      <div className="battle-waiting-timer" data-testid="mp-submitted-time">
        <span className="battle-waiting-label">Your time</span>
        <strong className={`battle-waiting-value tabular-nums ${penaltyClass}`}>
          {formatted.label}
        </strong>
        {onUpdatePenalty && (
          <div className="post-solve-actions" aria-label="Round result penalty">
            {(
              [
                ["none", "OK"],
                ["+2", "+2"],
                ["dnf", "DNF"],
              ] as const
            ).map(([value, label]) => (
              <button
                key={value}
                type="button"
                className={`result-${value} ${submittedResult.penalty === value ? "selected" : ""}`}
                onClick={() => onUpdatePenalty(value)}
              >
                {label}
              </button>
            ))}
          </div>
        )}
        <p className="battle-waiting-hint">Waiting for opponent…</p>
      </div>
    );
  }

  return (
    <div className="battle-race-timer">
      <TimerFace
        state={timer.state}
        enabled={canTime}
        controls={timer.controls}
        notice={timer.notice}
        inspectionEnabled={preferences.inspectionEnabled}
        hideRunningTime={preferences.hideRunningTime}
        warnings={preferences.inspectionWarnings}
      />
      {!isInspecting(timer.state) && timer.state.phase === "inspection-start" && (
        <button
          type="button"
          className="text-button cancel-inspection"
          onClick={timer.controls.cancel}
        >
          Cancel inspection
        </button>
      )}
    </div>
  );
}
