import { useEffect, useRef, useState } from "react";
import { Bell, Check, CheckCheck, Swords } from "lucide-react";
import { useNavigate } from "react-router";
import { socialApi, type FollowNoticeAction, type Notice } from "./socialApi";
import {
  Avatar, LoadState, RelationshipControls, errorText, socialUrl, useLoad,
  type SocialProps,
} from "./shared";
import { Pages } from "./People";
import {
  acceptSocialBattleInvite, socialBattleAvailable, socialBattleUnavailableReason,
} from "../../multiplayer/socialBattle";
import { noticeDay } from "./inboxTime";
import { notifyOtherTabs } from "./relationshipState";
import "./inbox.css";

const names: Record<string, string> = {
  new_follower: "started following you",
  follow_request: "requested to follow you",
  follow_request_approved: "You accepted their follow request.",
  follow_accepted: "accepted your follow request",
  friend_request: "sent you a friend request",
  friend_accepted: "accepted your friend request",
  battle_invite: "invited you to Battle",
};

export function Inbox({
  viewer, revision, onChanged, onSignIn, onJoinBattle, compact = false,
}: {
  viewer: string;
  revision: number;
  compact?: boolean;
  onChanged: () => void;
} & Pick<SocialProps, "onSignIn" | "onJoinBattle">) {
  const [page, setPage] = useState(0);
  const [error, setError] = useState("");
  const [pending, setPending] = useState<Set<string>>(() => new Set());
  const locks = useRef(new Set<string>());
  const navigate = useNavigate();
  const [now, setNow] = useState(() => Date.now());
  const result = useLoad(JSON.stringify([viewer, page]), () =>
    socialApi.inbox(page * 20), revision,
  );
  const items = result.data;

  // Disable an expired invitation even when the browser never gets another
  // websocket signal. The server revalidates expiry on every join regardless.
  useEffect(() => {
    if (!items?.length) return;
    const current = Date.now();
    const midnight = new Date(current);
    midnight.setHours(24, 0, 0, 0);
    const expiries = items.flatMap(n => n.expiresAt ? [Date.parse(n.expiresAt)] : [])
      .filter(t => t > current);
    const next = Math.min(+midnight, ...expiries);
    const timer = window.setTimeout(() => setNow(Date.now()), Math.max(1, next - current + 1));
    return () => window.clearTimeout(timer);
  }, [items, now]);
  useEffect(() => {
    if (items?.length === 0 && page > 0) setPage(page - 1);
  }, [items, page]);

  async function act(key: string, operation: () => Promise<void>) {
    if (locks.current.has(key) || locks.current.has("all") || (key === "all" && locks.current.size)) return;
    locks.current.add(key);
    setPending(new Set(locks.current));
    setError("");
    try {
      await operation();
      onChanged();
    } catch (e) {
      setError(errorText(e));
    } finally {
      locks.current.delete(key);
      setPending(new Set(locks.current));
    }
  }
  async function afterRelationship(n: Notice) {
    // Existing follower events stay in the inbox and can be marked read.
    if (n.kind === "new_follower" && !n.readAt) {
      try { await socialApi.read(n.id); }
      catch (e) { setError("Relationship updated. Couldn’t mark the notification read: " + errorText(e)); }
    }
    onChanged();
  }
  function actOnFollow(n: Notice, action: FollowNoticeAction) {
    void act(n.id, async () => {
      const confirmed = await socialApi.followNotice(n.id, action);
      if (!confirmed) return; // Withdrawn, blocked or already resolved; refresh from the server.
      result.updateData(rows => "dismissed" in confirmed ? rows.filter(row => row.id !== n.id) :
        rows.map(row => row.id === n.id ? {
          ...row, kind: confirmed.kind, readAt: confirmed.readAt,
          actor: { ...row.actor, relationship: confirmed.relationship },
        } : row));
      notifyOtherTabs(viewer);
    });
  }
  if (!items || result.error) return <LoadState error={result.error} retry={result.retry} />;
  const groups = new Map<string, Notice[]>();
  for (const n of items) {
    const group = noticeDay(n.createdAt, now);
    groups.set(group, [...(groups.get(group) || []), n]);
  }
  return (
    <div className="soc-inbox" data-testid="social-inbox">
      {error && <p className="soc-inbox-error" role="alert">{error}</p>}
      {items.length === 0 && (
        <div className="soc-state">
          <Bell size={25} aria-hidden="true" /><strong>{compact ? "Quiet for now." : "No notifications."}</strong>
          <span>{compact ? "Follow requests and Battle invites will land here." : "Requests and Battle invites will appear here."}</span>
        </div>
      )}
      {[...groups.entries()].map(([group, rows], index) => (
        <section key={group} className="soc-inbox-group" aria-label={group}>
          <div className="soc-inbox-group-head">
            <h3>{group}</h3>
            {index === 0 && <div className="soc-inbox-toolbar">
              <button type="button" disabled={pending.size > 0}
                onClick={() => void act("all", () => socialApi.read(null))}>
                <CheckCheck size={14} aria-hidden="true" /> Mark all read
              </button>
            </div>}
          </div>
          <ul className="soc-inbox-list">
            {rows.map(n => {
              const person = n.actor;
              const r = person.relationship;
              const kind = n.kind === "friend_request" && r?.friend === "received" ? "notice_friend"
                : n.kind === "new_follower" && r?.followsYou === "accepted" ? "notice_follower" : null;
              const pendingFollow = n.kind === "follow_request" && r?.followsYou === "pending";
              const approvedFollow = n.kind === "follow_request_approved";
              const busy = pending.has("all") || pending.has(n.id);
              const expired = n.expiresAt && Date.parse(n.expiresAt) <= Math.max(now, Date.now());
              const label = person.displayName || person.handle;
              const stamp = new Date(n.createdAt);
              return (
                <li key={n.id} data-notice-id={n.id} data-notice-kind={n.kind} data-unread={!n.readAt}>
                  <a className="soc-inbox-actor" href={socialUrl(person.handle)}
                    aria-label={label + "’s profile"}>
                    <span className="soc-mini-avatar"><Avatar person={person} viewer={viewer} /></span>
                    <strong>{label}</strong>
                  </a>
                  <div className="soc-inbox-copy">
                    <p>{names[n.kind] || "sent you an update"}</p>
                    <time dateTime={n.createdAt} title={stamp.toLocaleString()}>
                      {stamp.toLocaleString(undefined, group === "Earlier" ?
                        { month: "short", day: "numeric", year: "numeric" } :
                        { hour: "numeric", minute: "2-digit" })}
                    </time>
                  </div>
                  {!n.readAt && (
                    <button type="button" className="soc-inbox-read" title="Mark as read"
                      aria-label="Mark notification read" disabled={busy}
                      onClick={() => void act(n.id, () => socialApi.read(n.id))}>
                      <span aria-hidden="true" /><Check size={14} aria-hidden="true" />
                    </button>
                  )}
                  {(kind || pendingFollow || approvedFollow || n.kind === "battle_invite") && (
                    <div className="soc-inbox-controls">
                      {pendingFollow && <div className="soc-actions">
                        <button type="button" className="soc-primary" disabled={busy}
                          onClick={() => actOnFollow(n, "accept")}>Accept</button>
                        <button type="button" disabled={busy} aria-label="Decline follow request"
                          onClick={() => actOnFollow(n, "decline")}>Decline</button>
                      </div>}
                      {approvedFollow && r?.followsYou === "accepted" && (
                        r.following === "none"
                          ? <button type="button" className="soc-primary" disabled={busy}
                            onClick={() => actOnFollow(n, "follow_back")}>Follow back</button>
                          : <small className="soc-follow-notice-status" role="status"><Check size={14} aria-hidden="true" />
                            {r.following === "pending" ? "Follow request sent" : "Following each other"}
                          </small>
                      )}
                      {kind && <RelationshipControls viewer={viewer} person={person} kind={kind}
                        onSignIn={onSignIn} refresh={() => void afterRelationship(n)} />}
                      {n.kind === "battle_invite" && (expired ? <small>Invitation expired</small> :
                        <div className="soc-actions">
                          <button type="button" className="soc-primary" disabled={busy || !socialBattleAvailable}
                            onClick={() => void act(n.id, async () => {
                              const code = await acceptSocialBattleInvite(n.id);
                              if (onJoinBattle) onJoinBattle(code);
                              else navigate("/race/battle/" + encodeURIComponent(code));
                            })}>
                            <Swords size={15} aria-hidden="true" />Join Battle
                          </button>
                          <button type="button" disabled={busy}
                            onClick={() => void act(n.id, () => socialApi.declineInvite(n.id))}>Decline</button>
                          {!socialBattleAvailable && <small>{socialBattleUnavailableReason}</small>}
                        </div>)}
                    </div>
                  )}
                </li>
              );
            })}
          </ul>
        </section>
      ))}
      <Pages page={page} onPage={setPage} hasNext={items.length === 20} />
    </div>
  );
}
