import { useEffect, useState } from "react";
import { ArrowLeft, Check, Copy, RotateCcw, Trophy } from "lucide-react";
import { RaceTimer } from "../multiplayer/RaceTimer";
import { ScrambleDisplay } from "../components/ScrambleDisplay";
import { ScramblePreview } from "../components/ScramblePreview";
import { getPuzzle } from "../core/events";
import type { Preferences } from "../data/preferences";
import { effectiveResult, type Penalty } from "../core/penalties";
import { formatStatistic } from "../core/statistics";
import { formatTime } from "../core/timer";
import {
  challengeTitle,
  compare,
  confirm,
  reserve,
  resultTime,
  score,
  stop,
  type Entry,
  type Result,
} from "./engine";

function getAo5TrimmedIndices(results: Result[]): { bestIdx: number; worstIdx: number } | null {
  if (results.length !== 5) return null;
  let bestIdx = 0;
  let worstIdx = 0;
  const values = results.map((r) => {
    const t = resultTime(r);
    return t === null ? Number.POSITIVE_INFINITY : t;
  });
  for (let i = 1; i < 5; i++) {
    if (values[i] < values[bestIdx]) bestIdx = i;
    if (values[i] > values[worstIdx]) worstIdx = i;
  }
  if (bestIdx === worstIdx) {
    worstIdx = bestIdx === 0 ? 1 : 0;
  }
  return { bestIdx, worstIdx };
}

export function Arena({
  entry,
  save,
  busy,
  visible,
  preferences,
  onActive,
  back,
  backLabel = "All challenges",
  share,
  copied,
  rematch,
}: {
  entry: Entry;
  save: (e: Entry, stopped?: boolean) => Promise<Entry | null>;
  busy: boolean;
  visible: boolean;
  preferences: Preferences;
  onActive: (active: boolean) => void;
  back: () => void;
  backLabel?: string;
  share?: () => void;
  copied?: boolean;
  rematch?: () => void;
}) {
  const [timerActive, setTimerActive] = useState(false);
  const d = entry.definition;
  const last = entry.attempts.at(-1);
  const inProgress = Boolean(last && last.status !== "confirmed");
  const index = inProgress && last ? last.index : entry.attempts.length;
  const expired = d.expiresAt !== undefined && Date.now() >= d.expiresAt;
  const puzzleName = getPuzzle(d.eventId).name;

  // Only lock navigation while actively inspecting/timing or persisting an IDB write.
  // Idle/pending states must never trap the user inside Challenges or Ghost Race.
  useEffect(() => {
    onActive(timerActive || busy);
    return () => onActive(false);
  }, [timerActive, busy, onActive]);

  useEffect(() => {
    if (last?.status === "reserved" && visible) {
      requestAnimationFrame(() =>
        document
          .querySelector<HTMLElement>(".challenge-arena .timer-area")
          ?.focus({ preventScroll: true }),
      );
    }
  }, [last?.index, last?.status, visible]);

  const pending =
    last?.status === "pending"
      ? {
          roundId: `${d.id}-${index}`,
          durationMs: last.result!.duration,
          inspectionPenalty: last.result!.inspectionPenalty,
          submitting: busy,
        }
      : undefined;

  const confirmedResults = entry.attempts
    .filter((a) => a.status === "confirmed")
    .map((a) => a.result!);
  const finalValue = entry.completedAt ? score(d.kind, confirmedResults, d.targetMs) : null;
  const trimmed =
    entry.completedAt && (d.kind === "ao5" || d.kind === "daily")
      ? getAo5TrimmedIndices(confirmedResults)
      : null;

  async function finalized(penalty: Penalty) {
    if (!last) return;
    const done = confirm(entry, index, penalty);
    await save(done.completedAt || expired ? done : reserve(done));
  }

  const currentScramble =
    d.scrambles[Math.min(index, d.scrambles.length - 1)] ?? "";

  return (
    <article className="challenge-arena">
      <header className="arena-topbar">
        <button
          type="button"
          disabled={timerActive || busy}
          className="arena-back-btn v3-back-btn"
          onClick={back}
        >
          <ArrowLeft size={16} />
          <span>{backLabel}</span>
        </button>

        <div className="arena-meta">
          <h2>{challengeTitle[d.kind]}</h2>
          <span className="arena-pill">{puzzleName}</span>
          <span
            className={`arena-pill arena-state-pill ${
              entry.completedAt
                ? "is-done"
                : pending
                  ? "is-pending"
                  : timerActive
                    ? "is-running"
                    : ""
            }`}
            data-testid="arena-state-pill"
          >
            {entry.completedAt
              ? "Completed"
              : pending
                ? "Pending confirmation"
                : timerActive
                  ? "Running"
                  : busy
                    ? "Saving…"
                    : last?.status === "reserved"
                      ? "Reserved"
                      : "Ready"}
          </span>
          <span className="arena-pill arena-pill-muted">
            {entry.completedAt
              ? "Complete"
              : d.scrambles.length === 1
                ? "1 attempt"
                : `Attempt ${Math.min(index + 1, d.scrambles.length)} of ${d.scrambles.length}`}
          </span>
        </div>

        {share && d.kind !== "ghost" && (
          <button
            type="button"
            disabled={timerActive || busy}
            className="arena-share-btn"
            onClick={share}
          >
            {copied ? <Check size={15} /> : <Copy size={15} />}
            <span>{copied ? "Copied link" : entry.completedAt ? "Share result" : "Share challenge"}</span>
          </button>
        )}
      </header>

      {d.scrambles.length > 1 && (
        <ol className="arena-stepper" aria-label="Attempt progress">
          {d.scrambles.map((_, idx) => {
            const attempt = entry.attempts[idx];
            const isCurrent = !entry.completedAt && idx === index;
            const isDiscarded =
              trimmed !== null && (idx === trimmed.bestIdx || idx === trimmed.worstIdx);
            const label =
              attempt?.status === "confirmed" && attempt.result
                ? effectiveResult(attempt.result).label
                : attempt?.status === "pending"
                  ? "Confirm"
                  : isCurrent
                    ? "Now"
                    : `Solve ${idx + 1}`;
            return (
              <li
                key={idx}
                className={`arena-step ${attempt?.status === "confirmed" ? "is-done" : ""} ${isCurrent ? "is-current" : ""} ${isDiscarded ? "is-discarded" : ""}`}
              >
                <span className="arena-step-index">#{idx + 1}</span>
                <strong className="arena-step-val">
                  {isDiscarded ? `(${label})` : label}
                </strong>
              </li>
            );
          })}
        </ol>
      )}

      {d.kind === "negative-split" && !entry.completedAt && (
        <p className="arena-note">Make each solve faster than the previous one. A clean run is scored by total time.</p>
      )}
      {d.kind === "time-call" && !entry.completedAt && (
        <p className="arena-note">Aim for <strong>{formatTime(d.targetMs!)}</strong> on all three solves. The live clock stays hidden.</p>
      )}
      {d.ghost && (
        <div className="ghost-target-banner" data-testid="ghost-target-banner">
          <div className="ghost-target-who">
            <span className="ghost-target-label">Ghost target</span>
            <strong>{d.ghost.nickname}</strong>
            <span className="ghost-target-sub">
              {puzzleName}
              {d.ghost.date
                ? ` · ${new Date(d.ghost.date).toLocaleDateString()}`
                : " · Shared target"}
            </span>
          </div>
          <div className="ghost-target-score">
            <strong className="ghost-target-time">{effectiveResult(d.ghost).label}</strong>
            {(d.ghost.inspectionPenalty !== "none" || d.ghost.manualPenalty !== "none") && (
              <span className="ghost-penalty-tag">
                {d.ghost.manualPenalty !== "none"
                  ? d.ghost.manualPenalty.toUpperCase()
                  : d.ghost.inspectionPenalty.toUpperCase()}
              </span>
            )}
          </div>
        </div>
      )}

      {!entry.completedAt && (
        <div className="arena-solve-stage">
          <div className="arena-scramble-wrap">
            <ScrambleDisplay
              value={currentScramble}
              eventId={d.eventId}
              variant="battle"
            />
            <details className="arena-preview-details">
              <summary>Scramble preview</summary>
              <ScramblePreview scramble={currentScramble} eventId={d.eventId} />
            </details>
          </div>

          {last?.status === "reserved" || pending ? (
            <RaceTimer
              key={`${d.id}-${index}`}
              scramble={d.scrambles[index]}
              roundId={`${d.id}-${index}`}
              enabled={visible && !busy}
              visible={visible}
              mode={d.kind === "ghost" ? "ghost" : "challenge"}
              preferences={d.kind === 'time-call' ? { ...preferences, hideRunningTime: true } : preferences}
              pendingSolve={pending}
              onActiveChange={setTimerActive}
              onSolveStopped={(durationMs, inspectionPenalty) =>
                void save(
                  stop(entry, index, {
                    duration: durationMs,
                    inspectionPenalty,
                    manualPenalty: "none",
                  }),
                  true,
                )
              }
              onSelectFinalPenalty={(p) => void finalized(p)}
              targetMs={d.ghost?.effective ?? undefined}
              onEscapePress={() => {}}
            />
          ) : expired ? (
            <div className="arena-empty-state" role="status">
              <p>This daily challenge has expired. Your recorded attempts remain in history.</p>
            </div>
          ) : (
            <div className="arena-start-box">
              <button
                type="button"
                className="arena-primary-btn"
                disabled={busy}
                onClick={() => void save(reserve(entry))}
              >
                Start attempt
              </button>
              <p className="arena-note">
                Starting reserves this scramble. Refreshing mid-attempt records DNF.
              </p>
            </div>
          )}
        </div>
      )}

      {entry.completedAt && (
        <div className="challenge-result-card" data-testid="challenge-result">
          <div className="result-hero">
            <div className="result-hero-badge">
              <Trophy size={18} />
              <span>
                {d.kind === "ao5" || d.kind === "daily"
                  ? "WCA Ao5"
                  : d.kind === "sprint"
                    ? "Best Single"
                    : d.kind === "time-call" ? "Average off target"
                      : d.kind === "negative-split" ? "Total time" : "Your Result"}
              </span>
            </div>
            <strong className="result-hero-value">
              {formatStatistic(finalValue)}
            </strong>
            {d.kind === "negative-split" && finalValue === "DNF" && (
              <p className="result-outcome">To qualify, all three solves must count and each must be faster than the last.</p>
            )}
            {d.kind === "time-call" && <p className="result-outcome">Target: {formatTime(d.targetMs!)} · Lower is better</p>}
            {d.ghost && (
              <p className="result-outcome" data-testid="ghost-outcome">
                {compare(finalValue, d.ghost.effective ?? "DNF")}
              </p>
            )}
            {entry.peer && (
              <p className="result-outcome">
                {compare(finalValue, score(d.kind, entry.peer.results, d.targetMs))} ·{" "}
                {entry.peer.nickname}:{" "}
                {formatStatistic(score(d.kind, entry.peer.results, d.targetMs))}
              </p>
            )}
          </div>

          <div className="result-actions">
            {rematch && (
              <button
                type="button"
                className="arena-primary-btn"
                disabled={busy}
                onClick={rematch}
              >
                <RotateCcw size={16} />
                <span>Race again</span>
              </button>
            )}
            {share && d.kind !== "ghost" && (
              <button
                type="button"
                className="arena-primary-btn"
                onClick={share}
              >
                {copied ? <Check size={16} /> : <Copy size={16} />}
                <span>{copied ? "Result link copied" : "Copy result link"}</span>
              </button>
            )}
            <button
              type="button"
              className="arena-secondary-btn"
              onClick={back}
            >
              {d.kind === "ghost" ? "Choose another ghost" : "Back to Challenges"}
            </button>
          </div>
        </div>
      )}

      {entry.attempts.length > 0 && (
        <section className="arena-attempts-section">
          <h3>Attempts</h3>
          <ol className="challenge-results">
            {entry.attempts.map((a) => {
              const isDiscarded =
                trimmed !== null &&
                (a.index === trimmed.bestIdx || a.index === trimmed.worstIdx);
              const eff = a.result ? effectiveResult(a.result).label : "In progress";
              return (
                <li key={a.index} className={isDiscarded ? "is-discarded" : ""}>
                  <span className="attempt-num">#{a.index + 1}</span>
                  <strong className="attempt-time">
                    {isDiscarded ? `(${eff})` : eff}
                  </strong>
                  {a.result && a.result.inspectionPenalty !== "none" && (
                    <span className="attempt-tag">
                      Insp {a.result.inspectionPenalty.toUpperCase()}
                    </span>
                  )}
                  {a.result && a.result.manualPenalty !== "none" && (
                    <span className="attempt-tag">
                      {a.result.manualPenalty.toUpperCase()}
                    </span>
                  )}
                  <details className="attempt-details">
                    <summary>Scramble & raw</summary>
                    <p className="attempt-scramble">{d.scrambles[a.index]}</p>
                    {a.result && (
                      <p className="attempt-raw">
                        Raw {formatTime(a.result.duration)} · inspection{" "}
                        {a.result.inspectionPenalty} · manual{" "}
                        {a.result.manualPenalty}
                      </p>
                    )}
                  </details>
                </li>
              );
            })}
          </ol>
        </section>
      )}

      {entry.peer && (
        <details className="arena-peer-details">
          <summary>{entry.peer.nickname}’s shared attempts</summary>
          <ol className="challenge-results">
            {entry.peer.results.map((r: Result, i) => (
              <li key={i}>
                <span className="attempt-num">#{i + 1}</span>
                <strong className="attempt-time">{effectiveResult(r).label}</strong>
              </li>
            ))}
          </ol>
        </details>
      )}

      <p className="arena-footnote">
        Casual self-timed results saved only in {d.kind === "ghost" ? "Ghost" : "Challenges"} history.
      </p>
    </article>
  );
}
