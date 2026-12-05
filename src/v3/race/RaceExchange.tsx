import { useEffect, useRef, useState, type FormEvent } from "react";
import { ArrowRight, Inbox, Link2, UsersRound } from "lucide-react";
import { useNavigate } from "react-router";
import { normalizeShareHash, setPendingShareHash } from "../../app/legacyLinks";
import { useOptionalAccount } from "../../accounts/AccountProvider";

export function RaceExchange() {
  const account = useOptionalAccount();
  const signedIn = account?.scope.kind === "account";
  const navigate = useNavigate();
  const [value, setValue] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const alive = useRef(false);
  useEffect(() => {
    alive.current = true;
    return () => { alive.current = false; };
  }, []);

  async function openShared(e: FormEvent) {
    e.preventDefault();
    if (busy) return;
    setError("");
    setBusy(true);
    try {
      const raw = value.trim();
      // Inspect the portable hash only. Never visit or fetch a pasted address.
      const hash = normalizeShareHash(raw.startsWith("#") ? raw : new URL(raw).hash);
      if (!hash) throw new Error("Not an A Perm share link");
      const { parseShare } = await import("../../challenges/sharing");
      const record = await parseShare(hash);
      if (!alive.current) return;
      setPendingShareHash(hash);
      navigate(record.type === "ghost" ? "/race/ghost" : "/race/challenges");
    } catch {
      if (alive.current) setError("Use a valid A Perm challenge or ghost link.");
    } finally {
      if (alive.current) setBusy(false);
    }
  }

  return (
    <section className="v3-race-exchange" aria-labelledby="shared-races-title">
      <div className="race-exchange-import">
        <h2 id="shared-races-title"><Link2 aria-hidden="true" size={20}/>Shared races</h2>
        <form onSubmit={openShared}>
          <label htmlFor="race-share-link">Challenge or ghost link</label>
          <div className="race-exchange-input">
            <input id="race-share-link" type="text" inputMode="url" autoComplete="off" spellCheck={false}
              value={value} maxLength={50000} disabled={busy} aria-invalid={Boolean(error)}
              aria-describedby={error ? "race-share-error" : undefined}
              onChange={e => {setValue(e.target.value); setError("");}} placeholder="Paste a race link" />
            <button className="v3-btn-secondary" type="submit" disabled={busy || !value.trim()}>
              {busy ? "Checking…" : "Preview"}<ArrowRight size={15} aria-hidden="true"/>
            </button>
          </div>
          {error && <p id="race-share-error" role="alert">{error}</p>}
        </form>
      </div>
      {signedIn && <div className="race-exchange-people">
        <h2><UsersRound aria-hidden="true" size={20}/>Race a friend</h2>
        <div>
          <a href="#/profile/social?tab=friends">Friends <ArrowRight aria-hidden="true" size={15}/></a>
          <a href="#/profile/social?tab=notifications"><Inbox aria-hidden="true" size={15}/>Invitations</a>
        </div>
      </div>}
    </section>
  );
}
