import { useState } from "react";
import { Bell, CheckCheck } from "lucide-react";
import { useNavigate } from "react-router";
import { socialApi, type Notice } from "./socialApi";
import {
  LoadState,
  errorText,
  socialUrl,
  useLoad,
  type SocialProps,
} from "./shared";
import { Pages } from "./People";
import {
  acceptSocialBattleInvite,
  socialBattleAvailable,
  socialBattleUnavailableReason,
} from "../../multiplayer/socialBattle";
const names: Record<string, string> = {
  new_follower: "followed you",
  follow_request: "requested to follow you",
  follow_accepted: "accepted your follow request",
  friend_request: "sent you a friend request",
  friend_accepted: "accepted your friend request",
  battle_invite: "invited you to Battle",
};
export function Inbox({
  viewer,
  revision,
  onChanged,
  onRequests,
  onJoinBattle,
}: {
  viewer: string;
  revision: number;
  onChanged: () => void;
  onRequests: () => void;
} & Pick<SocialProps, "onJoinBattle">) {
  const [page, setPage] = useState(0);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const nav = useNavigate();
  const result = useLoad(JSON.stringify([viewer, page, revision]), () =>
    socialApi.inbox(page * 20),
  );
  async function act(n?: Notice, join = false) {
    setBusy(true);
    setError("");
    try {
      if (n && join) {
        const code = await acceptSocialBattleInvite(n.id);
        if (onJoinBattle) onJoinBattle(code);
        else nav("/race/battle/" + encodeURIComponent(code));
      } else await socialApi.read(n?.id ?? null);
      onChanged();
    } catch (e) {
      setError(errorText(e));
    } finally {
      setBusy(false);
    }
  }
  if (!result.data || result.error)
    return <LoadState error={result.error} retry={result.retry} />;
  return (
    <>
      {result.data.length > 0 && (
        <div className="soc-toolbar">
          <button onClick={() => void act()} disabled={busy}>
            <CheckCheck size={15} /> Mark all read
          </button>
        </div>
      )}
      {!result.data.length ? (
        <div className="soc-state">
          <Bell size={23} />
          <strong>No notifications.</strong>
        </div>
      ) : (
        <ul className="soc-list soc-notices">
          {result.data.map((n) => (
            <li key={n.id} data-unread={!n.readAt}>
              <div>
                <a href={socialUrl(n.actor.handle)}>
                  {n.actor.displayName || n.actor.handle}
                </a>
                {" " + (names[n.kind] || "sent you an update")}
                <small>
                  {new Date(n.createdAt).toLocaleString(undefined, {
                    dateStyle: "medium",
                    timeStyle: "short",
                  })}
                </small>
              </div>
              <div className="soc-actions">
                {n.kind === "battle_invite" &&
                  (n.expiresAt && Date.parse(n.expiresAt) <= Date.now() ? (
                    <span>Expired</span>
                  ) : (
                    <>
                      <button
                        disabled={busy || !socialBattleAvailable}
                        onClick={() => void act(n, true)}
                      >
                        Join Battle
                      </button>
                      {!socialBattleAvailable && (
                        <small>{socialBattleUnavailableReason}</small>
                      )}
                    </>
                  ))}
                {["follow_request", "friend_request"].includes(n.kind) && (
                  <button onClick={onRequests}>View requests</button>
                )}
                {!n.readAt && (
                  <button
                    aria-label="Mark notification read"
                    disabled={busy}
                    onClick={() => void act(n)}
                  >
                    <CheckCheck size={15} />
                  </button>
                )}
              </div>
            </li>
          ))}
        </ul>
      )}
      {error && <p role="alert">{error}</p>}
      <Pages page={page} onPage={setPage} hasNext={result.data.length === 20} />
    </>
  );
}
