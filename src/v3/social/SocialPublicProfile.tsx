import { useEffect, useState } from "react";
import { ArrowLeft, Box, Flag, LockKeyhole, Route, X } from "lucide-react";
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
import { socialApi, type Action, type PublicProfile } from "./socialApi";
import { People } from "./People";
import "./public-profile.css";
const puzzle = (id: string) => (isEventId(id) ? getPuzzle(id).shortName : id);
function Stats({ stats }: { stats: NonNullable<PublicProfile["stats"]> }) {
  const [choice, setChoice] = useState("");
  const event =
    stats.events.find((e) => e.eventId === choice) || stats.events[0];
  return (
    <section className="soc-pane soc-public-stats">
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
              <div key={k} data-metric={k}>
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
  const [softRev, reconcile] = useState(0);
  const refresh = (action?: Action) => {
    // Keep keyboard focus on additive actions; never retain privileged projections
    // across a removal, an unknown external change, or an account transition.
    if (action && ["follow", "request_friend", "accept_follow", "accept_friend"].includes(action)) {
      reconcile((v) => v + 1);
    } else {
      bump((v) => v + 1);
    }
  };
  const [list, setList] = useState<
    "friends" | "followers" | "following" | null
  >(null);
  const result = useLoad(JSON.stringify([handle, viewer, rev]), () => socialApi.profile(handle), softRev);
  useInboxSignal(viewer, refresh);
  // Re-evaluate audience and note/presence expiry even without a realtime inbox event.
  useEffect(() => {
    const tick = () => {
      if (document.visibilityState === "visible") bump((v) => v + 1);
    };
    const id = window.setInterval(tick, 60000);
    return () => {
      clearInterval(id);
    };
  }, []);
  // Preserve the current confirmation across a background refresh, but
  // unmount every private field and disable mutations until reauthorized.
  // PublicContent is keyed by viewer and handle, so this never spans accounts.
  const rechecking = !result.error && result.data === undefined && Boolean(result.previousData);
  const p = rechecking ? result.previousData : result.data;
  const backToSocial = (
    <a href="#/profile/social?tab=friends" className="v3-back-btn" title="Back to Social">
        <ArrowLeft size={15} aria-hidden="true" /><span>Social</span>
      </a>
  );
  return (
    <section className="soc-shell soc-passport" aria-label="Cuber profile" data-testid="social-public-profile">
      {(result.error || p === undefined || rechecking) && backToSocial}
      {result.error || p === undefined ? (
        <LoadState error={result.error} retry={result.retry} />
      ) : p === null ? (
        <div className="soc-pane soc-state">
          <LockKeyhole size={24} />
          <div className="v3-title-back">{backToSocial}<h1>Profile unavailable</h1></div>
          <p>This link doesn’t lead to a profile you can view.</p>
          {viewer && <a href="#/profile/social?tab=discover">Find cubers</a>}
        </div>
      ) : (
        <>
          <header className="soc-id-card soc-public-head">
            <div className="soc-id-band" aria-hidden="true">
              <span>A Perm <b>/</b> Cuber profile</span>
              <svg viewBox="0 0 150 94" fill="none" focusable="false">
                <g stroke="currentColor" strokeWidth="1.6" strokeLinejoin="round">
                  <path d="m79 -10 55 32v60l-55 31-55-31V22zM24 22l55 32 55-32M79 54v59"/>
                  <path d="m42 12 55 32v59M61 1l55 32v59M98 1 42 33v59M116 12 61 44v59M24 42l55 32 55-32M24 62l55 32 55-32"/>
                </g>
                <path fill="currentColor" opacity=".65" d="m44 35 15 9v15l-15-9z"/>
              </svg>
            </div>
            <div className="soc-id-content">
              {rechecking ? <p role="status">Checking profile access…</p> : <>
              <div className="soc-id-who">
                <ProfileActivityAvatar activity={p.activity || "offline"} showActivityDot={Boolean(p.activity)} note={p.statusNote || undefined}>
                  <Avatar person={p} viewer={viewer} />
                </ProfileActivityAvatar>
                <div className="soc-id-name">
                  <div className="v3-title-back">{backToSocial}<h1>{p.displayName || p.handle}</h1></div>
                  <div className="soc-id-handle"><span>@{p.username ?? p.handle}</span>{p.activity && <ProfileActivityLabel activity={p.activity} />}</div>
                </div>
              </div>
              {!p.limited && p.bio && <p className="soc-id-bio">{p.bio}</p>}
              {!p.limited && (p.favoriteEvent || p.mainMethod || p.weeklyTarget != null) && (
                <dl className="soc-id-details">
                  {p.favoriteEvent && <div><dt><Box size={15} />Main puzzle</dt><dd>{puzzle(p.favoriteEvent)}</dd></div>}
                  {p.mainMethod && <div><dt><Route size={15} />Method</dt><dd>{p.mainMethod}</dd></div>}
                  {p.weeklyTarget != null && <div><dt><Flag size={15} />Weekly goal</dt><dd>{p.weeklyTarget} solves</dd></div>}
                </dl>
              )}
              </>}
              <RelationshipControls viewer={viewer} person={p} {...props} full refresh={refresh} checking={rechecking} />
            </div>
            {!rechecking && !p.limited && p.counts && (
              <div className="soc-id-counts">
                {(["friends", "followers", "following"] as const).map(k => {
                  const count = p.counts![k];
                  const label = count === 1 && k !== "following" ? k.slice(0, -1) : k;
                  return viewer ? <button key={k} type="button" onClick={() => setList(list === k ? null : k)} aria-expanded={list === k} aria-controls="soc-id-list">
                    <strong>{count}</strong><span>{label}</span>
                  </button> : <div key={k}><strong>{count}</strong><span>{label}</span></div>;
                })}
              </div>
            )}
          </header>
          {!rechecking && (p.limited ? (
            <div className="soc-id-private"><LockKeyhole size={19} /><div><strong>Private profile</strong><p>This cuber hasn’t shared their details with you.</p></div></div>
          ) : (
            <>
              {p.counts && viewer && list && <section className="soc-pane soc-id-list" id="soc-id-list" aria-label={list}>
                <header className="soc-panel-head"><h2>{list[0].toUpperCase() + list.slice(1)}</h2><button type="button" aria-label="Close list" onClick={() => { document.querySelector<HTMLButtonElement>('.soc-id-counts [aria-expanded="true"]')?.focus(); setList(null); }}><X size={16} /></button></header>
                <People key={list} kind={list} viewer={viewer} owner={p.handle} revision={rev} onChanged={refresh} {...props} />
              </section>}
              {p.stats && <Stats stats={p.stats} />}
              {p.calendar && <Calendar days={p.calendar} />}
            </>
          ))}
        </>
      )}
    </section>
  );
}
