import { useId, useState, type FormEvent } from "react";
import { EyeOff, LockKeyhole } from "lucide-react";
import { ChoiceOption, ChoiceSelect } from "../../components/ui/ChoiceSelect";
import { ProfileDialog } from "../me/PublicCuberCard";
import { notifyCuberCardChanged } from "../me/publicCuberCards";
import { socialApi, type Settings } from "./socialApi";
import { errorText, socialUrl } from "./shared";
import "./handle-setup.css";
const initial: Pick<Settings, "handle" | "displayName" | "visibility" | "statsAudience" | "calendarAudience" | "presenceAudience" | "requests"> = {
  handle: "",
  displayName: "",
  visibility: "private",
  statsAudience: "only_me",
  calendarAudience: "only_me",
  presenceAudience: "only_me",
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
  const [draft, setDraft] = useState<typeof initial>(
    () =>
      Object.fromEntries(
        Object.keys(initial).map((k) => [
          k,
          settings[k as keyof typeof initial],
        ]),
      ) as typeof initial,
  );
  const [confirmPublic, setConfirmPublic] = useState(false);
  const changingVisibility = draft.visibility !== settings.visibility;
  const adoptRules = changingVisibility && !settings.profileSummarySharing;
  const usesProfileRules = settings.sharingPolicy === "profile" || Boolean(settings.profileSummarySharing);
  const needsPublicConfirmation = changingVisibility && draft.visibility === "public";
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [discoveryBusy, setDiscoveryBusy] = useState(false);
  const [discoveryFeedback, setDiscoveryFeedback] = useState<{ text: string; error?: boolean }>();
  const [analyticsBusy, setAnalyticsBusy] = useState(false);
  const [analyticsFeedback, setAnalyticsFeedback] = useState<{ text: string; error?: boolean }>();
  const analyticsHint = useId();
  const saving = busy || discoveryBusy || analyticsBusy;
  async function listUsername() {
    setDiscoveryBusy(true);
    setDiscoveryFeedback(undefined);
    try {
      const discoverable = await socialApi.setDiscoverable(true);
      onDiscoveryChange(discoverable);
      setDiscoveryFeedback({ text: discoverable ? "Your username is now listed." : "Your username is still hidden." });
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
  async function hideConnections() {
    setBusy(true);
    setError("");
    try {
      const saved = await socialApi.save({ listsAudience: "only_me" });
      onSave(saved);
    } catch (failure) {
      setError(errorText(failure));
    } finally {
      setBusy(false);
    }
  }
  const update = <K extends keyof typeof draft>(k: K, v: (typeof draft)[K]) => {
    setDraft((s) => ({ ...s, [k]: v }));
    setError("");
  };
  function submit(e: FormEvent) {
    e.preventDefault();
    if (saving) return;
    if (needsPublicConfirmation) {
      setConfirmPublic(true);
    } else {
      void save();
    }
  }
  async function save() {
    setConfirmPublic(false);
    setBusy(true);
    setError("");
    try {
      const payload = {
        displayName: draft.displayName.trim(),
        visibility: draft.visibility,
        statsAudience: draft.statsAudience,
        calendarAudience: draft.calendarAudience,
        presenceAudience: draft.presenceAudience,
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
        <p>{!settings.profileSummarySharing && !changingVisibility
          ? "Your current audience settings stay in effect unless you switch visibility."
          : draft.visibility === "public"
            ? "Public: anyone can view your full profile and follow without approval."
            : "Private: mutuals can view your full profile. Anyone with your profile link can see PB, Ao5, Ao12, and total solves. Approve each new follow request, even if you already follow that cuber."}</p>
        {settings.discoverable ? (
          <div>
            <strong>Listed in cuber search</strong>
            <p>Cuber search can find your username. A private profile still limits what people can see.</p>
          </div>
        ) : (
          <div>
            <strong>Not listed in cuber search</strong>
            <p>Your username is hidden from search. Listing it won’t change who can see your profile.</p>
            <button type="button" className="v3-pill-btn" disabled={saving} onClick={() => void listUsername()}>
              List my username
            </button>
          </div>
        )}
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
        {settings.listsAudience !== "only_me" && (
          <div>
            <p>Your followers and following lists are shared under your existing settings.</p>
            <button type="button" className="v3-pill-btn" disabled={saving} onClick={() => void hideConnections()}>
              Make connections lists private
            </button>
          </div>
        )}
        {settings.friendAnalyticsSharing !== undefined && (
          <>
            <div>
              <strong>{settings.friendAnalyticsSharing ? "Weekly trends shared with mutuals" : "Weekly trends are private"}</strong>
              <p id={analyticsHint}>Only people you follow who also follow you can see weekly averages and solve counts from synced solves.
                Unfollowing or blocking removes access. Individual solves, scrambles, and sessions stay private.</p>
              {!settings.friendAnalyticsDefault && (
                <button type="button" className="v3-pill-btn" disabled={saving} aria-describedby={analyticsHint}
                  onClick={() => void changeFriendAnalytics(!settings.friendAnalyticsSharing)}>
                  {settings.friendAnalyticsSharing ? "Stop sharing weekly trends" : "Share weekly trends with mutuals"}
                </button>
              )}
            </div>
            {analyticsFeedback && <p role={analyticsFeedback.error ? "alert" : "status"}>{analyticsFeedback.text}</p>}
          </>
        )}
      </fieldset>
      <div className="soc-actions">
        <button className="soc-primary" disabled={saving} type="submit" aria-haspopup={needsPublicConfirmation ? "dialog" : undefined}>
          {busy ? "Saving…" : "Save changes"}
        </button>
        {error && <span role="alert">{error}</span>}
      </div>
      {confirmPublic && (
        <ProfileDialog title="Make your profile public?" onClose={() => setConfirmPublic(false)}>
          <p className="v3-muted-note">Anyone can view your full profile and follow you without approval. Your email and personal analytics stay private.</p>
          <div className="soc-actions">
            <button type="button" className="v3-pill-btn" onClick={(e) => {
              e.currentTarget.closest("dialog")?.close();
              setConfirmPublic(false);
            }}>Cancel</button>
            <button type="button" className="soc-primary" onClick={() => void save()}>Make public</button>
          </div>
        </ProfileDialog>
      )}
    </form>
  );
}
