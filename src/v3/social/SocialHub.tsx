import { useState } from "react";
import { useNavigate, useLocation } from "react-router";
import {
  ArrowLeft,
  ArrowUpRight,
  Box,
  CheckCheck,
  Compass,
  LockKeyhole,
  MailPlus,
  ShieldBan,
  UserRound,
  UserRoundPlus,
  UsersRound,
  type LucideIcon,
} from "lucide-react";
import { useOptionalAccount } from "../../accounts/AccountProvider";
import { useSocialSession } from "./useSocialSession";
import { socialApi, type Settings } from "./socialApi";
import {
  LoadState,
  socialUrl,
  useInboxSignal,
  useLoad,
  type SocialProps,
} from "./shared";
import { People } from "./People";
import { Privacy, SocialUsernameRequired } from "./Privacy";
import "./hub.css";

const names = {
  following: "Following",
  followers: "Followers",
  requests: "Requests",
  discover: "Find cubers",
  privacy: "Privacy",
  blocked: "Blocked",
} as const;
export type SocialTab = keyof typeof names | "friends";
const requestTypes = [
  ["incoming_follows", "Received"],
  ["outgoing_follows", "Sent"],
  ["incoming_friends", "Earlier friend requests"],
  ["outgoing_friends", "Earlier sent requests"],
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
  const { state, retry } = useSocialSession(viewer);
  return <Hub viewer={viewer} access={state} onRetryAccess={retry} {...props} />;
}

function Hub({
  viewer,
  access,
  onRetryAccess,
  initialTab = "following",
  ...props
}: { viewer: string | null; access: SocialAccess; onRetryAccess?: () => void; initialTab?: SocialTab } & SocialProps) {
  const tab = initialTab === "friends" ? "following" : initialTab;
  const navigate = useNavigate();
  const location = useLocation();
  const [revision, bump] = useState(0);
  const [savedSettings, setSavedSettings] = useState<Partial<Settings>>({});
  const [saved, setSaved] = useState(false);
  const requestKind = new URLSearchParams(location.search).get("kind");
  const requestType = requestTypes.find(([kind]) => kind === requestKind)?.[0] ?? "incoming_follows";
  const refresh = () => bump((v) => v + 1);
  const cloudViewer = access === "ready" ? viewer : null;
  const me = useLoad(JSON.stringify([cloudViewer]), () =>
    cloudViewer ? socialApi.ensurePrivate() : Promise.resolve(null),
  );
  const [signal, reconcile] = useState(0);
  useInboxSignal(cloudViewer, () => reconcile(v => v + 1));
  const settings = me.data ? { ...me.data, ...savedSettings } : null;
  const active = Boolean(cloudViewer && settings);
  const attention = useLoad(
    JSON.stringify([viewer, active, revision, signal]),
    async () => {
      if (!active) return null;
      const [incomingFriends, outgoingFriends, follows] = await Promise.all([
        socialApi.people("incoming_friends"),
        socialApi.people("outgoing_friends"),
        socialApi.people("incoming_follows"),
      ]);
      return {
        pending: Boolean(incomingFriends.length || follows.length),
        incomingLegacy: incomingFriends.length > 0,
        outgoingLegacy: outgoingFriends.length > 0,
      };
    },
  );
  const select = (t: keyof typeof names) => {
    if (t === tab) return;
    setSaved(false);
    void navigate("/profile/social?tab=" + t);
  };
  const button = (t: keyof typeof names, Icon?: LucideIcon, dot = false) => (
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
  const onSave = (next: Settings) => {
    setSavedSettings(next);
    setSaved(true);
    refresh();
  };
  const onDiscoveryChange = (discoverable: boolean) =>
    setSavedSettings((current) => ({ ...current, discoverable }));
  const onFriendAnalyticsChange = (friendAnalyticsSharing: boolean) =>
    setSavedSettings((current) => ({ ...current, friendAnalyticsSharing }));
  return (
    <section className="soc-shell social-workspace" aria-label="Social">
      {settings && <div className="social-path">
          <a href={socialUrl(settings.handle)}>
            @{settings.username ?? settings.handle}
            <ArrowUpRight size={13} />
          </a>
      </div>}
      <header className="social-mast">
        <div className="social-title v3-title-back">
        <a href="#/profile" className="v3-back-btn" title="Back to Profile">
          <ArrowLeft size={15} aria-hidden="true" />
          <span>Profile</span>
        </a>
          <span className="social-mark" aria-hidden="true">
            <Box />
          </span>
          <h1>Social</h1>
        </div>
        {active && (
          <nav className="social-tools" aria-label="Discovery">
            {button("discover", Compass)}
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
          <UsersRound size={29} aria-hidden="true" />
          <strong>Find the people you cube with.</strong>
          <p>
            Sign in to follow cubers and send Battle invites. You can still solve without an account.
          </p>
          <button className="soc-primary" onClick={props.onSignIn}>
            Sign in
          </button>
        </div>
      ) : me.error || me.data === undefined ? (
        <LoadState error={me.error} retry={me.retry} />
      ) : !settings ? (
        <SocialUsernameRequired />
      ) : (
        <div className="social-desk">
          <aside className="social-rail" aria-label="Social navigation">
            <nav className="social-segments" aria-label="Your connections">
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
            {attention.data?.pending && tab === "following" && (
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
              <Privacy settings={settings} onSave={onSave} onDiscoveryChange={onDiscoveryChange}
                onFriendAnalyticsChange={onFriendAnalyticsChange} />
            ) : (
              <>
                {tab === "requests" && (
                  <nav className="soc-subnav" aria-label="Request type">
                    {requestTypes.filter(([k]) => k === requestType ||
                      (k !== "incoming_friends" && k !== "outgoing_friends") ||
                      (k === "incoming_friends" ? attention.data?.incomingLegacy : attention.data?.outgoingLegacy)
                    ).map(([k, label]) => (
                      <button
                        key={k}
                        aria-pressed={requestType === k}
                        onClick={() => {
                          if (requestType !== k) void navigate("/profile/social?tab=requests&kind=" + k);
                        }}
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
                  softRevision={signal}
                  onChanged={refresh}
                  onDiscover={
                    tab === "following"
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
