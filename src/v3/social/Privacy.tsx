import { useId, useState, type FormEvent } from "react";
import { EyeOff, LockKeyhole } from "lucide-react";
import { ChoiceOption, ChoiceSelect } from "../../components/ui/ChoiceSelect";
import { notifyCuberCardChanged } from "../me/publicCuberCards";
import { socialApi, type Settings } from "./socialApi";
import { errorText, socialUrl } from "./shared";
import "./handle-setup.css";
const initial: Omit<Settings, "id"> = {
  handle: "",
  displayName: "",
  visibility: "private",
  discoverable: false,
  statsAudience: "only_me",
  calendarAudience: "only_me",
  presenceAudience: "only_me",
  listsAudience: "only_me",
  requests: "everyone",
};
const labels: Record<string, string> = {
  everyone: "Everyone",
  followers: "Accepted followers",
  friends: "Mutuals",
  only_me: "Only me",
  nobody: "Nobody",
  public: "Public",
  private: "Private",
};
export function SocialUsernameRequired() {
  return (
    <div className="soc-handle-setup" aria-labelledby="social-username-required">
      <div className="soc-handle-content">
        <h2 id="social-username-required">Set your username</h2>
        <p>Social uses your account username. Set it once in Profile.</p>
        <a href="#/profile">Set username in Profile</a>
      </div>
    </div>
  );
}

export function Privacy({
  settings,
  onSave,
  onDiscoveryChange,
  onFriendAnalyticsChange,
}: {
  settings: Settings;
  onSave: (settings: Settings) => void;
  onDiscoveryChange: (discoverable: boolean) => void;
  onFriendAnalyticsChange: (enabled: boolean) => void;
}) {
  const [draft, setDraft] = useState<Omit<Settings, "id">>(
    () =>
      Object.fromEntries(
        Object.keys(initial).map((k) => [
          k,
          settings[k as keyof typeof initial],
        ]),
      ) as typeof initial,
  );
  const [applyProfileRules, setApplyProfileRules] = useState(false);
  const needsOptIn = !settings.profileSummarySharing;
  const adoptRules = needsOptIn && applyProfileRules;
  const usesProfileRules = settings.sharingPolicy === "profile" || !needsOptIn || adoptRules;
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [discoveryBusy, setDiscoveryBusy] = useState(false);
  const [discoveryFeedback, setDiscoveryFeedback] = useState<{ text: string; error?: boolean }>();
  const [analyticsBusy, setAnalyticsBusy] = useState(false);
  const [analyticsFeedback, setAnalyticsFeedback] = useState<{ text: string; error?: boolean }>();
  const analyticsHint = useId();
  const saving = busy || discoveryBusy || analyticsBusy;
  async function changeDiscovery(enabled: boolean) {
    setDiscoveryBusy(true);
    setDiscoveryFeedback(undefined);
    try {
      const discoverable = await socialApi.setDiscoverable(enabled);
      setDraft((current) => ({ ...current, discoverable }));
      onDiscoveryChange(discoverable);
      setDiscoveryFeedback({ text: discoverable ? "Shown in cuber search." : "Hidden from cuber search." });
    } catch (failure) {
      setDiscoveryFeedback({ text: errorText(failure), error: true });
    } finally {
      setDiscoveryBusy(false);
    }
  }
  async function changeFriendAnalytics(enabled: boolean) {
    setAnalyticsBusy(true);
    setAnalyticsFeedback(undefined);
    try {
      const saved = await socialApi.setFriendAnalytics(enabled);
      onFriendAnalyticsChange(saved);
      setAnalyticsFeedback({ text: saved ? "Analytics shared with mutual friends." : "Analytics are private." });
    } catch (failure) {
      setAnalyticsFeedback({ text: errorText(failure), error: true });
    } finally {
      setAnalyticsBusy(false);
    }
  }
  const update = <K extends keyof typeof draft>(k: K, v: (typeof draft)[K]) => {
    setDraft((s) => ({ ...s, [k]: v }));
    setError("");
  };
  async function submit(e: FormEvent) {
    e.preventDefault();
    if (saving) return;
    if (needsOptIn && draft.visibility !== settings.visibility && !adoptRules) {
      setError("Confirm the new sharing rules before changing visibility.");
      return;
    }
    setBusy(true);
    setError("");
    try {
      const payload = {
        displayName: draft.displayName.trim(),
        visibility: !needsOptIn || adoptRules ? draft.visibility : settings.visibility,
        statsAudience: draft.statsAudience,
        calendarAudience: draft.calendarAudience,
        presenceAudience: draft.presenceAudience,
        listsAudience: draft.listsAudience,
        requests: draft.requests,
        ...(adoptRules ? { useProfileSharing: true, useProfileSummarySharing: true } : {}),
      };
      const saved = await socialApi.save(payload);
      notifyCuberCardChanged();
      setDraft(saved);
      onSave(saved);
    } catch (e) {
      setError(errorText(e));
    } finally {
      setBusy(false);
    }
  }
  const control = (
    k:
      | "visibility"
      | "statsAudience"
      | "calendarAudience"
      | "presenceAudience"
      | "listsAudience"
      | "requests",
    label: string,
    opts: string[],
  ) => (
    <div key={k} className="soc-option">
      <span id={"soc-opt-" + k}>{label}</span>
      <ChoiceSelect
        aria-labelledby={"soc-opt-" + k}
        value={draft[k]}
        onValueChange={(v) => update(k, v as never)}
      >
        {opts.map((x) => (
          <ChoiceOption key={x} value={x}>
            {labels[x]}
          </ChoiceOption>
        ))}
      </ChoiceSelect>
    </div>
  );
  const audience = ["only_me", "friends", "followers", "everyone"];
  return (
    <form onSubmit={submit} className="soc-settings">
      <div className="soc-form-title">
        <LockKeyhole size={19} />
        <div>
          <h3>Social identity</h3>
          <p>Your permanent links keep working when your handle changes.</p>
        </div>
      </div>
      <div className="soc-fields">
        <div className="soc-handle-field">
          <span>Username</span>
          <strong>@{settings.username ?? settings.handle}</strong>
          <a href="#/profile">Edit username in Profile</a>
        </div>
        <label>
          Display name
          <input
            type="text"
            required
            value={draft.displayName}
            maxLength={60}
            autoComplete="off"
            onChange={(e) => update("displayName", e.target.value)}
          />
        </label>
      </div>
      <a href={socialUrl(settings.handle)}>View my social profile ↗</a>
      <fieldset>
        <legend>Profile & discovery</legend>
        {control("visibility", "Profile visibility", ["private", "public"])}
        <p>{draft.visibility === "public"
          ? "Public: anyone can view your full profile and follow without approval."
          : "Private: mutuals can view your full profile. Anyone with your profile link can see your four summary stats: PB, Ao5, Ao12, and total solves. Other follow requests need approval."}</p>
        {needsOptIn && (
          <>
            <label className="soc-check">
              <input type="checkbox" checked={applyProfileRules} onChange={(e) => {
                setApplyProfileRules(e.target.checked);
                setError("");
              }} />
              Apply these sharing rules when I save
            </label>
            <p>Your current sharing settings stay in place until you confirm and save.</p>
          </>
        )}
        <label className="soc-check">
          <input
            type="checkbox"
            checked={draft.discoverable}
            disabled={saving}
            onChange={(e) => void changeDiscovery(e.target.checked)}
          />
          Show me in cuber search
        </label>
        {discoveryFeedback && <p role={discoveryFeedback.error ? "alert" : "status"}>{discoveryFeedback.text}</p>}
      </fieldset>
      <fieldset>
        <legend>What others can see</legend>
        <p>
          <EyeOff size={15} /> Only synced results can be shared. Guest solves
          never appear here on their own. Analytics sharing is separate from profile visibility.
        </p>
        {!usesProfileRules && <>
          {control("statsAudience", "Solve & training statistics", audience)}
          {control("calendarAudience", "Practice calendar", audience)}
          {control("presenceAudience", "Activity dot & status", audience)}
        </>}
        {control("listsAudience", "Connections lists", audience)}
        {settings.friendAnalyticsSharing !== undefined && (
          <>
            <label className="soc-check">
              <input type="checkbox" checked={settings.friendAnalyticsSharing}
                disabled={saving} onChange={(e) => void changeFriendAnalytics(e.target.checked)}
                aria-describedby={analyticsHint} />
              Share analytics with mutual friends
            </label>
            <p id={analyticsHint}>Share weekly averages and solve counts when you both follow each other.
              Individual solves, scrambles, and sessions stay private. Turn this off anytime.</p>
            {analyticsFeedback && <p role={analyticsFeedback.error ? "alert" : "status"}>{analyticsFeedback.text}</p>}
          </>
        )}
      </fieldset>
      <div className="soc-actions">
        <button className="soc-primary" disabled={saving} type="submit">
          {busy ? "Saving…" : "Save changes"}
        </button>
        {error && <span role="alert">{error}</span>}
      </div>
    </form>
  );
}
