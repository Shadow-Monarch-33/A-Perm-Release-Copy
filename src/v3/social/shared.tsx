import { useEffect, useState, useRef, type ReactNode } from "react";
import { UserRound, RefreshCw } from "lucide-react";
import { getSupabaseClient } from "../../accounts/supabaseClient";
import { ProfileDialog } from "../me/PublicCuberCard";
import { blobToDataUrl } from "../me/avatarCrop";
import { ACTIVITY_LABEL } from "../me/publicCuberCards";
import { useNavigate } from "react-router";
import {
  socialBattleAvailable,
  socialBattleUnavailableReason,
  challengeSocialFriend,
} from "../../multiplayer/socialBattle";
import { socialApi, type Person, type Action } from "./socialApi";
export type SocialProps = {
  onSignIn: () => void;
  onChallenge?: (id: string) => void;
  onJoinBattle?: (roomCode: string) => void;
};
export const socialUrl = (handle: string) =>
  "#/u/" + encodeURIComponent(handle);
export const errorText = (err: unknown) =>
  err instanceof Error ? err.message : "Couldn’t connect. Try again.";
export function useLoad<T>(key: string, load: () => Promise<T>) {
  const fn = useRef(load);
  useEffect(() => {
    fn.current = load;
  });
  const [attempt, retry] = useState(0);
  const [value, set] = useState<{ key: string; data?: T; error?: string }>();
  useEffect(() => {
    let alive = true;
    void fn.current().then(
      (data) => {
        if (alive) set({ key, data });
      },
      (err) => {
        if (alive) set({ key, error: errorText(err) });
      },
    );
    return () => {
      alive = false;
    };
  }, [key, attempt]);
  return {
    data: value?.key === key ? value.data : undefined,
    error: value?.key === key ? value.error : undefined,
    retry: () => retry((v) => v + 1),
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
export function useInboxSignal(viewer: string | null, refresh: () => void) {
  const latest = useRef(refresh);
  useEffect(() => {
    latest.current = refresh;
  });
  useEffect(() => {
    if (!viewer) return;
    let active = true;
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
            () => latest.current(),
          )
          .subscribe();
        stop = () => {
          void c.removeChannel(channel);
        };
      })
      .catch(() => {});
    const onFocus = () => {
      if (document.visibilityState === "visible") latest.current();
    };
    window.addEventListener("focus", onFocus);
    document.addEventListener("visibilitychange", onFocus);
    return () => {
      active = false;
      stop?.();
      window.removeEventListener("focus", onFocus);
      document.removeEventListener("visibilitychange", onFocus);
    };
  }, [viewer]);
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
    let current = true;
    if (person.avatarPath) {
      const path = person.avatarPath;
      void getSupabaseClient()
        .then((c) => c.storage.from("avatars").download(path))
        .then(async ({ data }) => {
          if (!current || !data) return;
          const url = await blobToDataUrl(data);
          if (current) setMedia({ key, url });
        })
        .catch(() => {});
    }
    return () => {
      current = false;
    };
  }, [person.avatarPath, key]);
  return media?.key === key ? (
    <img src={media.url} alt="" className="soc-avatar-img" />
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
            className="soc-dot"
            data-status={person.activity}
            title={ACTIVITY_LABEL[person.activity]}
          />
        )}
      </span>
      <span>
        <strong>{person.displayName || person.handle}</strong>
        <small>@{person.handle}</small>
      </span>
    </Tag>
  );
}
type Control = { action: Action; label: string; confirm?: string };
export function RelationshipControls({
  person,
  viewer,
  onSignIn,
  onChallenge,
  refresh,
  kind,
  full = false,
}: {
  person: Person;
  viewer: string | null;
  refresh: () => void;
  kind?: string;
  full?: boolean;
} & Pick<SocialProps, "onSignIn" | "onChallenge">) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [confirm, setConfirm] = useState<Control | null>(null);
  const [more, setMore] = useState(false);
  const navigate = useNavigate();
  async function challenge() {
    setBusy(true);
    setError("");
    try {
      if (onChallenge) await onChallenge(person.id);
      else {
        const code = await challengeSocialFriend(person.id);
        navigate("/race/battle/" + encodeURIComponent(code));
      }
    } catch (e) {
      setError(errorText(e));
    } finally {
      setBusy(false);
    }
  }
  const r = person.relationship;
  if (r.isSelf) return null;
  const buttons: Control[] = [],
    secondary: Control[] = [];
  if (kind === "blocked") {
    buttons.push({
      action: "unblock",
      label: "Unblock",
      confirm:
        "They’ll be able to interact with you again, subject to your privacy settings.",
    });
  } else {
    if (kind === "incoming_follows")
      buttons.push(
        { action: "accept_follow", label: "Approve follow" },
        { action: "decline_follow", label: "Decline follow" },
      );
    else if (kind === "outgoing_follows")
      buttons.push({ action: "unfollow", label: "Cancel follow request" });
    else if (kind === "incoming_friends" || r.friend === "received")
      buttons.push(
        { action: "accept_friend", label: "Accept friend" },
        { action: "decline_friend", label: "Decline request" },
      );
    else if (kind === "outgoing_friends")
      buttons.push({ action: "cancel_friend", label: "Cancel request" });
    else {
      if (r.following === "accepted")
        secondary.push({ action: "unfollow", label: "Unfollow" });
      else if (r.following === "pending")
        buttons.push({ action: "unfollow", label: "Cancel follow request" });
      else
        buttons.push({
          action: "follow",
          label: r.followsYou === "accepted" ? "Follow back" : "Follow",
        });
      if (r.friend === "sent")
        buttons.push({
          action: "cancel_friend",
          label: "Cancel friend request",
        });
      else if (r.friend === "friends")
        secondary.push({
          action: "remove_friend",
          label: "Remove friend",
          confirm:
            "This removes the friendship for both of you. Following stays separate.",
        });
      else buttons.push({ action: "request_friend", label: "Add friend" });
    }
    if (kind === "followers" || (full && r.followsYou === "accepted"))
      secondary.push({
        action: "remove_follower",
        label: "Remove follower",
        confirm: "They’ll no longer have follower access to your profile.",
      });
    if (viewer)
      secondary.push({
        action: "block",
        label: "Block",
        confirm:
          "Their requests, invitations, and existing connections with you will be removed.",
      });
  }
  async function apply(c: Control) {
    if (!viewer) {
      onSignIn();
      return;
    }
    setBusy(true);
    setError("");
    try {
      await socialApi.act(person.id, c.action);
      setMore(false);
      setConfirm(null);
      refresh();
    } catch (e) {
      setError(errorText(e));
    } finally {
      setBusy(false);
    }
  }
  const btn = (c: Control) => (
    <button
      type="button"
      key={c.action}
      disabled={busy}
      onClick={() => (c.confirm ? setConfirm(c) : void apply(c))}
    >
      {c.label}
    </button>
  );
  return (
    <div className="soc-actions">
      {r.following === "accepted" && kind !== "blocked" && (
        <span className="soc-tag">Following</span>
      )}
      {r.friend === "friends" && kind !== "blocked" && (
        <span className="soc-tag">Friends</span>
      )}
      {buttons.map(btn)}
      {r.friend === "friends" && kind !== "blocked" && (
        <>
          <button
            disabled={busy || !socialBattleAvailable}
            onClick={() => void challenge()}
          >
            Challenge
          </button>
          {!socialBattleAvailable && (
            <small className="soc-battle-note">
              {socialBattleUnavailableReason} <a href="#/race">Open Race</a>
            </small>
          )}
        </>
      )}
      {secondary.length > 0 && (
        <button
          type="button"
          aria-expanded={more}
          onClick={() => setMore(!more)}
          className="soc-action-more"
          aria-label={
            "More actions for " + (person.displayName || person.handle)
          }
        >
          •••
        </button>
      )}
      {more && <div className="soc-more">{secondary.map(btn)}</div>}
      {error && <small role="alert">{error}</small>}
      {confirm && (
        <ProfileDialog
          title={confirm.label + "?"}
          onClose={() => setConfirm(null)}
        >
          <p>{confirm.confirm}</p>
          <div className="soc-actions">
            <button onClick={() => setConfirm(null)}>Cancel</button>
            <button disabled={busy} onClick={() => void apply(confirm)}>
              {confirm.label}
            </button>
          </div>
        </ProfileDialog>
      )}
    </div>
  );
}
