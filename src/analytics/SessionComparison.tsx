import { ChoiceOption, ChoiceSelect } from "../components/ui/ChoiceSelect";
import { useEffect, useMemo, useState } from "react";
import { getPuzzle, type EventId } from "../core/events";
import {
  computeSessionMetrics,
  formatStatistic,
  type SessionMetrics,
} from "../core/statistics";
import type { SolvingSession } from "../data/sessions";
import { defaultSessionId, type Solve } from "../data/solves";

type MetricRow = {
  label: string;
  getValue: (m: SessionMetrics) => string;
  getNumeric?: (m: SessionMetrics) => number | null;
  lowerIsBetter?: boolean;
};

const ROWS: readonly MetricRow[] = [
  { label: "Total solves", getValue: (m) => String(m.totalCount) },
  { label: "Valid solves", getValue: (m) => String(m.validCount) },
  {
    label: "PB Single",
    getValue: (m) => formatStatistic(m.pb),
    getNumeric: (m) => m.pb,
    lowerIsBetter: true,
  },
  {
    label: "Mean",
    getValue: (m) => formatStatistic(m.mean),
    getNumeric: (m) => m.mean,
    lowerIsBetter: true,
  },
  {
    label: "Median",
    getValue: (m) => formatStatistic(m.median),
    getNumeric: (m) => m.median,
    lowerIsBetter: true,
  },
  {
    label: "Best Ao5",
    getValue: (m) => formatStatistic(m.bestAo5),
    getNumeric: (m) => (typeof m.bestAo5 === "number" ? m.bestAo5 : null),
    lowerIsBetter: true,
  },
  {
    label: "Latest Ao5",
    getValue: (m) => formatStatistic(m.latestAo5),
    getNumeric: (m) => (typeof m.latestAo5 === "number" ? m.latestAo5 : null),
    lowerIsBetter: true,
  },
  {
    label: "Best Ao12",
    getValue: (m) => formatStatistic(m.bestAo12),
    getNumeric: (m) => (typeof m.bestAo12 === "number" ? m.bestAo12 : null),
    lowerIsBetter: true,
  },
  {
    label: "Latest Ao12",
    getValue: (m) => formatStatistic(m.latestAo12),
    getNumeric: (m) => (typeof m.latestAo12 === "number" ? m.latestAo12 : null),
    lowerIsBetter: true,
  },
  {
    label: "Best Ao50",
    getValue: (m) => formatStatistic(m.bestAo50),
    getNumeric: (m) => (typeof m.bestAo50 === "number" ? m.bestAo50 : null),
    lowerIsBetter: true,
  },
  {
    label: "Best Ao100",
    getValue: (m) => formatStatistic(m.bestAo100),
    getNumeric: (m) => (typeof m.bestAo100 === "number" ? m.bestAo100 : null),
    lowerIsBetter: true,
  },
  {
    label: "Std Dev (σ)",
    getValue: (m) => formatStatistic(m.stdDev),
    getNumeric: (m) => m.stdDev,
    lowerIsBetter: true,
  },
  {
    label: "DNF rate",
    getValue: (m) =>
      m.totalCount === 0 ? "—" : `${m.dnfPercentage.toFixed(1)}% (${m.dnfCount})`,
    getNumeric: (m) => (m.totalCount === 0 ? null : m.dnfPercentage),
    lowerIsBetter: true,
  },
];

export function SessionComparison({
  eventId,
  sessions,
  solves,
  activeSessionId,
}: {
  eventId: EventId;
  sessions: SolvingSession[];
  solves: readonly Solve[];
  activeSessionId: string;
}) {
  const [sessionAId, setSessionAId] = useState(activeSessionId);
  const [sessionBId, setSessionBId] = useState(
    () => sessions.find((s) => s.id !== activeSessionId)?.id ?? activeSessionId,
  );

  useEffect(() => {
    if (!sessions.some((s) => s.id === sessionAId)) {
      setSessionAId(activeSessionId);
    }
    if (!sessions.some((s) => s.id === sessionBId)) {
      setSessionBId(
        sessions.find((s) => s.id !== activeSessionId)?.id ?? activeSessionId,
      );
    }
  }, [sessions, activeSessionId, sessionAId, sessionBId]);

  const metricsA = useMemo(() => {
    const filtered = solves.filter(
      (s) =>
        (s.eventId ?? "333") === eventId &&
        (s.sessionId ?? defaultSessionId(eventId)) === sessionAId,
    );
    return computeSessionMetrics(filtered);
  }, [solves, eventId, sessionAId]);

  const metricsB = useMemo(() => {
    const filtered = solves.filter(
      (s) =>
        (s.eventId ?? "333") === eventId &&
        (s.sessionId ?? defaultSessionId(eventId)) === sessionBId,
    );
    return computeSessionMetrics(filtered);
  }, [solves, eventId, sessionBId]);

  const puzzle = getPuzzle(eventId);

  return (
    <section className="analytics-card" aria-labelledby="comparison-title">
      <div className="analytics-card-header">
        <div>
          <h3 id="comparison-title">Session Comparison · {puzzle.shortName}</h3>
          <p className="analytics-card-sub">
            Compare consistency, averages, and sample counts within {puzzle.name}
          </p>
        </div>
      </div>

      {sessions.length < 2 ? (
        <div className="chart-insufficient">
          <p>
            Create a second session for {puzzle.name} to compare performance
            side by side.
          </p>
        </div>
      ) : (
        <>
          <div className="comparison-selectors">
            <label className="comparison-select-label">
              <span>Session A</span>
              <ChoiceSelect
                aria-label="Compare Session A"
                value={sessionAId}
                onValueChange={(value) => setSessionAId(value)}
              >
                {sessions.map((s) => (
                  <ChoiceOption key={s.id} value={s.id}>
                    {s.name}
                    {s.archived ? " (Archived)" : ""}
                  </ChoiceOption>
                ))}
              </ChoiceSelect>
            </label>
            <label className="comparison-select-label">
              <span>Session B</span>
              <ChoiceSelect
                aria-label="Compare Session B"
                value={sessionBId}
                onValueChange={(value) => setSessionBId(value)}
              >
                {sessions.map((s) => (
                  <ChoiceOption key={s.id} value={s.id}>
                    {s.name}
                    {s.archived ? " (Archived)" : ""}
                  </ChoiceOption>
                ))}
              </ChoiceSelect>
            </label>
          </div>

          <div className="comparison-grid" role="table" aria-label="Session metric comparison">
            <div className="comparison-row comparison-head" role="row">
              <span role="columnheader">Metric</span>
              <span role="columnheader">
                {sessions.find((s) => s.id === sessionAId)?.name ?? "Session A"}
              </span>
              <span role="columnheader">
                {sessions.find((s) => s.id === sessionBId)?.name ?? "Session B"}
              </span>
            </div>
            {ROWS.map((row) => {
              const aVal = row.getValue(metricsA);
              const bVal = row.getValue(metricsB);
              const aNum = row.getNumeric?.(metricsA) ?? null;
              const bNum = row.getNumeric?.(metricsB) ?? null;
              const aBetter =
                row.lowerIsBetter &&
                aNum !== null &&
                bNum !== null &&
                aNum < bNum;
              const bBetter =
                row.lowerIsBetter &&
                aNum !== null &&
                bNum !== null &&
                bNum < aNum;
              return (
                <div key={row.label} className="comparison-row" role="row">
                  <span className="comparison-metric-name" role="rowheader">
                    {row.label}
                  </span>
                  <span
                    role="cell"
                    className={`comparison-val ${aBetter ? "better" : ""}`}
                  >
                    {aVal}
                  </span>
                  <span
                    role="cell"
                    className={`comparison-val ${bBetter ? "better" : ""}`}
                  >
                    {bVal}
                  </span>
                </div>
              );
            })}
          </div>
        </>
      )}
    </section>
  );
}
