import { useEffect, useState, useRef, useSyncExternalStore, useId, type ReactNode } from "react";
import { UserRound, RefreshCw, Check, Clock3, Plus, MoreHorizontal, Swords, X } from "lucide-react";
import { getSupabaseClient, getSupabaseConfig } from "../../accounts/supabaseClient";
import { ProfileDialog } from "../me/PublicCuberCard";
import { blobToDataUrl } from "../me/avatarCrop";
import { ACTIVITY_LABEL } from "../me/publicCuberCards";
import { useNavigate } from "react-router";
import {
  socialBattleAvailable,
  challengeSocialFriend,
} from "../../multiplayer/socialBattle";
import { socialApi, type Person, type Action } from "./socialApi";
import { mutateRelationship, workingRelation, subscribeRelations, notifyOtherTabs, socialChannel, isOtherTabPulse } from "./relationshipState";
import "./relationship.css";
export type SocialProps = {
  onSignIn: () => void;
  onChallenge?: (id: string) => void;
  onJoinBattle?: (roomCode: string) => void;
};
export const socialUrl = (handle: string) =>
  "#/u/" + encodeURIComponent(handle);
export const errorText = (err: unknown) =>
  err instanceof Error ? err.message : "Couldn’t connect. Try again.";
export function useLoad<T>(key: string, load: () => Promise<T>, softRevision = 0) {
  const fn = useRef(load);
  useEffect(() => {
    fn.current = load;
  });
  const [attempt, retry] = useState(0);
  const [value, set] = useState<{ key: string; data?: T; error?: string }>();
  const mutation = useRef(0);
  useEffect(() => {
    let alive = true;
    const started = mutation.current;
    void fn.current().then(
      (data) => {
        if (alive && mutation.current === started) set({ key, data });
      },
      (err) => {
        if (alive && mutation.current === started) set({ key, error: errorText(err) });
      },
    );
    return () => {
      alive = false;
    };
  }, [key, attempt, softRevision]);
  return {
    data: value?.key === key ? value.data : undefined,
    previousData: value?.data,
    error: value?.key === key ? value.error : undefined,
    retry: () => retry((v) => v + 1),
    // An action's confirmed response takes precedence over an older read
    // until the caller requests a fresh snapshot.
    updateData: (update: (data: T) => T) => {
      ++mutation.current;
      set(current => current?.key === key && current.data !== undefined
        ? { key, data: update(current.data) } : current);
    },
  };
}
export function LoadState({
  error,
  retry,
  children,
}: {
  error?: string;
  retry: () => void;
  children?: ReactNode;
}) {
  if (error)
    return (
      <div className="soc-state" role="alert">
        <strong>Couldn’t load this view</strong>
        <span>{error}</span>
        <button onClick={retry}>
          <RefreshCw size={14} /> Retry
        </button>
      </div>
    );
  return (
    <div className="soc-state" role="status">
      {children || "Loading…"}
    </div>
  );
}
export function useInboxSignal(
  viewer: string | null, refresh: () => void, pollWhenVisible = false,
) {
  const latest = useRef(refresh);
  useEffect(() => {
    latest.current = refresh;
  });
  useEffect(() => {
    if (!viewer) return;
    let active = true;
    let tick: ReturnType<typeof setTimeout> | undefined;
    const invalidate = () => {
      clearTimeout(tick);
      tick = setTimeout(() => { if (active) latest.current(); }, 75);
    };
    let peer: BroadcastChannel | undefined;
    try {
      if (typeof BroadcastChannel !== "undefined") {
        peer = new BroadcastChannel(socialChannel(viewer));
        peer.onmessage = e => { if (isOtherTabPulse(e.data)) invalidate(); };
      }
    } catch { /* focus and database signals still work */ }
    let stop: (() => void) | undefined;
    void getSupabaseClient()
      .then((c) => {
        if (!active) return;
        const channel = c
          .channel(
            "social-inbox-" +
              viewer +
              "-" +
              Math.random().toString(36).slice(2),
          )
          .on(
            "postgres_changes",
            {
              event: "*",
              schema: "public",
              table: "social_inbox_signals",
              filter: "recipient_id=eq." + viewer,
            },
            invalidate,
          )
          .subscribe((status) => {
            // Catch writes between the initial read and this join, and writes
            // missed while the socket was reconnecting.
            if (status === "SUBSCRIBED" && active) invalidate();
          });
        stop = () => {
          void c.removeChannel(channel);
        };
      })
      .catch(() => {});
    const onResume = () => {
      if (document.visibilityState === "visible" && navigator.onLine) invalidate();
    };
    // The open inbox and badge must still catch up if a proxy blocks WebSocket
    // traffic, or the server silently misses a notification signal.
    const poll = pollWhenVisible ? window.setInterval(onResume, 5_000) : undefined;
    window.addEventListener("focus", onResume);
    window.addEventListener("online", onResume);
    window.addEventListener("pageshow", onResume);
    document.addEventListener("visibilitychange", onResume);
    return () => {
      active = false;
      clearTimeout(tick);
      peer?.close();
      stop?.();
      window.clearInterval(poll);
      window.removeEventListener("focus", onResume);
      window.removeEventListener("online", onResume);
      window.removeEventListener("pageshow", onResume);
      document.removeEventListener("visibilitychange", onResume);
    };
  }, [viewer, pollWhenVisible]);
}
export function Avatar({
  person,
  viewer,
}: {
  person: Pick<Person, "handle" | "displayName" | "avatarPath">;
  viewer: string | null;
}) {
  const [media, setMedia] = useState<{ key: string; url: string }>();
  const key = (viewer ?? "guest") + "|" + (person.avatarPath ?? "");
  useEffect(() => {
    const controller = new AbortController();
    const { signal } = controller;
    const path = person.avatarPath;
    const config = getSupabaseConfig();
    if (path && config && /^[0-9a-f-]{36}\/avatar-\d+\.(png|webp)$/.test(path)) {
      void (async () => {
        const client = await getSupabaseClient();
        const { data, error } = await client.auth.getSession();
        // Never fetch for a previous viewer after an account switch.
        if (error || signal.aborted || (data.session?.user.id ?? null) !== viewer) return;
        const token = data.session?.access_token ?? (config.key.split(".").length === 3 ? config.key : undefined);
        // The private Social policy permits only object.get_authenticated.
        // storage.download() uses /object, not the explicitly authenticated path.
        const url = new URL(`/storage/v1/object/authenticated/avatars/${path}`, config.url);
        const response = await fetch(url, {
          headers: { apikey: config.key, ...(token ? { Authorization: `Bearer ${token}` } : {}) },
          cache: "no-store",
          signal,
        });
        if (!response.ok || signal.aborted) return;
        const src = await blobToDataUrl(await response.blob());
        if (!signal.aborted) setMedia({ key, url: src });
      })().catch(() => {});
    }
    return () => controller.abort();
  }, [person.avatarPath, key, viewer]);
  return media?.key === key ? (
    <img src={media.url} alt="" className="soc-avatar-img" onError={() => setMedia(undefined)} />
  ) : (
    <span className="soc-initials" aria-hidden="true">
      {(person.displayName || person.handle)
        ?.slice(0, 2)
        .toLocaleUpperCase() || <UserRound size={18} />}
    </span>
  );
}
export function PersonName({
  person,
  viewer,
  linked = true,
}: {
  person: Person;
  viewer: string | null;
  linked?: boolean;
}) {
  const Tag = linked ? "a" : "span";
  return (
    <Tag
      href={linked ? socialUrl(person.handle) : undefined}
      className="soc-person-link"
    >
      <span className="soc-mini-avatar">
        <Avatar person={person} viewer={viewer} />
        {person.activity && (
          <i
            className="soc-dot v3-profile-activity-dot"
            data-activity={person.activity}
            aria-label={ACTIVITY_LABEL[person.activity]}
            role="img"
            title={ACTIVITY_LABEL[person.activity]}
          />
        )}
      </span>
      <span>
        <strong>{person.displayName || person.handle}</strong>
        <small>@{person.username ?? person.handle}</small>
      </span>
    </Tag>
  );
}
type Control = { action: Action; label: string; hint?: string; confirm?: string; tone?: "accent" | "state" | "quiet" };
export function RelationshipControls({
  person, viewer, onSignIn, onChallenge, refresh, kind, full = false, checking = false,
}: {
  person: Person; viewer: string | null; refresh: (action?: Action) => void;
  kind?: string; full?: boolean; checking?: boolean;
} & Pick<SocialProps, "onSignIn" | "onChallenge">) {
  const [challenging, setChallenging] = useState(false);
  const [error, setError] = useState("");
  const [confirm, setConfirm] = useState<Control | null>(null);
  const [more, setMore] = useState(false);
  const menu = useRef<HTMLDivElement>(null);
  const trigger = useRef<HTMLButtonElement>(null);
  const menuId = useId();
  const navigate = useNavigate();
  const working = useSyncExternalStore(subscribeRelations, () => workingRelation(viewer, person), () => undefined);
  const busy = checking || !!working || challenging;
  const r = working?.next || person.relationship;
  const verified = person.relationship;
  const isMutual = r.following === "accepted" && r.followsYou === "accepted";
  const verifiedMutual = verified.following === "accepted" && verified.followsYou === "accepted";
  const isLegacyFriend = r.legacyFriend ?? (r.friend === "friends" && !isMutual);
  const canChallenge = verifiedMutual;
  const challengeReady = Boolean(onChallenge || socialBattleAvailable);
  useEffect(() => {
    if (!more) return;
    const outside = (e: PointerEvent) => { if (!menu.current?.contains(e.target as Node)) setMore(false); };
    const escape = (e: KeyboardEvent) => {
      if (e.key === "Escape") { e.stopPropagation(); setMore(false); trigger.current?.focus(); }
    };
    document.addEventListener("pointerdown", outside);
    document.addEventListener("keydown", escape);
    return () => {
      document.removeEventListener("pointerdown", outside);
      document.removeEventListener("keydown", escape);
    };
  }, [more]);
  async function challenge() {
    if (!viewer) { onSignIn(); return; }
    if (busy || !canChallenge) return;
    setChallenging(true); setError("");
    try {
      if (onChallenge) await onChallenge(person.id);
      else navigate("/race/battle/" + encodeURIComponent(await challengeSocialFriend(person.id)));
    } catch (e) { setError(errorText(e)); }
    finally { setChallenging(false); }
  }
  async function apply(c: Control) {
    if (!viewer) { onSignIn(); return; }
    if (busy) return;
    setError(""); setMore(false); setConfirm(null);
    try {
      await mutateRelationship(viewer, person, c.action, () => socialApi.act(person.id, c.action));
      notifyOtherTabs(viewer);
      refresh(c.action);
    } catch (e) { setError(errorText(e)); }
  }
  if (verified.isSelf) return null;
  const buttons: Control[] = [], extra: Control[] = [];
  const follow = () => {
    if (r.following === "accepted") buttons.push({ action:"unfollow", label:"Following", hint:"Unfollow", tone:"state" });
    else if (r.following === "pending") buttons.push({ action:"unfollow", label:"Requested", hint:"Cancel follow request", tone:"state" });
    else buttons.push({ action:"follow", label:r.followsYou !== "none" ? "Follow back" : "Follow", tone:"accent" });
  };
  const legacyFriendRequest = () => buttons.push(
    { action:"accept_friend", label:"Accept earlier request", tone:"accent" },
    { action:"decline_friend", label:"Decline request", tone:"quiet" },
  );
  const followRequest = () => {
    if (r.following === "none") buttons.push({ action:"follow", label:"Follow back", tone:"accent" });
    buttons.push({ action:"accept_follow", label:"Approve follow" }, { action:"decline_follow", label:"Decline follow", tone:"quiet" });
  };
  const notice = kind?.startsWith("notice_");
  const blocked = kind === "blocked";
  if (blocked) buttons.push({ action:"unblock", label:"Unblock", confirm:"They’ll be able to interact with you again, subject to your privacy settings." });
  else if (kind === "incoming_follows") { if (r.followsYou === "pending") followRequest(); }
  else if (kind === "notice_friend" || kind === "incoming_friends") { if (r.friend === "received" || working) legacyFriendRequest(); }
  else if (kind === "notice_follower") follow();
  else if (kind === "outgoing_friends") buttons.push({ action:"cancel_friend", label:"Cancel request" });
  else if (kind === "outgoing_follows") buttons.push({ action:"unfollow", label:"Cancel follow request" });
  else follow();
  if (!blocked && !notice && viewer) {
    if (r.following === "accepted") extra.push({action:"unfollow", label:"Unfollow"});
    if (isLegacyFriend) extra.push({action:"remove_friend", label:"Remove earlier friendship", confirm:"This removes the earlier friendship, but doesn’t change who you follow."});
    if (r.friend === "sent") extra.push({action:"cancel_friend", label:"Cancel friend request"});
    if (r.followsYou === "accepted" && (full || kind === "followers")) extra.push({action:"remove_follower", label:"Remove follower", confirm:"They’ll no longer have follower access to your profile."});
    extra.push({action:"block", label:"Block", confirm:"This removes your connections, requests and invitations. Neither of you will be able to view the other’s profile."});
  }
  const btn = (c: Control, overflow = false) => {
    const Icon = c.action === "follow" ? Plus : c.label === "Requested" || c.action === "cancel_friend" ? Clock3 : ["unfollow","accept_follow","accept_friend"].includes(c.action) ? Check : c.action.startsWith("decline") ? X : undefined;
    return <button key={c.action} type="button" data-social-action={c.action} data-tone={c.tone}
      disabled={busy} title={c.hint} aria-label={c.label === "Requested" ? c.hint : undefined}
      onClick={() => { if (!viewer) onSignIn(); else if (c.confirm) { setMore(false); setConfirm(c); } else void apply(c); }}>
      {Icon && !overflow && <Icon aria-hidden="true" size={14}/>} {c.label}
    </button>;
  };
  return <div className="soc-actions soc-relations" data-relationship-for={person.id} aria-busy={busy}>
    {!checking && <>
    {buttons.map(c => btn(c))}
    {(isMutual || isLegacyFriend) && !blocked && !notice && <span className="soc-friend-mark"><Check size={13} aria-hidden="true"/> {isMutual ? "Mutual" : "Friends"}</span>}
    {canChallenge && !blocked && !notice && (
      <button type="button" className="soc-challenge" disabled={busy} onClick={() => {
        if (challengeReady) void challenge();
        else navigate("/race/battle");
      }}>
        <Swords size={15} aria-hidden="true" />
        {challenging ? "Opening Battle…" : challengeReady ? "Challenge" : "Race by code"}
      </button>
    )}
    {extra.length > 0 && <div className="soc-more-wrap" ref={menu}>
      <button type="button" ref={trigger} aria-expanded={more} aria-controls={menuId} onClick={() => setMore(!more)}
        className="soc-action-more" aria-label={"More actions for " + (person.displayName || person.handle)}>
        <MoreHorizontal size={17} aria-hidden="true"/>
      </button>
      {more && <div className="soc-action-menu" id={menuId} aria-label="More actions">{extra.map(c => btn(c, true))}</div>}
    </div>}
    {error && <small className="soc-action-error" role="alert">{error}</small>}
    </>}
    {confirm && <ProfileDialog title={confirm.label + "?"} onClose={() => {setConfirm(null); trigger.current?.focus();}}>
      <p>{confirm.confirm}</p><div className="soc-actions"><button onClick={() => {setConfirm(null); trigger.current?.focus();}}>Cancel</button><button disabled={busy} onClick={() => void apply(confirm)}>{confirm.label}</button></div>
    </ProfileDialog>}
  </div>;
}
