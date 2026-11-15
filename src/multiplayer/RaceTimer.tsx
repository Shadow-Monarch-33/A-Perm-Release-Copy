import { useCallback, useEffect, useRef } from "react";
import { effectiveResult, type Penalty } from "../core/penalties";
import { isInspecting } from "../core/timer";
import type { Preferences } from "../data/preferences";
import { useTimer, type UseTimerOptions } from "../hooks/useTimer";
import { TimerFace } from "../components/TimerFace";
import type { RoundSubmission } from "./types";

export interface PendingBattleSolve {
  roundId: string;
  durationMs: number;
  inspectionPenalty: Penalty;
  submitting: boolean;
  chosenPenalty?: Penalty;
  error?: string | null;
}

export function RaceTimer({
  scramble,
  roundId,
  enabled,
  preferences,
  pendingSolve,
  submittedResult,
  serverSubmitted = false,
  inspectionDnfNotice = false,
  restoreAttempt,
  onActiveChange,
  onActivityChange,
  onAttemptStart,
  onSolveStopped,
  onSelectFinalPenalty,
  onEscapePress,
}: {
  scramble: string;
  roundId: string;
  enabled: boolean;
  preferences: Preferences;
  pendingSolve?: PendingBattleSolve;
  submittedResult?: RoundSubmission;
  serverSubmitted?: boolean;
  inspectionDnfNotice?: boolean;
  restoreAttempt?: UseTimerOptions["restoreAttempt"];
  onActiveChange: (active: boolean) => void;
  onActivityChange?: (activity: "scrambling" | "inspecting" | "solving") => void;
  onAttemptStart?: (
    phase: "inspecting" | "running",
    wallStartMs: number,
    inspectionPenalty: Penalty,
  ) => void;
  onSolveStopped: (durationMs: number, inspectionPenalty: Penalty) => void;
  onSelectFinalPenalty: (penalty: Penalty) => void;
  onEscapePress?: () => void;
}) {
  const canTime = enabled && !submittedResult && !pendingSolve && !serverSubmitted;
  const lastReportedRef = useRef<string>("");
  const lastAttemptPhaseRef = useRef<string>("");

  useEffect(() => {
    lastReportedRef.current = "";
    lastAttemptPhaseRef.current = "";
  }, [roundId]);

  const handleComplete = useCallback(
    (duration: number, _scramble: string, inspectionPenalty: Penalty) => {
      onSolveStopped(duration, inspectionPenalty);
    },
    [onSolveStopped],
  );

  const timer = useTimer(
    scramble,
    canTime,
    handleComplete,
    preferences,
    onActiveChange,
    undefined,
    {
      allowCancel: false,
      autoExpireInspectionDNF: true,
      singleAttempt: true,
      onEscapePress,
      restoreAttempt,
    },
  );

  useEffect(() => {
    if (!canTime) return;
    if (
      timer.state.phase === "inspecting" &&
      timer.state.inspectionStartedAt !== null &&
      lastAttemptPhaseRef.current !== `${roundId}:inspecting`
    ) {
      lastAttemptPhaseRef.current = `${roundId}:inspecting`;
      const wallStart = Date.now() - Math.max(0, timer.state.inspectionElapsed);
      onAttemptStart?.("inspecting", wallStart, "none");
    } else if (
      timer.state.phase === "running" &&
      lastAttemptPhaseRef.current !== `${roundId}:running`
    ) {
      lastAttemptPhaseRef.current = `${roundId}:running`;
      const wallStart = Date.now() - Math.max(0, timer.state.elapsed);
      onAttemptStart?.("running", wallStart, timer.state.inspectionPenalty);
    }
  }, [canTime, onAttemptStart, roundId, timer.state]);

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

  if (submittedResult || serverSubmitted) {
    const formatted = submittedResult
      ? effectiveResult({
          duration: submittedResult.durationMs,
          manualPenalty: submittedResult.penalty,
          inspectionPenalty: submittedResult.inspectionPenalty,
        })
      : null;
    const penaltyClass =
      formatted?.label === "DNF"
        ? "penalty-dnf"
        : (formatted?.added ?? 0) > 0
          ? "penalty-plus2"
          : "";
    return (
      <div className="battle-waiting-timer" data-testid="mp-submitted-time">
        <span className="battle-waiting-label">
          {inspectionDnfNotice ? "Inspection DNF" : "Confirmed time"}
        </span>
        <strong className={`battle-waiting-value tabular-nums ${penaltyClass}`}>
          {formatted ? formatted.label : "Submitted"}
        </strong>
        {inspectionDnfNotice && (
          <p
            className="battle-inspection-dnf-note"
            data-testid="mp-inspection-dnf-notice"
          >
            Inspection exceeded 17 seconds — DNF
          </p>
        )}
        <p className="battle-waiting-hint">Waiting for opponent…</p>
      </div>
    );
  }

  if (pendingSolve) {
    const formatted = effectiveResult({
      duration: pendingSolve.durationMs,
      manualPenalty: pendingSolve.chosenPenalty ?? "none",
      inspectionPenalty: pendingSolve.inspectionPenalty,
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
        {pendingSolve.inspectionPenalty === "+2" && (
          <span className="battle-inspection-badge">Inspection +2 applied</span>
        )}
        {pendingSolve.error && (
          <p className="battle-submit-error" role="alert" data-testid="mp-submit-error">
            {pendingSolve.error}
          </p>
        )}
        <div className="post-solve-actions" aria-label="Finalize round result">
          <button
            type="button"
            className="result-none"
            disabled={pendingSolve.submitting}
            onClick={() => onSelectFinalPenalty("none")}
            data-testid="mp-result-ok"
          >
            OK
          </button>
          <button
            type="button"
            className="result-+2"
            disabled={pendingSolve.submitting}
            onClick={() => onSelectFinalPenalty("+2")}
            data-testid="mp-result-plus2"
          >
            +2
          </button>
          <button
            type="button"
            className="result-dnf"
            disabled={pendingSolve.submitting}
            onClick={() => onSelectFinalPenalty("dnf")}
            data-testid="mp-result-dnf"
          >
            DNF
          </button>
        </div>
        {pendingSolve.submitting && (
          <p className="battle-waiting-hint">Submitting result…</p>
        )}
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
    </div>
  );
}
