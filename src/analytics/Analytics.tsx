import { ChoiceOption, ChoiceSelect } from "../components/ui/ChoiceSelect";
import { useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { BarChart3, ChevronDown, Layers, Timer } from "lucide-react";
import { PuzzleSelector } from "../components/PuzzleSelector";
import { ScreenHeader } from "../components/ui/ScreenHeader";
import { Tabs, type TabOption } from "../components/ui/Tabs";
import type { ProgressRouteSubview } from "../app/routePaths";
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

type ChartView = "progression" | "rolling" | "distribution";

const PROGRESS_SUBVIEW_TABS: readonly TabOption<ProgressRouteSubview>[] = [
  { id: "summary", label: "Summary" },
  { id: "charts", label: "Charts" },
  { id: "compare", label: "Compare" },
  { id: "sessions", label: "Sessions" },
];

const CHART_VIEW_OPTIONS: readonly { id: ChartView; label: string }[] = [
  { id: "progression", label: "Progression" },
  { id: "rolling", label: "Rolling Averages" },
  { id: "distribution", label: "Distribution" },
];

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
  onDeleteSession,
  onGoToTimer,
  onDialog,
  routeSubview = "summary",
  onRouteSubviewChange,
  profile,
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
  onDeleteSession?: (eventId: EventId, sessionId: string) => void | Promise<void>;
  onGoToTimer: () => void;
  onDialog: (open: boolean) => void;
  routeSubview?: ProgressRouteSubview;
  onRouteSubviewChange?: (subview: ProgressRouteSubview) => void;
  profile?: { recap?: ReactNode };
}) {
  const [scopeSessionId, setScopeSessionId] = useState<string>(activeSessionId);
  const [dateRange, setDateRange] = useState<DateRangeFilter>("all");
  const [chartView, setChartView] = useState<ChartView>("progression");
  const [managerOpen, setManagerOpen] = useState(false);
  const prevActiveSessionRef = useRef(activeSessionId);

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

  useEffect(() => {
    const prevActive = prevActiveSessionRef.current;
    prevActiveSessionRef.current = activeSessionId;
    if (prevActive !== activeSessionId) {
      setScopeSessionId((prev) => (prev === prevActive ? activeSessionId : prev));
    }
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

  const selectedScopeSession = eventSessions.find((s) => s.id === scopeSessionId);
  const scopeLabel =
    scopeSessionId === "__all__"
      ? `All ${puzzle.shortName} Sessions`
      : selectedScopeSession?.name ?? "Main Session";
  const recordingSessionName =
    eventSessions.find((s) => s.id === activeSessionId)?.name ?? "Main Session";

  const rangeLabel =
    dateRange === "7d"
      ? "Last 7 days"
      : dateRange === "30d"
        ? "Last 30 days"
        : "All time";

  function selectSubview(next: ProgressRouteSubview) {
    onRouteSubviewChange?.(next);
  }

  const recording = (
    <span className="analytics-recording-badge" data-testid="progress-recording-badge">
      Recording session (Timer): <strong>{recordingSessionName}</strong>
      {scopeSessionId !== "__all__" &&
        scopeSessionId !== activeSessionId &&
        selectedScopeSession &&
        !selectedScopeSession.archived && (
          <button
            type="button"
            className="text-button"
            onClick={() => onSelectSession(currentEvent, scopeSessionId)}
          >
            Set as recording session
          </button>
        )}
    </span>
  );
  const controls = (
    <div className="analytics-controls">
      <PuzzleSelector
        compact={Boolean(profile)}
        currentEvent={currentEvent}
        onSelect={onEventChange}
      />

      <label className="analytics-select-wrap">
        <span>Analysis scope</span>
        <ChoiceSelect
          aria-label="Analysis scope"
          value={scopeSessionId}
          onValueChange={(value) => setScopeSessionId(value)}
        >
          {eventSessions.map((s) => (
            <ChoiceOption key={s.id} value={s.id}>
              {s.name}
              {s.archived ? " (Archived)" : ""}
            </ChoiceOption>
          ))}
          <ChoiceOption value="__all__">All Sessions ({puzzle.shortName})</ChoiceOption>
        </ChoiceSelect>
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
    </div>
  );
  const views = (
    <div className="progress-subview-tabs">
      <Tabs
        ariaLabel="Progress views"
        idPrefix="progress-subview"
        items={PROGRESS_SUBVIEW_TABS}
        value={routeSubview}
        onChange={selectSubview}
      />
    </div>
  );

  return (
    <div className="analytics-page">
      {profile ? (
        <header className="profile-analytics-header">
          {views}
          <details className="profile-analytics-filters" data-testid="profile-analytics-filters">
            <summary>
              <span className="profile-analytics-scope" aria-live="polite">
                <strong>{puzzle.shortName}</strong>
                <span>{scopeLabel}</span>
                <span>{rangeLabel}</span>
              </span>
              <span className="profile-analytics-disclosure-label">
                Filters <ChevronDown size={14} aria-hidden="true" />
              </span>
            </summary>
            <div className="profile-analytics-filter-body">
              {controls}
              {recording}
            </div>
          </details>
        </header>
      ) : (
        <header className="analytics-header">
          <ScreenHeader
            title="Progress"
            subtitle="Explore solves by analysis scope without changing which session the Timer records to."
            actions={
              <button
                type="button"
                className="text-button analytics-manage-btn"
                onClick={() => setManagerOpen(true)}
              >
                <Layers size={15} />
                <span>Manage sessions</span>
              </button>
            }
          />

          <div className="analytics-scope-strip">
            <p className="analytics-scope-banner" aria-live="polite">
              Analysis scope: <strong>{puzzle.name}</strong> ·{" "}
              <strong>{scopeLabel}</strong> · {rangeLabel} ({metrics.totalCount}{" "}
              {metrics.totalCount === 1 ? "solve" : "solves"})
            </p>
            {recording}
          </div>

          {controls}

          {views}
        </header>
      )}

      {routeSubview === "summary" && metrics.totalCount === 0 && (
          <section className="analytics-empty" aria-label="No analytics data">
            <BarChart3 size={32} className="analytics-empty-icon" />
            <h2>No solves in {scopeLabel}</h2>
            <p>
              {profile
                ? dateRange === "all" ? "Complete a solve to start tracking this session." : "Try a wider date range or a different session."
                : dateRange !== "all"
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
      )}
      {routeSubview === "summary" && metrics.totalCount > 0 && (
        profile ? <ProfileOverview metrics={metrics} recap={profile.recap} /> : (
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

            <div className="progress-summary-next">
              <span className="muted">
                Inspect trends and accessible tables in Charts, or compare two sessions side-by-side.
              </span>
              <div className="progress-chart-switcher">
                <button
                  type="button"
                  className="text-button"
                  onClick={() => selectSubview("charts")}
                >
                  Open Charts
                </button>
                <button
                  type="button"
                  className="text-button"
                  onClick={() => selectSubview("compare")}
                >
                  Compare Sessions
                </button>
              </div>
            </div>
          </>
        )
      )}

      {profile?.recap && routeSubview === "summary" && metrics.totalCount === 0 && (
        <details className="profile-analytics-more">
          <summary>
            More stats <ChevronDown size={14} aria-hidden="true" />
          </summary>
          <div className="profile-analytics-more-body">{profile.recap}</div>
        </details>
      )}

      {routeSubview === "charts" && (
        metrics.totalCount === 0 ? (
          <section className="analytics-empty" aria-label="No chart data">
            <BarChart3 size={32} className="analytics-empty-icon" />
            <h2>No solves in {scopeLabel}</h2>
            <p>{profile ? "Record a solve or change your filters." : "Record solves in this scope or select another Analysis scope to inspect charts."}</p>
          </section>
        ) : (
          <section aria-label="Progress charts">
            <div
              className="progress-chart-switcher"
              role="group"
              aria-label="Chart view"
            >
              {CHART_VIEW_OPTIONS.map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  className={`analytics-pill ${chartView === opt.id ? "active" : ""}`}
                  aria-pressed={chartView === opt.id}
                  onClick={() => setChartView(opt.id)}
                >
                  {opt.label}
                </button>
              ))}
            </div>

            <div className="analytics-charts-stack">
              {chartView === "progression" && (
                <ProgressionChart series={rollingSeries} pbMs={metrics.pb} />
              )}
              {chartView === "rolling" && (
                <RollingAveragesChart series={rollingSeries} />
              )}
              {chartView === "distribution" && (
                <DistributionChart solves={scopedSolves} />
              )}
            </div>
          </section>
        )
      )}

      {routeSubview === "compare" && (
        <SessionComparison
          eventId={currentEvent}
          sessions={eventSessions}
          solves={solves}
          activeSessionId={activeSessionId}
        />
      )}

      {routeSubview === "sessions" && (
        <section className="progress-sessions-panel" aria-label="Progress sessions">
          <div>
            <h2>{puzzle.name} Sessions</h2>
            <p className="muted">
              Choose which session to inspect in Progress, or explicitly change where the Timer records new solves.
            </p>
          </div>
          <ul className="progress-sessions-list">
            {eventSessions.map((s) => {
              const count = solves.filter(
                (item) =>
                  (item.eventId ?? "333") === currentEvent &&
                  (item.sessionId ?? defaultSessionId(currentEvent)) === s.id,
              ).length;
              const isRecording = s.id === activeSessionId;
              const isAnalyzing = s.id === scopeSessionId;
              return (
                <li key={s.id} className="progress-session-row">
                  <div className="progress-session-meta">
                    <strong>
                      {s.name}
                      {s.archived ? " (Archived)" : ""}
                    </strong>
                    <span className="muted">
                      {count} {count === 1 ? "solve" : "solves"}
                      {isRecording ? " · Timer recording here" : ""}
                      {isAnalyzing ? " · Current analysis scope" : ""}
                    </span>
                  </div>
                  <div className="progress-session-actions">
                    <button
                      type="button"
                      className="text-button"
                      onClick={() => {
                        setScopeSessionId(s.id);
                        selectSubview("summary");
                      }}
                    >
                      Analyze
                    </button>
                    {!s.archived && !isRecording && (
                      <button
                        type="button"
                        className="text-button"
                        onClick={() => onSelectSession(currentEvent, s.id)}
                      >
                        Record here
                      </button>
                    )}
                  </div>
                </li>
              );
            })}
          </ul>
          <div>
            <button
              type="button"
              className="text-button"
              onClick={() => setManagerOpen(true)}
            >
              Create, rename, or archive sessions
            </button>
          </div>
        </section>
      )}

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
        onDelete={
          onDeleteSession ? (id) => onDeleteSession(currentEvent, id) : undefined
        }
      />
    </div>
  );
}

function ProfileOverview({
  metrics,
  recap,
}: {
  metrics: ReturnType<typeof computeSessionMetrics>;
  recap?: ReactNode;
}) {
  const primary = [
    { label: "Personal best", value: formatStatistic(metrics.pb) },
    { label: "Latest Ao5", value: formatStatistic(metrics.latestAo5) },
    { label: "Solves", value: String(metrics.totalCount) },
  ];
  const details = [
    ["Slowest", formatStatistic(metrics.worst)],
    ["Best Ao5", formatStatistic(metrics.bestAo5)],
    ["Ao12 (latest / best)", `${formatStatistic(metrics.latestAo12)} / ${formatStatistic(metrics.bestAo12)}`],
    ["Ao50 (latest / best)", `${formatStatistic(metrics.latestAo50)} / ${formatStatistic(metrics.bestAo50)}`],
    ["Ao100 (latest / best)", `${formatStatistic(metrics.latestAo100)} / ${formatStatistic(metrics.bestAo100)}`],
    ["Mean / median", `${formatStatistic(metrics.mean)} / ${formatStatistic(metrics.median)}`],
    ["Consistency (σ)", formatStatistic(metrics.stdDev)],
    ["Valid solves", `${metrics.validCount} / ${metrics.totalCount}`],
    ["DNF rate", `${metrics.dnfPercentage.toFixed(1)}%`],
    ["Penalties", `${metrics.dnfCount} DNF · ${metrics.plus2Count} +2`],
  ];
  return (
    <section className="profile-analytics-overview" aria-label="Summary statistics">
      <dl className="profile-analytics-essentials" data-testid="profile-analytics-essentials">
        {primary.map(({ label, value }) => (
          <div key={label}>
            <dt>{label}</dt>
            <dd>{value}</dd>
          </div>
        ))}
      </dl>
      <details className="profile-analytics-more">
        <summary>
          More stats <ChevronDown size={14} aria-hidden="true" />
        </summary>
        <div className="profile-analytics-more-body">
          <dl className="profile-analytics-detail-list">
            {details.map(([label, value]) => (
              <div key={label}>
                <dt>{label}</dt>
                <dd>{value}</dd>
              </div>
            ))}
          </dl>
          {recap}
        </div>
      </details>
    </section>
  );
}
