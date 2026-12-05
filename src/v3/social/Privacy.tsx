import { useState, type FormEvent } from "react";
import { EyeOff, LockKeyhole } from "lucide-react";
import { ChoiceOption, ChoiceSelect } from "../../components/ui/ChoiceSelect";
import { notifyCuberCardChanged } from "../me/publicCuberCards";
import { socialApi, type Settings } from "./socialApi";
import { errorText, socialUrl } from "./shared";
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
export function Privacy({
  settings,
  onSave,
}: {
  settings: Settings | null;
  onSave: () => void;
}) {
  const [draft, setDraft] = useState<Omit<Settings, "id">>(() =>
    settings
      ? (Object.fromEntries(
          Object.keys(initial).map((k) => [
            k,
            settings[k as keyof typeof initial],
          ]),
        ) as typeof initial)
      : initial,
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
          <h3>{settings ? "Social identity" : "Choose your cubing handle"}</h3>
          <p>
            {settings
              ? "Your permanent links keep working when your handle changes."
              : "Social is optional. Your solve history stays private unless you choose to share stats."}
          </p>
        </div>
      </div>
      <div className="soc-fields">
        <label>
          Handle
          <input
            type="text"
            required
            value={draft.handle}
            maxLength={24}
            minLength={3}
            pattern="[A-Za-z0-9_]{3,24}"
            title="3–24 letters, numbers, or underscores"
            autoCapitalize="none"
            autoComplete="off"
            spellCheck={false}
            placeholder="cube_runner"
            onChange={(e) => update("handle", e.target.value)}
          />
        </label>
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
      {settings && (
        <a href={socialUrl(settings.handle)}>View my social profile ↗</a>
      )}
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
          {busy
            ? "Saving…"
            : settings
              ? "Save changes"
              : "Create social profile"}
        </button>
        {error && <span role="alert">{error}</span>}
      </div>
    </form>
  );
}
