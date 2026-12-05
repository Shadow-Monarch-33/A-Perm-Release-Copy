import { useId, useRef, useState } from "react";
import { notifyCuberCardChanged } from "./publicCuberCards";
import { saveAccountUsername, usernameError, type AccountIdentity } from "./accountUsername";
import "./accountUsername.css";

export function AccountUsernameEditor({ identity, onSave, onRetry }: {
  identity: AccountIdentity | null | undefined;
  onSave: (identity: AccountIdentity) => void;
  onRetry: () => void;
}) {
  const id = useId();
  if (identity === undefined) return null;
  if (!identity) return <div className="v3-auth-field"><p className="v3-profile-hint">Username is temporarily unavailable.</p><button className="v3-pill-btn" type="button" onClick={onRetry}>Retry username</button></div>;
  return <UsernameInput key={identity.username ?? "new"} id={id} identity={identity} onSave={onSave} />;
}

function UsernameInput({ id, identity, onSave }: { id: string; identity: AccountIdentity; onSave: (identity: AccountIdentity) => void }) {
  const [draft, setDraft] = useState(identity.username ?? "");
  const [busy, setBusy] = useState(false);
  const sending = useRef(false);
  const [error, setError] = useState("");
  const name = draft.trim();
  const differs = name !== (identity.username ?? "");
  const substantive = name.toLowerCase() !== identity.username?.toLowerCase();
  const next = identity.nextUsernameChangeAt ? new Date(identity.nextUsernameChangeAt) : null;
  const deadline = next && Number.isFinite(next.valueOf()) && next.valueOf() > Date.now() ? next : null;
  const valid = /^[A-Za-z0-9_]{3,24}$/.test(name);
  const allowed = valid && differs && !(identity.username && substantive && deadline);
  async function save() {
    if (!allowed || sending.current) return;
    sending.current = true;
    setBusy(true);
    setError("");
    try {
      const saved = await saveAccountUsername(name);
      onSave(saved);
      notifyCuberCardChanged();
    } catch (err) {
      setError(usernameError(err));
    } finally {
      sending.current = false;
      setBusy(false);
    }
  }

  return <div className="v3-auth-field v3-account-username-editor">
    <label className="v3-auth-label" htmlFor={id}>Username</label>
    <div className="v3-account-username-field">
      <input id={id} aria-describedby={id + "-hint"} className="v3-input"
        value={draft} autoComplete="username" autoCapitalize="none" spellCheck={false}
        maxLength={24} disabled={busy} placeholder="Choose a username"
        onChange={(event) => { setDraft(event.target.value.replace(/^@/, "")); setError(""); }}
        onKeyDown={(event) => { if (event.key === "Enter") { event.preventDefault(); void save(); } }} />
      <button type="button" className="v3-pill-btn" disabled={busy || !allowed} onClick={() => void save()}>
        {busy ? "Saving…" : "Save username"}
      </button>
    </div>
    <p className="v3-profile-hint" id={id + "-hint"}>
      {deadline
        ? `Next username change: ${new Intl.DateTimeFormat(undefined, { dateStyle: "medium", timeStyle: "short" }).format(deadline)}. Capitalization can change anytime.`
        : "3–24 letters, numbers, or underscores. You can rename once every seven days, or change capitalization anytime."}
    </p>
    {error && <p className="v3-inline-error" role="alert">{error}</p>}
  </div>;
}
