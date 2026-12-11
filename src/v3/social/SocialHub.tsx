import { useEffect, useState } from "react";
import { useNavigate, useLocation } from "react-router";
import {
  ArrowLeft,
  ArrowUpRight,
  Bell,
  Box,
  CheckCheck,
  Compass,
  LockKeyhole,
  MailPlus,
  ShieldBan,
  UserRound,
  UserRoundPlus,
  UsersRound,
} from "lucide-react";
import { useOptionalAccount } from "../../accounts/AccountProvider";
import { getSupabaseClient } from "../../accounts/supabaseClient";
import { socialApi, type ListKind } from "./socialApi";
import {
  LoadState,
  socialUrl,
  useInboxSignal,
  useLoad,
  type SocialProps,
} from "./shared";
import { People } from "./People";
import { Privacy } from "./Privacy";
import { Inbox } from "./Inbox";
import "./hub.css";

const names = {
  friends: "Friends",
  following: "Following",
  followers: "Followers",
  requests: "Requests",
  discover: "Find cubers",
  notifications: "Notifications",
  privacy: "Privacy",
  blocked: "Blocked",
} as const;
export type SocialTab = keyof typeof names;
const requestTypes = [
  ["incoming_friends", "Received friends"],
  ["incoming_follows", "Received follows"],
  ["outgoing_friends", "Sent friends"],
  ["outgoing_follows", "Sent follows"],
] as const;

export function SocialHub(props: SocialProps & { initialTab?: SocialTab }) {
  const scope = useOptionalAccount()?.scope;
  const viewer = scope?.kind === "account" ? scope.accountId : null;
  return viewer ? (
    <SignedInSocial key={viewer} viewer={viewer} {...props} />
  ) : (
    <Hub key="guest" viewer={null} access="guest" {...props} />
  );
}
type SocialAccess = "guest" | "checking" | "ready" | "sign-in" | "unavailable";

function SignedInSocial({
  viewer,
  ...props
}: { viewer: string; initialTab?: SocialTab } & SocialProps) {
  // A saved device profile can outlast its cloud session. Do not discard that
  // profile or issue authenticated RPCs as a guest while Auth is starting.
  const [access, setAccess] = useState<SocialAccess>("checking");
  const [attempt, setAttempt] = useState(0);
  useEffect(() => {
    let active = true;
    let unsubscribe: (() => void) | undefined;
    void getSupabaseClient()
      .then((client) => {
        if (!active) return;
        const { data } = client.auth.onAuthStateChange((_event, session) => {
          if (active) setAccess(session?.user?.id === viewer ? "ready" : "sign-in");
        });
        unsubscribe = () => data.subscription.unsubscribe();
      })
      .catch(() => { if (active) setAccess("unavailable"); });
    return () => {
      active = false;
      unsubscribe?.();
    };
  }, [viewer, attempt]);
  return (
    <Hub viewer={viewer} access={access} onRetryAccess={() => {
      setAccess("checking");
      setAttempt((count) => count + 1);
    }} {...props} />
  );
}

function Hub({
  viewer,
  access,
  onRetryAccess,
  initialTab = "friends",
  ...props
}: { viewer: string | null; access: SocialAccess; onRetryAccess?: () => void; initialTab?: SocialTab } & SocialProps) {
  const tab = initialTab;
  const navigate = useNavigate();
  const location = useLocation();
  const [revision, bump] = useState(0);
  const [prefRev, setPrefRev] = useState(0);
  const [saved, setSaved] = useState(false);
  const [requestType, setRequestType] = useState<ListKind>(
    new URLSearchParams(location.search).get("kind") === "incoming_follows"
      ? "incoming_follows"
      : "incoming_friends",
  );
  const refresh = () => bump((v) => v + 1);
  const cloudViewer = access === "ready" ? viewer : null;
  const me = useLoad(JSON.stringify([cloudViewer, prefRev]), () =>
    cloudViewer ? socialApi.me() : Promise.resolve(null),
  );
  useInboxSignal(cloudViewer, refresh);
  const active = Boolean(cloudViewer && me.data);
  const attention = useLoad(
    JSON.stringify([viewer, active, revision]),
    async () => {
      if (!active) return null;
      const [friends, follows, notices] = await Promise.all([
        socialApi.people("incoming_friends"),
        socialApi.people("incoming_follows"),
        socialApi.inbox(),
      ]);
      return {
        pending: Boolean(friends.length || follows.length),
        unread: notices.some((n) => !n.readAt),
        hasFriends: friends.length > 0,
      };
    },
  );
  const select = (t: SocialTab) => {
    if (t === tab) return;
    setSaved(false);
    const incomingFollows =
      t === "requests" && attention.data?.pending && !attention.data.hasFriends;
    if (t === "requests")
      setRequestType(incomingFollows ? "incoming_follows" : "incoming_friends");
    void navigate(
      "/profile/social?tab=" +
        t +
        (incomingFollows ? "&kind=incoming_follows" : ""),
    );
  };
  const button = (t: SocialTab, Icon?: typeof Bell, dot = false) => (
    <button
      type="button"
      key={t}
      aria-label={names[t]}
      aria-current={tab === t ? "page" : undefined}
      onClick={() => select(t)}
    >
      {Icon && <Icon size={17} aria-hidden="true" />}
      <span>{names[t]}</span>
      {dot && <i className="social-lamp" aria-label="New activity" />}
    </button>
  );
  const onSave = () => {
    setPrefRev((v) => v + 1);
    setSaved(true);
    refresh();
  };
  return (
    <section className="soc-shell social-workspace" aria-label="Social">
      <div className="social-path">
        <a href="#/profile">
          <ArrowLeft size={14} />
          Profile
        </a>
        {me.data && (
          <a href={socialUrl(me.data.handle)}>
            @{me.data.username ?? me.data.handle}
            <ArrowUpRight size={13} />
          </a>
        )}
      </div>
      <header className="social-mast">
        <div className="social-title">
          <span className="social-mark" aria-hidden="true">
            <Box />
          </span>
          <h1>Social</h1>
        </div>
        {active && (
          <nav className="social-tools" aria-label="Discovery and inbox">
            {button("discover", Compass)}
            {button("notifications", Bell, attention.data?.unread)}
          </nav>
        )}
      </header>
      {access === "checking" ? (
        <div className="soc-state" role="status">Checking your session…</div>
      ) : access === "unavailable" ? (
        <LoadState error="Can’t reach account services right now." retry={onRetryAccess ?? (() => {})} />
      ) : access === "sign-in" ? (
        <div className="soc-pane soc-state social-guest">
          <LockKeyhole size={29} aria-hidden="true" />
          <strong>Sign in again to open Social.</strong>
          <p>Your local solves are still on this device.</p>
          <button type="button" className="soc-primary" onClick={props.onSignIn}>Sign in</button>
        </div>
      ) : !viewer ? (
        <div className="soc-pane soc-state social-guest">
          <UsersRound size={29} />
          <strong>Find the people you cube with.</strong>
          <p>
            Sign in for friends, follows, and Battle invites. Guest solves stay
            on this device.
          </p>
          <button className="soc-primary" onClick={props.onSignIn}>
            Sign in
          </button>
        </div>
      ) : me.error || me.data === undefined ? (
        <LoadState error={me.error} retry={me.retry} />
      ) : !me.data ? (
        <Privacy settings={null} onSave={onSave} />
      ) : (
        <div className="social-desk">
          <aside className="social-rail" aria-label="Social navigation">
            <nav className="social-segments" aria-label="Your connections">
              {button("friends", UsersRound)}
              {button("following", UserRoundPlus)}
              {button("followers", UserRound)}
              {button("requests", CheckCheck, attention.data?.pending)}
            </nav>
            <nav className="social-utilities" aria-label="Social settings">
              {button("privacy", LockKeyhole)}
              {button("blocked", ShieldBan)}
            </nav>
          </aside>
          <section
            className="soc-pane social-main"
            data-tab={tab}
            aria-labelledby="social-section-title"
          >
            <header className="soc-panel-head">
              <h2 id="social-section-title">{names[tab]}</h2>
              {saved && tab === "privacy" && <span role="status">Saved.</span>}
            </header>
            {attention.data?.pending && tab === "friends" && (
              <button
                type="button"
                className="social-request-callout"
                onClick={() => select("requests")}
              >
                <MailPlus size={18} />
                <strong>Review incoming requests</strong>
                <ArrowUpRight size={16} />
              </button>
            )}
            {tab === "privacy" ? (
              <Privacy settings={me.data} onSave={onSave} />
            ) : tab === "notifications" ? (
              <Inbox
                viewer={viewer}
                revision={revision}
                onChanged={refresh}
                onSignIn={props.onSignIn}
                onJoinBattle={props.onJoinBattle}
              />
            ) : (
              <>
                {tab === "requests" && (
                  <nav className="soc-subnav" aria-label="Request type">
                    {requestTypes.map(([k, label]) => (
                      <button
                        key={k}
                        aria-pressed={requestType === k}
                        onClick={() => setRequestType(k)}
                      >
                        {label}
                      </button>
                    ))}
                  </nav>
                )}
                <People
                  key={tab + requestType}
                  kind={
                    tab === "requests"
                      ? requestType
                      : tab === "discover"
                        ? "search"
                        : tab
                  }
                  viewer={viewer}
                  revision={revision}
                  onChanged={refresh}
                  onDiscover={
                    tab === "friends" || tab === "following"
                      ? () => select("discover")
                      : undefined
                  }
                  {...props}
                />
              </>
            )}
          </section>
        </div>
      )}
    </section>
  );
}
