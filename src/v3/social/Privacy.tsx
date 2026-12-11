import { useId, useRef, useState, type FormEvent } from "react";
import { EyeOff, LockKeyhole } from "lucide-react";
import { useOptionalAccount } from "../../accounts/AccountProvider";
import { useAccountIdentity } from "../me/accountUsername";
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
  friends: "Friends",
  only_me: "Only me",
  nobody: "Nobody",
  public: "Public",
  private: "Private",
};
function SocialSetup({ onSave }: { onSave: () => void }) {
  const headingId = useId();
  const scope = useOptionalAccount()?.scope;
  const { identity, retry } = useAccountIdentity(scope?.kind === "account" ? scope.accountId : null);
  const username = identity?.username;
  const [discoverable, setDiscoverable] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const sending = useRef(false);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!username || sending.current) return;
    sending.current = true;
    setBusy(true);
    setError("");
    try {
      await socialApi.save({
        ...initial,
        handle: username.toLowerCase(),
        displayName: identity?.displayName?.trim() || username,
        discoverable,
      });
      notifyCuberCardChanged();
      onSave();
    } catch (failure) {
      setError(errorText(failure));
    } finally {
      sending.current = false;
      setBusy(false);
    }
  }

  return (
    <form className="soc-handle-setup" aria-labelledby={headingId} onSubmit={submit} data-testid="social-handle-setup">
      <div className="soc-handle-content">
        <h2 id={headingId}>Set up Social</h2>
        {identity === undefined ? (
          <p role="status">Checking your username…</p>
        ) : identity === null ? (
          <p role="alert">Could not load your username. <button type="button" onClick={retry}>Retry</button></p>
        ) : !username ? (
          <>
            <p>Social uses your account username.</p>
            <a href="#/profile">Set username in Profile</a>
          </>
        ) : (
          <>
            <p className="soc-handle-registered">Continue as <strong>@{username}</strong>.</p>
            <label className="soc-handle-discovery">
              <input type="checkbox" checked={discoverable} onChange={(event) => setDiscoverable(event.target.checked)} />
              Show me in cuber search
            </label>
            {error && <p className="soc-handle-error" role="alert">{error}</p>}
            <button className="soc-primary soc-handle-continue" type="submit" disabled={busy}>
              {busy ? "Saving…" : "Continue"}
            </button>
          </>
        )}
      </div>
      <footer className="soc-handle-private">
        <LockKeyhole size={15} aria-hidden="true" />
        <span>Your profile starts private. You can change that in Privacy.</span>
      </footer>
    </form>
  );
}

export function Privacy({
  settings,
  onSave,
}: {
  settings: Settings | null;
  onSave: () => void;
}) {
  return settings ? (
    <PrivacySettings settings={settings} onSave={onSave} />
  ) : (
    <SocialSetup onSave={onSave} />
  );
}

function PrivacySettings({
  settings,
  onSave,
}: {
  settings: Settings;
  onSave: () => void;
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
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const update = <K extends keyof typeof draft>(k: K, v: (typeof draft)[K]) => {
    setDraft((s) => ({ ...s, [k]: v }));
    setError("");
  };
  async function submit(e: FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError("");
    try {
      const payload = {
        ...draft,
        handle: draft.handle.trim().toLowerCase(),
        displayName: draft.displayName.trim(),
      };
      await socialApi.save(payload);
      notifyCuberCardChanged();
      setDraft(payload);
      onSave();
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
        <label className="soc-check">
          <input
            type="checkbox"
            checked={draft.discoverable}
            onChange={(e) => update("discoverable", e.target.checked)}
          />
          Show me in cuber search
        </label>
        {control("requests", "Who can send friend requests?", [
          "everyone",
          "followers",
          "nobody",
        ])}
      </fieldset>
      <fieldset>
        <legend>What others can see</legend>
        <p>
          <EyeOff size={15} /> Only synced results can be shared. Guest solves
          never appear here on their own.
        </p>
        {control("statsAudience", "Solve & training statistics", audience)}
        {control("calendarAudience", "Practice calendar", audience)}
        {control("presenceAudience", "Activity dot & status", audience)}
        {control("listsAudience", "Friends & follower lists", audience)}
      </fieldset>
      <div className="soc-actions">
        <button className="soc-primary" disabled={busy} type="submit">
          {busy ? "Saving…" : "Save changes"}
        </button>
        {error && <span role="alert">{error}</span>}
      </div>
    </form>
  );
}
