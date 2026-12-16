import { useId, useState } from "react";
import { ChevronDown } from "lucide-react";
import { getPuzzle, isEventId } from "../../core/events";
import { formatTime } from "../../core/timer";
import { socialApi, type FriendAnalytics as AnalyticsData } from "./socialApi";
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

export function FriendAnalytics({ handle, revision }: { handle: string; revision: number }) {
  const [expanded, expand] = useState(false);
  const [choice, select] = useState("");
  const id = useId();
  // Changing the key clears the old response during access revalidation.
  // In particular, do not display previously loaded numbers after an opt-out.
  const result = useLoad(JSON.stringify([handle, revision]), () => socialApi.friendAnalytics(handle));
  const data = result.data;
  const event = data?.events.find(row => row.eventId === choice) ?? data?.events[0];
  const weeks = [...(event?.weeks ?? [])].sort((a, b) => b.weeksAgo - a.weeksAgo);
  if (data === null || (!data && !result.previousData)) return null;

  return (
    <section className="v3-surface-card v3-profile-card soc-friend-analytics" aria-labelledby={id}>
      <div className="v3-profile-card-head">
        <div>
          <h3 id={id}>Analytics</h3>
          <p className="v3-profile-hint">Weekly trends shared with mutual friends.</p>
        </div>
        <button className="v3-pill-btn soc-friend-analytics-toggle" type="button" aria-expanded={expanded}
          aria-controls={`${id}-details`} onClick={() => expand(!expanded)}>
          {expanded ? "Hide analytics" : "Show analytics"} <ChevronDown size={14} aria-hidden="true" />
        </button>
      </div>
      <div id={`${id}-details`} className="soc-friend-analytics-body" hidden={!expanded}>
        {expanded && (!data ? <LoadState error={result.error} retry={result.retry}>Checking access…</LoadState>
          : !event || !weeks.length ? <p className="v3-profile-hint">No weekly trends yet. A week appears after 5 valid synced solves in the same event.</p>
            : <>
              {data.events.length > 1 && <div className="v3-profile-event-pills" role="group" aria-label="Analytics event">
                {data.events.map(row => <button key={row.eventId} type="button"
                  className={`v3-pill-btn ${event.eventId === row.eventId ? "is-active" : ""}`}
                  aria-pressed={row.eventId === event.eventId}
                  onClick={() => select(row.eventId)}>{eventLabel(row.eventId)}</button>)}
              </div>}
              <AverageChart weeks={weeks} />
              <table className="soc-friend-analytics-table">
                <caption className="soc-friend-sr-only">{eventLabel(event.eventId)} weekly trends</caption>
                <thead><tr><th scope="col">Week</th><th scope="col">Solves</th><th scope="col">Avg. time</th></tr></thead>
                <tbody>{[...weeks].reverse().map(week => <tr key={week.weeksAgo}>
                  <th scope="row">{weekLabel(week.weeksAgo)}</th>
                  <td>{week.count}</td><td>{formatMean(week.averageMs)}</td>
                </tr>)}</tbody>
              </table>
              <p className="v3-profile-hint">Last 8 weeks (UTC). Shown for weeks with at least 5 valid solves. Times are rounded to 0.1 s.</p>
            </>)}
      </div>
    </section>
  );
}
