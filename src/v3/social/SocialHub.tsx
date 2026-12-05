import { useState } from "react";
import {
  Bell,
  CheckCheck,
  Compass,
  LockKeyhole,
  ShieldBan,
  UserRoundCheck,
  UserRoundPlus,
  UsersRound,
  Waypoints,
} from "lucide-react";
import { useOptionalAccount } from "../../accounts/AccountProvider";
import { socialApi, type ListKind } from "./socialApi";
import { LoadState, useInboxSignal, useLoad, type SocialProps } from "./shared";
import { People } from "./People";
import { Privacy } from "./Privacy";
import { Inbox } from "./Inbox";
const tabs = {
  friends: ["Friends", UsersRound],
  following: ["Following", UserRoundCheck],
  followers: ["Followers", UserRoundPlus],
  requests: ["Requests", CheckCheck],
  discover: ["Find cubers", Compass],
  notifications: ["Notifications", Bell],
  privacy: ["Privacy", LockKeyhole],
  blocked: ["Blocked", ShieldBan],
} as const;
export type SocialTab = keyof typeof tabs;
export function SocialHub(props: SocialProps & { initialTab?: SocialTab }) {
  const scope = useOptionalAccount()?.scope;
  const viewer = scope?.kind === "account" ? scope.accountId : null;
  return (
    <Hub
      key={(viewer ?? "guest") + ":" + (props.initialTab ?? "friends")}
      viewer={viewer}
      {...props}
    />
  );
}
function Hub({
  viewer,
  initialTab = "friends",
  ...props
}: { viewer: string | null; initialTab?: SocialTab } & SocialProps) {
  const [tab, setTab] = useState<SocialTab>(initialTab);
  const [revision, bump] = useState(0);
  const refresh = () => bump((i) => i + 1);
  const [requestType, setRequestType] = useState<ListKind>("incoming_friends");
  const [prefRev, setPrefRev] = useState(0);
  const [saved, setSaved] = useState(false);
  const me = useLoad((viewer || "guest") + prefRev, () =>
    viewer ? socialApi.me() : Promise.resolve(null),
  );
  useInboxSignal(viewer, refresh);
  const selectTab = (t: SocialTab) => {
    setTab(t);
    setSaved(false);
    if (t === "notifications" || t === "requests") refresh();
  };
  return (
    <section className="soc-shell" aria-label="Social">
      <header className="soc-heading">
        <span className="soc-kicker">
          <Waypoints size={15} /> A Perm / Profile
        </span>
        <h1>Your cubing circle</h1>
      </header>
      {!viewer ? (
        <div className="soc-pane soc-state">
          <UsersRound size={26} />
          <strong>Find the people you cube with.</strong>
          <p>
            Sign in for friends, follows, and Battle invites. Your guest solves
            stay on this device.
          </p>
          <button className="soc-primary" onClick={props.onSignIn}>
            Sign in
          </button>
        </div>
      ) : me.error || me.data === undefined ? (
        <LoadState error={me.error} retry={me.retry} />
      ) : !me.data ? (
        <div className="soc-pane">
          <Privacy
            settings={null}
            onSave={() => {
              setPrefRev((v) => v + 1);
              setSaved(true);
              refresh();
            }}
          />
        </div>
      ) : (
        <div className="soc-layout">
          <nav className="soc-nav" aria-label="Social sections">
            {(Object.keys(tabs) as SocialTab[]).map((k) => {
              const [label, Icon] = tabs[k];
              return (
                <button
                  key={k}
                  aria-current={tab === k ? "page" : undefined}
                  onClick={() => selectTab(k)}
                >
                  <Icon size={17} />
                  {label}
                </button>
              );
            })}
          </nav>
          <div className="soc-pane">
            <header className="soc-panel-head">
              <h2>{tabs[tab][0]}</h2>
              {saved && tab === "privacy" && <span role="status">Saved.</span>}
            </header>
            {tab === "privacy" ? (
              <Privacy
                settings={me.data}
                onSave={() => {
                  setPrefRev((v) => v + 1);
                  setSaved(true);
                  refresh();
                }}
              />
            ) : tab === "notifications" ? (
              <Inbox
                viewer={viewer}
                revision={revision}
                onChanged={refresh}
                onJoinBattle={props.onJoinBattle}
                onRequests={() => setTab("requests")}
              />
            ) : (
              <>
                {tab === "requests" && (
                  <div className="soc-subnav" aria-label="Request type">
                    {(
                      [
                        ["incoming_friends", "Received friends"],
                        ["outgoing_friends", "Sent friends"],
                        ["incoming_follows", "Received follows"],
                        ["outgoing_follows", "Sent follows"],
                      ] as const
                    ).map(([k, label]) => (
                      <button
                        key={k}
                        aria-pressed={requestType === k}
                        onClick={() => setRequestType(k)}
                      >
                        {label}
                      </button>
                    ))}
                  </div>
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
                  {...props}
                />
              </>
            )}
          </div>
        </div>
      )}
    </section>
  );
}
