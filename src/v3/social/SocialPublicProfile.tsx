import { ProfilePuzzlePicker } from "../me/ProfilePuzzlePicker";
import { useEffect, useState } from "react";
import { ArrowLeft, Flame, LockKeyhole, X } from "lucide-react";
import { useOptionalAccount } from "../../accounts/AccountProvider";
import { getPuzzle, isEventId, type EventId } from "../../core/events";
import { formatTime } from "../../core/timer";
import {
  ProfileActivityAvatar,
  ProfileActivityLabel,
} from "../me/PublicCuberCard";
import type { CuberActivity } from "../me/publicCuberCards";
import { PracticeActivityCalendar } from "../me/PracticeActivityCalendar";
import type { ActivityDayCell } from "../me/profileInsights";
import {
  Avatar,
  LoadState,
  RelationshipControls,
  useInboxSignal,
  useLoad,
  type SocialProps,
} from "./shared";
import { socialApi, type Action, type ProfileStatsPeriod, type PublicProfile } from "./socialApi";
import { People } from "./People";
import { FriendAnalytics } from "./FriendAnalytics";
import "../me/profileWorkspace.css";
import "./public-profile.css";
const puzzle = (id: string) => (isEventId(id) ? getPuzzle(id).name : id);
const periodOptions = [["all", "All time"], ["30d", "30 days"], ["7d", "7 days"]] as const;
const msPerDay = 86_400_000;

function Records({ stats, compact, selectedEvent, onPuzzleChange, selectable }: { stats: PublicProfile["stats"]; compact: boolean; selectedEvent: EventId; onPuzzleChange: (event: EventId) => void; selectable: boolean }) {
  const [selection, setPeriod] = useState<ProfileStatsPeriod>("all");
  const period = compact ? "all" : selection;
  const events = stats?.periods?.[period] ?? (period === "all" ? stats?.events : undefined) ?? [];
  const event = events.find((row) => row.eventId === selectedEvent);
  const format = (value: number | null) => value === null ? "—" : formatTime(value);
  return <>
    <div className="v3-profile-controls-bar">
      {!compact && <div className="v3-segmented" role="tablist" aria-label="Profile stats period">
        {periodOptions.map(([id, label]) => (
          <button key={id} type="button" role="tab" aria-selected={id === period}
            className={`v3-seg-btn ${id === period ? "is-active" : ""}`}
            disabled={!stats || (id !== "all" && !stats.periods)}
            onClick={() => setPeriod(id)}>{label}</button>
        ))}
      </div>}
      {selectable && <ProfilePuzzlePicker eventId={selectedEvent} onChange={onPuzzleChange} />}
    </div>
    {!stats ? <article className="v3-surface-card v3-profile-empty-card">
      <h2>Solve stats are private</h2>
      <p className="v3-profile-hint">This cuber hasn’t shared their solve stats with you.</p>
    </article> : <div className="v3-profile-kpi-grid" aria-label="Solve records">
      {[
        [compact ? "PB" : `${puzzle(selectedEvent)} Best Single`, format(event?.pbMs ?? null)],
        [!compact && stats?.periods ? "Best Ao5" : "Ao5", format(event?.ao5Ms ?? null)],
        [!compact && stats?.periods ? "Best Ao12" : "Ao12", format(event?.ao12Ms ?? null)],
        [period === "all" ? "Total Solves" : "Period Solves", event?.count ?? 0],
      ].map(([label, value]) => (
        <div key={label} className="v3-surface-card v3-profile-kpi">
          <span className="v3-profile-kpi-label">{label}</span>
          <strong className="v3-profile-kpi-value v3-mono">{value}</strong>
        </div>
      ))}
    </div>}
  </>;
}

function Calendar({ days }: { days: PublicProfile["calendar"] }) {
  const isPrivate = days === null;
  const values = new Map((days ?? []).map(({day, count}) => [day, count]));
  const now = new Date();
  const currentYear = now.getUTCFullYear();
  const [year, setYear] = useState(currentYear);
  const today = Date.UTC(currentYear, now.getUTCMonth(), now.getUTCDate());
  const years = [...new Set([currentYear, ...(days ?? []).map(({day}) => Number(day.slice(0, 4))).filter(Number.isFinite)])].sort((a, b) => b - a);
  const first = year === currentYear ? today - 364 * msPerDay : Date.UTC(year, 0, 1);
  const last = year === currentYear ? today : Date.UTC(year, 11, 31);
  const cells: ActivityDayCell[] = Array.from({length: ((last - first) / msPerDay) + 1}, (_, i) => {
    const dateKey = new Date(first + i * msPerDay).toISOString().slice(0, 10);
    const count = values.get(dateKey) ?? 0;
    const level = count === 0 ? 0 : count <= 3 ? 1 : count <= 10 ? 2 : count <= 25 ? 3 : 4;
    return {dateKey, count, level};
  });
  const count = cells.reduce((sum, cell) => sum + cell.count, 0);
  const active = cells.filter((cell) => cell.count > 0).length;
  let streak = 0;
  for (let i = cells.length - (cells.at(-1)?.count ? 1 : 2); i >= 0 && cells[i].count > 0; i--) streak++;
  const range = year === currentYear ? "the last 365 days" : String(year);
  return (
    <article className="v3-surface-card v3-profile-card v3-practice-calendar-card">
      <div className="v3-profile-card-head">
        <div>
          <h3>Practice activity</h3>
          <p className="v3-practice-calendar-subtitle">
            {isPrivate ? "This cuber hasn’t shared their activity calendar." :
              `${count} ${count === 1 ? "solve" : "solves"} in ${year === currentYear ? "the last year" : year}`}
          </p>
        </div>
        <span className="v3-profile-streak">
          {isPrivate ? <><LockKeyhole size={14} aria-hidden="true" /> Private</> :
            <><Flame size={14} aria-hidden="true" /> {year === currentYear && `${streak}d streak · `}{active} active {active === 1 ? "day" : "days"}</>}
        </span>
      </div>
      <div className={`v3-practice-calendar-with-years ${isPrivate ? "soc-cuber-calendar-masked" : ""}`}
        aria-hidden={isPrivate || undefined} inert={isPrivate || undefined}>
        <div className="v3-practice-calendar-year-list" role="group" aria-label="Practice activity year">
          {years.map((y) => <button key={y} type="button" className="v3-practice-calendar-year"
            aria-pressed={y === year} onClick={() => setYear(y)}>{y}</button>)}
        </div>
        <PracticeActivityCalendar key={year} days={cells} rangeLabel={range} />
      </div>
    </article>
  );
}
type PublicProfileProps = { handle: string; viewerActivity: CuberActivity } & SocialProps;

export function SocialPublicProfile({
  handle,
  defaultEvent = "333",
  ...props
}: PublicProfileProps & { defaultEvent?: EventId }) {
  const scope = useOptionalAccount()?.scope;
  const viewer = scope?.kind === "account" ? scope.accountId : null;
  return (
    <PublicContent
      key={(viewer || "guest") + handle}
      handle={handle}
      defaultEvent={defaultEvent}
      viewer={viewer}
      {...props}
    />
  );
}
function PublicContent({
  handle,
  viewer,
  viewerActivity,
  defaultEvent,
  ...props
}: PublicProfileProps & { viewer: string | null; defaultEvent: EventId }) {
  const [selectedEvent, setSelectedEvent] = useState(defaultEvent);
  const [rev, bump] = useState(0);
  const [softRev, reconcile] = useState(0);
  const refresh = (action?: Action) => {
    // Focus, realtime, and presence refreshes update in place. On a local
    // removal, immediately clear permissioned panels before revalidation.
    if (action && ["unfollow", "remove_friend", "remove_follower", "block"].includes(action)) {
      bump((v) => v + 1);
    } else {
      reconcile((v) => v + 1);
    }
  };
  const [list, setList] = useState<
    "followers" | "following" | null
  >(null);
  const result = useLoad(JSON.stringify([handle, viewer, rev]), () => socialApi.profile(handle), softRev);
  useInboxSignal(viewer, refresh);
  // Re-evaluate audience and note/presence expiry even without a realtime inbox event.
  useEffect(() => {
    const tick = () => {
      if (document.visibilityState === "visible") reconcile((v) => v + 1);
    };
    const id = window.setInterval(tick, 25_000);
    return () => {
      clearInterval(id);
    };
  }, []);
  // Preserve the current confirmation across a background refresh, but
  // unmount every private field and disable mutations until reauthorized.
  // PublicContent is keyed by viewer and handle, so this never spans accounts.
  const rechecking = !result.error && result.data === undefined && Boolean(result.previousData);
  const p = rechecking ? result.previousData : result.data;
  const layout = p?.profileAccess ?? (p && !p.limited ? "full" : "limited");
  const fullProfile = layout === "full";
  const self = Boolean(viewer && p?.id === viewer && p.relationship.isSelf);
  // Only the owner can substitute local activity for the server projection.
  // Every other viewer must continue to see only what the server shares.
  const profileActivity = fullProfile ? self ? viewerActivity : p?.activity : undefined;
  const mutual = Boolean(viewer && p && !p.relationship.isSelf &&
    p.relationship.following === "accepted" && p.relationship.followsYou === "accepted");
  const backToSocial = (
    <a href="#/profile/social?tab=following" className="v3-pill-btn" title="Back to Social">
      <ArrowLeft size={14} aria-hidden="true" /><span>Social</span>
    </a>
  );
  return (
    <section className="v3-stage-container v3-profile-page soc-cuber-profile" data-profile-layout={layout} aria-label="Cuber profile" data-testid="social-public-profile">
      <header className="v3-me-head">
        <div><h1 data-v3-screen-heading>Profile</h1></div>
        <div className="v3-me-head-controls">{backToSocial}</div>
      </header>
      {result.error || p === undefined ? (
        <LoadState error={result.error} retry={result.retry} />
      ) : p === null ? (
        <div className="v3-surface-card v3-profile-empty-card">
          <LockKeyhole size={24} />
          <h2>Profile unavailable</h2>
          <p>This link doesn’t lead to a profile you can view.</p>
          {viewer && <a href="#/profile/social?tab=discover">Find cubers</a>}
        </div>
      ) : (
        <>
          <article className="v3-surface-card v3-profile-hero-card v3-owner-identity-card">
            <div className="v3-profile-hero-top">
              {rechecking ? <p role="status">Checking profile access…</p> : <>
                <div className="v3-profile-avatar-block">
                  <ProfileActivityAvatar activity={profileActivity ?? "offline"} showActivityDot={Boolean(profileActivity)} note={fullProfile ? p.statusNote : undefined} noteColor={fullProfile ? p.statusColor : undefined}>
                    <Avatar person={fullProfile ? p : { ...p, avatarPath: null }} viewer={viewer} />
                  </ProfileActivityAvatar>
                  {profileActivity && <ProfileActivityLabel activity={profileActivity} own={self} />}
                </div>
                <div className="v3-profile-hero-summary">
                  <div className="v3-profile-identity-text">
                    <div className="v3-profile-name-row">
                      <h2>{p.displayName || p.handle}</h2>
                      {p.visibility === "private" && (!mutual || !fullProfile) && <span className="v3-profile-private-badge">Private</span>}
                    </div>
                    <p className="v3-profile-owner-handle">@{p.username ?? p.handle}</p>
                  </div>
                  {fullProfile && p.bio && <p className="v3-profile-bio-preview">{p.bio}</p>}
                  {fullProfile && (p.favoriteEvent || p.mainMethod || p.weeklyTarget != null) && (
                    <div className="v3-profile-hero-badges">
                      {p.favoriteEvent && <span className="v3-profile-chip">Main: <strong>{puzzle(p.favoriteEvent)}</strong></span>}
                      {p.mainMethod && <span className="v3-profile-chip">Method: <strong>{p.mainMethod}</strong></span>}
                      {p.weeklyTarget != null && <span className="v3-profile-chip">Weekly goal: <strong>{p.weeklyTarget} solves</strong></span>}
                    </div>
                  )}
                </div>
              </>}
              <div className="v3-owner-actions soc-shell soc-cuber-actions">
                <RelationshipControls viewer={viewer} person={p} {...props} full refresh={refresh} checking={rechecking} />
              </div>
            </div>
            {!rechecking && fullProfile && p.counts && (
              <div className="soc-id-counts">
                {(["followers", "following"] as const).map(k => {
                  const count = p.counts![k];
                  const label = count === 1 && k !== "following" ? k.slice(0, -1) : k;
                  return viewer ? <button key={k} type="button" onClick={() => setList(list === k ? null : k)} aria-expanded={list === k} aria-controls="soc-id-list">
                    <strong>{count}</strong><span>{label}</span>
                  </button> : <div key={k}><strong>{count}</strong><span>{label}</span></div>;
                })}
              </div>
            )}
          </article>
          {!rechecking && <>
            <Records key={`${fullProfile}:${Boolean(layout !== "limited" && p.stats)}`} compact={!fullProfile} selectable={Boolean(layout !== "limited" && p.stats) || mutual} selectedEvent={selectedEvent} onPuzzleChange={setSelectedEvent} stats={layout === "limited" ? null : p.stats} />
            {fullProfile && p.calendar && <Calendar days={p.calendar} />}
            {mutual && <FriendAnalytics handle={p.handle} revision={softRev} eventId={selectedEvent} onPuzzleChange={setSelectedEvent} stats={p.stats} />}
            {fullProfile && p.counts && viewer && list && <section className="soc-shell v3-surface-card v3-profile-card soc-id-list" id="soc-id-list" aria-label={list}>
              <header className="soc-panel-head"><h2>{list[0].toUpperCase() + list.slice(1)}</h2><button type="button" aria-label="Close list" onClick={() => { document.querySelector<HTMLButtonElement>('.soc-id-counts [aria-expanded="true"]')?.focus(); setList(null); }}><X size={16} /></button></header>
              <People key={list} kind={list} viewer={viewer} owner={p.handle} revision={rev} softRevision={softRev} onChanged={refresh} {...props} />
            </section>}
          </>}
        </>
      )}
    </section>
  );
}
