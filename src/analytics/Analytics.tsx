import { useEffect, useMemo, useState } from "react";
import { BarChart3, Layers, Timer } from "lucide-react";
import { PuzzleSelector } from "../components/PuzzleSelector";
import { getPuzzle, type EventId } from "../core/events";
import {
  computeRollingSeries,
  computeSessionMetrics,
  filterSolvesByDateRange,
  formatStatistic,
  orderSolvesChronological,
  type DateRangeFilter,
} from "../core/statistics";
import type { SolvingSession } from "../data/sessions";
import { defaultSessionId, type Solve } from "../data/solves";
import {
  DistributionChart,
  ProgressionChart,
  RollingAveragesChart,
} from "./Charts";
import { SessionComparison } from "./SessionComparison";
import { SessionManagerModal } from "./SessionManagerModal";

export default function Analytics({
  currentEvent,
  onEventChange,
  solves,
  sessions,
  activeSessionId,
  onSelectSession,
  onCreateSession,
  onRenameSession,
  onArchiveSession,
  onRestoreSession,
  onGoToTimer,
  onDialog,
}: {
  currentEvent: EventId;
  onEventChange: (eventId: EventId) => void;
  solves: readonly Solve[];
  sessions: SolvingSession[];
  activeSessionId: string;
  onSelectSession: (eventId: EventId, sessionId: string) => void;
  onCreateSession: (eventId: EventId, name: string) => void;
  onRenameSession: (sessionId: string, name: string) => void;
  onArchiveSession: (sessionId: string) => void;
  onRestoreSession: (sessionId: string) => void;
  onGoToTimer: () => void;
  onDialog: (open: boolean) => void;
}) {
  const [scopeSessionId, setScopeSessionId] = useState<string>(activeSessionId);
  const [dateRange, setDateRange] = useState<DateRangeFilter>("all");
  const [managerOpen, setManagerOpen] = useState(false);

  const eventSessions = useMemo(
    () => sessions.filter((s) => s.eventId === currentEvent),
    [sessions, currentEvent],
  );

  useEffect(() => {
    setScopeSessionId((prev) => {
      if (prev === "__all__") return prev;
      if (eventSessions.some((s) => s.id === prev)) return prev;
      return activeSessionId;
    });
  }, [eventSessions, activeSessionId]);

  // Keep scope synced when user switches active session on Timer
  useEffect(() => {
    setScopeSessionId((prev) => (prev === "__all__" ? prev : activeSessionId));
  }, [activeSessionId]);

  useEffect(() => {
    onDialog(managerOpen);
  }, [managerOpen, onDialog]);

  const puzzle = getPuzzle(currentEvent);

  const scopedSolves = useMemo(() => {
    const byEventAndSession = solves.filter((s) => {
      const ev = s.eventId ?? "333";
      if (ev !== currentEvent) return false;
      if (scopeSessionId === "__all__") return true;
      const sid = s.sessionId ?? defaultSessionId(ev);
      return sid === scopeSessionId;
    });
    return filterSolvesByDateRange(byEventAndSession, dateRange);
  }, [solves, currentEvent, scopeSessionId, dateRange]);

  const chronological = useMemo(
    () => orderSolvesChronological(scopedSolves),
    [scopedSolves],
  );

  const metrics = useMemo(
    () => computeSessionMetrics(scopedSolves),
    [scopedSolves],
  );

  const rollingSeries = useMemo(
    () => computeRollingSeries(chronological),
    [chronological],
  );

  const scopeLabel =
    scopeSessionId === "__all__"
      ? `All ${puzzle.shortName} Sessions`
      : eventSessions.find((s) => s.id === scopeSessionId)?.name ??
        "Main Session";

  const rangeLabel =
    dateRange === "7d"
      ? "Last 7 days"
      : dateRange === "30d"
        ? "Last 30 days"
        : "All time";

  return (
    <div className="analytics-page">
      <header className="analytics-header">
        <div className="analytics-title-group">
          <div className="analytics-heading-row">
            <BarChart3 size={22} className="analytics-heading-icon" />
            <h1>Analytics</h1>
          </div>
          <p className="analytics-scope-banner" aria-live="polite">
            Showing <strong>{puzzle.name}</strong> ·{" "}
            <strong>{scopeLabel}</strong> · {rangeLabel} ({metrics.totalCount}{" "}
            {metrics.totalCount === 1 ? "solve" : "solves"})
          </p>
        </div>

        <div className="analytics-controls">
          <PuzzleSelector
            currentEvent={currentEvent}
            onSelect={onEventChange}
          />

          <label className="analytics-select-wrap">
            <span className="sr-only">Analytics session scope</span>
            <select
              aria-label="Analytics session scope"
              value={scopeSessionId}
              onChange={(e) => {
                const val = e.target.value;
                setScopeSessionId(val);
                if (
                  val !== "__all__" &&
                  eventSessions.some((s) => s.id === val && !s.archived)
                ) {
                  onSelectSession(currentEvent, val);
                }
              }}
            >
              {eventSessions.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.name}
                  {s.archived ? " (Archived)" : ""}
                </option>
              ))}
              <option value="__all__">All Sessions ({puzzle.shortName})</option>
            </select>
          </label>

          <div
            className="analytics-pill-group"
            role="group"
            aria-label="Date range filter"
          >
            {(
              [
                ["7d", "7D"],
                ["30d", "30D"],
                ["all", "All"],
              ] as const
            ).map(([id, label]) => (
              <button
                key={id}
                type="button"
                className={`analytics-pill ${dateRange === id ? "active" : ""}`}
                aria-pressed={dateRange === id}
                onClick={() => setDateRange(id)}
              >
                {label}
              </button>
            ))}
          </div>

          <button
            type="button"
            className="text-button analytics-manage-btn"
            onClick={() => setManagerOpen(true)}
          >
            <Layers size={15} />
            <span>Manage sessions</span>
          </button>
        </div>
      </header>

      {metrics.totalCount === 0 ? (
        <section className="analytics-empty" aria-label="No analytics data">
          <BarChart3 size={32} className="analytics-empty-icon" />
          <h2>No solves in {scopeLabel}</h2>
          <p>
            {dateRange !== "all"
              ? `No ${puzzle.name} solves recorded in ${rangeLabel.toLowerCase()}. Try switching to All time or completing a solve.`
              : `Complete solves on the Timer for ${puzzle.name} (${scopeLabel}) and your progression, rolling averages, and distribution will appear here.`}
          </p>
          <div className="analytics-empty-actions">
            {dateRange !== "all" && (
              <button
                type="button"
                className="text-button"
                onClick={() => setDateRange("all")}
              >
                Show All time
              </button>
            )}
            <button
              type="button"
              className="primary-action-btn"
              onClick={onGoToTimer}
            >
              <Timer size={16} />
              <span>Go to Timer</span>
            </button>
          </div>
        </section>
      ) : (
        <>
          <section
            className="analytics-kpi-grid"
            aria-label="Summary statistics"
          >
            <div className="kpi-card">
              <span className="kpi-label">PB Single</span>
              <strong className="kpi-value">
                {formatStatistic(metrics.pb)}
              </strong>
              <span className="kpi-sub">
                Slowest: {formatStatistic(metrics.worst)}
              </span>
            </div>

            <div className="kpi-card">
              <span className="kpi-label">Ao5 (Latest / Best)</span>
              <strong className="kpi-value">
                {formatStatistic(metrics.latestAo5)}
              </strong>
              <span className="kpi-sub">
                Best: {formatStatistic(metrics.bestAo5)}
              </span>
            </div>

            <div className="kpi-card">
              <span className="kpi-label">Ao12 (Latest / Best)</span>
              <strong className="kpi-value">
                {formatStatistic(metrics.latestAo12)}
              </strong>
              <span className="kpi-sub">
                Best: {formatStatistic(metrics.bestAo12)}
              </span>
            </div>

            <div className="kpi-card">
              <span className="kpi-label">Ao50 (Latest / Best)</span>
              <strong className="kpi-value">
                {formatStatistic(metrics.latestAo50)}
              </strong>
              <span className="kpi-sub">
                Best: {formatStatistic(metrics.bestAo50)}
              </span>
            </div>

            <div className="kpi-card">
              <span className="kpi-label">Ao100 (Latest / Best)</span>
              <strong className="kpi-value">
                {formatStatistic(metrics.latestAo100)}
              </strong>
              <span className="kpi-sub">
                Best: {formatStatistic(metrics.bestAo100)}
              </span>
            </div>

            <div className="kpi-card">
              <span className="kpi-label">Mean / Median</span>
              <strong className="kpi-value">
                {formatStatistic(metrics.mean)}
              </strong>
              <span className="kpi-sub">
                Median: {formatStatistic(metrics.median)}
              </span>
            </div>

            <div className="kpi-card">
              <span className="kpi-label">Consistency (σ)</span>
              <strong className="kpi-value">
                {formatStatistic(metrics.stdDev)}
              </strong>
              <span className="kpi-sub">
                Valid: {metrics.validCount}/{metrics.totalCount}
              </span>
            </div>

            <div className="kpi-card">
              <span className="kpi-label">Penalties</span>
              <strong className="kpi-value">
                {metrics.dnfPercentage.toFixed(1)}% DNF
              </strong>
              <span className="kpi-sub">
                {metrics.dnfCount} DNF · {metrics.plus2Count} +2
              </span>
            </div>
          </section>

          <div className="analytics-charts-stack">
            <ProgressionChart series={rollingSeries} pbMs={metrics.pb} />
            <div className="analytics-charts-two-col">
              <RollingAveragesChart series={rollingSeries} />
              <DistributionChart solves={scopedSolves} />
            </div>
          </div>
        </>
      )}

      <SessionComparison
        eventId={currentEvent}
        sessions={eventSessions}
        solves={solves}
        activeSessionId={activeSessionId}
      />

      <SessionManagerModal
        open={managerOpen}
        close={() => setManagerOpen(false)}
        eventId={currentEvent}
        sessions={eventSessions}
        activeSessionId={activeSessionId}
        solves={solves}
        onSelect={(id) => onSelectSession(currentEvent, id)}
        onCreate={(name) => onCreateSession(currentEvent, name)}
        onRename={onRenameSession}
        onArchive={onArchiveSession}
        onRestore={onRestoreSession}
      />
    </div>
  );
}
