import { useEffect, useState } from "react";
import { ArrowLeft, LockKeyhole } from "lucide-react";
import { useOptionalAccount } from "../../accounts/AccountProvider";
import { getPuzzle, isEventId } from "../../core/events";
import { formatTime } from "../../core/timer";
import { ChoiceOption, ChoiceSelect } from "../../components/ui/ChoiceSelect";
import {
  ProfileActivityAvatar,
  ProfileActivityLabel,
} from "../me/PublicCuberCard";
import { PracticeActivityCalendar } from "../me/PracticeActivityCalendar";
import type { ActivityDayCell } from "../me/profileInsights";
import { ProfileTrendChart } from "../me/ProfileTrendChart";
import {
  Avatar,
  LoadState,
  RelationshipControls,
  useInboxSignal,
  useLoad,
  type SocialProps,
} from "./shared";
import { socialApi, type PublicProfile } from "./socialApi";
import { People } from "./People";
const puzzle = (id: string) => (isEventId(id) ? getPuzzle(id).shortName : id);
function Stats({ stats }: { stats: NonNullable<PublicProfile["stats"]> }) {
  const [choice, setChoice] = useState("");
  const event =
    stats.events.find((e) => e.eventId === choice) || stats.events[0];
  return (
    <section className="soc-pane">
      <header className="soc-panel-head">
        <h2>Solve stats</h2>
        {event && (
          <ChoiceSelect
            aria-label="Stats puzzle"
            value={event.eventId}
            onValueChange={setChoice}
          >
            {stats.events.map((e) => (
              <ChoiceOption key={e.eventId} value={e.eventId}>
                {puzzle(e.eventId)}
              </ChoiceOption>
            ))}
          </ChoiceSelect>
        )}
      </header>
      {event ? (
        <>
          <dl className="soc-stat-strip">
            {[
              ["Solves", event.count],
              ["PB", event.pbMs === null ? "—" : formatTime(event.pbMs)],
              ["Ao5", event.ao5Ms === null ? "—" : formatTime(event.ao5Ms)],
              ["Ao12", event.ao12Ms === null ? "—" : formatTime(event.ao12Ms)],
            ].map(([k, v]) => (
              <div key={k}>
                <dt>{k}</dt>
                <dd>{v}</dd>
              </div>
            ))}
          </dl>
          {event.trendMs.length > 1 && (
            <ProfileTrendChart
              points={event.trendMs.map((ms, i) => ({
                ms,
                index: i + 1,
                ao5: null,
              }))}
            />
          )}
        </>
      ) : (
        <p>No synced solves to show yet.</p>
      )}
      {stats.practiceSessions > 0 && (
        <p>
          {stats.practiceSessions} training session
          {stats.practiceSessions === 1 ? "" : "s"}
        </p>
      )}
    </section>
  );
}
function Calendar({ days }: { days: NonNullable<PublicProfile["calendar"]> }) {
  const values = new Map(days.map((x) => [x.day, x.count]));
  const today = new Date();
  const currentYear = today.getUTCFullYear();
  const years = [
    ...new Set([
      currentYear,
      ...days.map((d) => Number(d.day.slice(0, 4))).filter(Number.isFinite),
    ]),
  ].sort((a, b) => b - a);
  const [year, setYear] = useState(currentYear);
  const first = Date.UTC(year, 0, 1);
  const last = Math.min(
    Date.UTC(year, 11, 31),
    Date.UTC(currentYear, today.getUTCMonth(), today.getUTCDate()),
  );
  const dayMs = 86400000;
  const cells: ActivityDayCell[] = Array.from(
    { length: Math.floor((last - first) / dayMs) + 1 },
    (_, i) => {
      const dateKey = new Date(first + i * dayMs).toISOString().slice(0, 10);
      const count = values.get(dateKey) || 0;
      return {
        dateKey,
        count,
        level:
          count === 0
            ? 0
            : count <= 3
              ? 1
              : count <= 10
                ? 2
                : count <= 25
                  ? 3
                  : 4,
      };
    },
  );
  return (
    <section className="soc-pane v3-practice-calendar-card">
      <header className="soc-panel-head">
        <h2>Practice activity</h2>
        <ChoiceSelect
          aria-label="Calendar year"
          value={year}
          onValueChange={(s) => setYear(Number(s))}
        >
          {years.map((y) => (
            <ChoiceOption key={y} value={y}>
              {y}
            </ChoiceOption>
          ))}
        </ChoiceSelect>
      </header>
      <PracticeActivityCalendar
        key={year}
        days={cells}
        rangeLabel={String(year)}
      />
    </section>
  );
}
export function SocialPublicProfile({
  handle,
  ...props
}: { handle: string } & SocialProps) {
  const scope = useOptionalAccount()?.scope;
  const viewer = scope?.kind === "account" ? scope.accountId : null;
  return (
    <PublicContent
      key={(viewer || "guest") + handle}
      handle={handle}
      viewer={viewer}
      {...props}
    />
  );
}
function PublicContent({
  handle,
  viewer,
  ...props
}: { handle: string; viewer: string | null } & SocialProps) {
  const [rev, bump] = useState(0);
  const refresh = () => bump((v) => v + 1);
  const [list, setList] = useState<
    "friends" | "followers" | "following" | null
  >(null);
  const result = useLoad(JSON.stringify([handle, viewer, rev]), () =>
    socialApi.profile(handle),
  );
  useInboxSignal(viewer, refresh);
  // Re-evaluate audience and note/presence expiry even without a realtime inbox event.
  useEffect(() => {
    const tick = () => {
      if (document.visibilityState === "visible") bump((v) => v + 1);
    };
    const id = window.setInterval(tick, 60000);
    window.addEventListener("focus", tick);
    return () => {
      clearInterval(id);
      window.removeEventListener("focus", tick);
    };
  }, []);
  const p = result.data;
  return (
    <section className="soc-shell" aria-label="Cuber profile">
      <a href="#/profile" className="soc-back">
        <ArrowLeft size={15} /> Profile
      </a>
      {result.error || p === undefined ? (
        <LoadState error={result.error} retry={result.retry} />
      ) : p === null ? (
        <div className="soc-pane soc-state">
          <LockKeyhole size={24} />
          <h1>Profile unavailable</h1>
          <p>This link doesn’t lead to a profile you can view.</p>
        </div>
      ) : (
        <>
          <header className="soc-pane soc-public-head">
            <ProfileActivityAvatar
              activity={p.activity || "offline"}
              showActivityDot={Boolean(p.activity)}
              note={p.statusNote || undefined}
            >
              <Avatar person={p} viewer={viewer} />
            </ProfileActivityAvatar>
            <div>
              <span className="soc-kicker">Cuber profile</span>
              <h1>{p.displayName || p.handle}</h1>
              <p>@{p.handle}</p>
              {p.activity && <ProfileActivityLabel activity={p.activity} />}
            </div>
            <RelationshipControls
              viewer={viewer}
              person={p}
              {...props}
              full
              refresh={refresh}
            />
          </header>
          {p.limited ? (
            <div className="soc-pane soc-state">
              <LockKeyhole size={21} />
              <strong>Private profile</strong>
              <p>This cuber hasn’t shared their details with you.</p>
            </div>
          ) : (
            <>
              {(p.bio ||
                p.favoriteEvent ||
                p.mainMethod ||
                p.weeklyTarget != null) && (
                <div className="soc-pane soc-about">
                  {p.bio && <p>{p.bio}</p>}
                  <dl className="soc-details">
                    {p.favoriteEvent && (
                      <div>
                        <dt>Main puzzle</dt>
                        <dd>{puzzle(p.favoriteEvent)}</dd>
                      </div>
                    )}
                    {p.mainMethod && (
                      <div>
                        <dt>Method</dt>
                        <dd>{p.mainMethod}</dd>
                      </div>
                    )}
                    {p.weeklyTarget != null && (
                      <div>
                        <dt>Weekly goal</dt>
                        <dd>{p.weeklyTarget} solves</dd>
                      </div>
                    )}
                  </dl>
                </div>
              )}
              {p.counts && (
                <section className="soc-pane">
                  <div className="soc-counts">
                    {(["friends", "followers", "following"] as const).map(
                      (k) => (
                        <button
                          key={k}
                          onClick={() => setList(list === k ? null : k)}
                          aria-expanded={list === k}
                          disabled={!viewer}
                          title={
                            !viewer ? "Sign in to view people lists" : undefined
                          }
                        >
                          <strong>{p.counts![k]}</strong>{" "}
                          {p.counts![k] === 1 && k !== "following"
                            ? k.slice(0, -1)
                            : k}
                        </button>
                      ),
                    )}
                  </div>
                  {list && (
                    <People
                      key={list}
                      kind={list}
                      viewer={viewer}
                      owner={p.handle}
                      revision={rev}
                      onChanged={refresh}
                      {...props}
                    />
                  )}
                </section>
              )}
              {p.stats && <Stats stats={p.stats} />}{" "}
              {p.calendar && <Calendar days={p.calendar} />}
            </>
          )}
        </>
      )}
    </section>
  );
}
