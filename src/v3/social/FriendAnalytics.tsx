import { useId, useState } from "react";
import { ChevronDown, ChevronUp } from "lucide-react";
import { getPuzzle, isEventId, type EventId } from "../../core/events";
import { formatTime } from "../../core/timer";
import { socialApi, type FriendAnalytics as AnalyticsData } from "./socialApi";
import { Tabs, type TabOption } from "../../components/ui/Tabs";
import { ChoiceOption, ChoiceSelect } from "../../components/ui/ChoiceSelect";
import { ProfileStatsOverview } from "../../analytics/ProfileStatsOverview";
import { ProfilePuzzlePicker } from "../me/ProfilePuzzlePicker";
import type { ProfileStatsPeriod, PublicProfile } from "./socialApi";
import { LoadState, useLoad } from "./shared";

const weekLabel = (ago: number) => ago === 0 ? "This week" : ago === 1 ? "Last week" : `${ago} weeks ago`;
const eventLabel = (id: string) => isEventId(id) ? getPuzzle(id).name : id;
const formatMean = (ms: number) => formatTime(ms).slice(0, -1) + " s";

function AverageChart({ weeks }: { weeks: AnalyticsData["events"][number]["weeks"] }) {
  const averages = weeks.map(week => week.averageMs);
  const min = Math.min(...averages);
  const max = Math.max(...averages);
  const points = weeks.map(week => ({
    week: week.weeksAgo,
    x: 8 + (7 - week.weeksAgo) * 40,
    y: min === max ? 33 : 8 + ((max - week.averageMs) / (max - min)) * 50,
  }));
  // Weeks with too few solves are absent, not zeroes or interpolated data.
  return (
    <figure className="soc-friend-chart">
      <figcaption>Weekly average time <span>Faster ↓</span></figcaption>
      <svg viewBox="0 0 296 66" preserveAspectRatio="none" aria-hidden="true">
        <path className="soc-friend-chart-grid" d="M8 8H288 M8 33H288 M8 58H288" />
        {points.map((point, i) => {
          const before = points[i - 1];
          return (
            <g key={point.week}>
              {before?.week === point.week + 1 &&
                <path className="soc-friend-chart-line" d={`M${before.x} ${before.y} L${point.x} ${point.y}`} />}
              <path className="soc-friend-chart-dot" d={`M${point.x} ${point.y} h.01`} />
            </g>
          );
        })}
      </svg>
      <div aria-hidden="true"><span>7 weeks ago</span><span>This week</span></div>
    </figure>
  );
}

type View = "summary" | "charts" | "compare" | "sessions";
const tabs: readonly TabOption<View>[] = [
  { id: "summary", label: "Summary" }, { id: "charts", label: "Charts" },
  { id: "compare", label: "Compare" }, { id: "sessions", label: "Sessions" },
];
const periods = [["all", "All time"], ["30d", "30 days"], ["7d", "7 days"]] as const;
const format = (ms: number | null | undefined) => ms == null ? "—" : formatTime(ms);

export function FriendAnalytics({ handle, revision, eventId, onPuzzleChange, stats }: {
  handle: string; revision: number; eventId: EventId;
  onPuzzleChange: (event: EventId) => void; stats: PublicProfile["stats"];
}) {
  const [expanded, expand] = useState(false);
  const [view, setView] = useState<View>("summary");
  const [selectedPeriod, setPeriod] = useState<ProfileStatsPeriod>("all");
  const id = useId();
  const result = useLoad(JSON.stringify([handle, revision]), () => socialApi.friendAnalytics(handle));
  const data = result.data;
  const weeks = [...(data?.events.find(row => row.eventId === eventId)?.weeks ?? [])].sort((a, b) => b.weeksAgo - a.weeksAgo);
  const period = stats?.periods ? selectedPeriod : "all";
  const record = (stats?.periods?.[period] ?? stats?.events)?.find(row => row.eventId === eventId);
  if (data === null || (!data && !result.previousData)) return null;

  return (
    <section className="v3-surface-card v3-profile-card v3-profile-analytics" aria-label="Analytics">
      <div className="v3-profile-card-head">
        <h3>Analytics</h3>
        <button className="v3-disclosure-btn" type="button" aria-expanded={expanded}
          aria-controls={expanded ? `${id}-details` : undefined} onClick={() => {
            if (expanded) setView("summary");
            expand(!expanded);
          }}>
          <span>{expanded ? "Hide analytics" : "Show analytics"}</span>
          {expanded ? <ChevronUp size={15} aria-hidden="true" /> : <ChevronDown size={15} aria-hidden="true" />}
        </button>
      </div>
      {expanded && <div id={`${id}-details`} className="v3-me-analytics-panel">
        {!data ? <LoadState error={result.error} retry={result.retry}>Checking access…</LoadState> :
          <div className="analytics-page">
            <header className="profile-analytics-header">
              <Tabs ariaLabel="Progress views" idPrefix={id} items={tabs} value={view} onChange={setView} />
              <details className="profile-analytics-filters">
                <summary>
                  <span className="profile-analytics-scope">
                    <strong>{getPuzzle(eventId).shortName}</strong>
                    <span>All sessions</span>
                    <span>{view === "summary" ? periods.find(([key]) => key === period)?.[1] : "Last 8 weeks"}</span>
                  </span>
                  <span className="profile-analytics-disclosure-label">Filters <ChevronDown size={14} aria-hidden="true" /></span>
                </summary>
                <div className="profile-analytics-filter-body">
                  <ProfilePuzzlePicker eventId={eventId} onChange={onPuzzleChange} label="Analytics puzzle" />
                  {view === "summary" && stats?.periods && <ChoiceSelect value={period} onValueChange={key => {
                    if (key === "all" || key === "30d" || key === "7d") setPeriod(key);
                  }} aria-label="Analytics time range">
                    {periods.map(([key, label]) => <ChoiceOption key={key} value={key}>{label}</ChoiceOption>)}
                  </ChoiceSelect>}
                </div>
              </details>
            </header>
            <div role="tabpanel" id={`${id}-panel-${view}`} aria-labelledby={`${id}-tab-${view}`}>
              {view === "summary" ? <ProfileStatsOverview
                primary={[
                  { label: "Personal best", value: format(record?.pbMs) },
                  { label: "Best Ao5", value: format(record?.ao5Ms) },
                  { label: "Solves", value: record ? String(record.count) : stats ? "0" : "—" },
                ]}
                details={[["Best Ao12", format(record?.ao12Ms)]]}
              /> : view === "sessions" ? <p className="v3-profile-hint">Individual solve sessions aren’t shared.</p>
                : !weeks.length ? <p className="v3-profile-hint">No weekly trends for {getPuzzle(eventId).name} yet. A week appears after 5 valid synced solves in the same event.</p>
                : view === "charts" ? <AverageChart weeks={weeks} />
                : <table className="soc-friend-analytics-table">
                  <caption className="soc-friend-sr-only">{eventLabel(eventId)} weekly trends</caption>
                  <thead><tr><th scope="col">Week</th><th scope="col">Solves</th><th scope="col">Avg. time</th></tr></thead>
                  <tbody>{[...weeks].reverse().map(week => <tr key={week.weeksAgo}>
                    <th scope="row">{weekLabel(week.weeksAgo)}</th>
                    <td>{week.count}</td><td>{formatMean(week.averageMs)}</td>
                  </tr>)}</tbody>
                </table>}
            </div>
          </div>}
      </div>}
    </section>
  );
}
