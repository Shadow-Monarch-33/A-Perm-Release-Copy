import { useEffect, useState, type FormEvent, type ReactNode } from "react";
import { Globe2, User } from "lucide-react";
import { getSupabaseClient } from "../../accounts/supabaseClient";
import { getAccountInitials } from "./profileIdentity";
import {
  ACTIVITY_LABEL,
  notifyCuberCardChanged,
  readOwnedCuberCard,
  readPublicCuberCard,
  type CuberActivity,
  type OwnedCuberCard,
  type PublicCuberCard,
} from "./publicCuberCards";

const SHARE_ID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const cardPath = (id: string) => `/u/${id}`;
const limit = (value: string) => Array.from(value).slice(0, 60).join("");

export function ProfileActivityAvatar({
  activity,
  children,
  testId,
}: { activity: CuberActivity; children: ReactNode; testId?: string }) {
  return (
    <div className="v3-profile-activity-avatar">
      <div className="v3-profile-avatar-lg" data-testid={testId}>{children}</div>
      <span className="v3-profile-activity-dot" data-activity={activity} aria-hidden="true" />
    </div>
  );
}

export function ProfileActivityLabel({ activity, own }: { activity: CuberActivity; own?: boolean }) {
  return <span className="v3-profile-activity-label" role="status" data-testid="v3-profile-activity">
    <span className="sr-only">{own ? "Activity on this device: " : "Activity: "}</span>
    {ACTIVITY_LABEL[activity]}
  </span>;
}

export function PublicCuberCardEditor({ accountId }: { accountId: string }) {
  const [open, setOpen] = useState(false);
  const [card, setCard] = useState<OwnedCuberCard | null>(null);
  const [ready, setReady] = useState(false);
  const [name, setName] = useState("");
  const [note, setNote] = useState("");
  const [pending, setPending] = useState(false);
  const [message, setMessage] = useState("");
  const [failure, setFailure] = useState("");

  useEffect(() => {
    if (!open) return;
    let live = true;
    setReady(false);
    setFailure("");
    setMessage("");
    void readOwnedCuberCard(accountId).then((ownCard) => {
      if (!live) return;
      setCard(ownCard);
      setName(ownCard?.display_name ?? "");
      setNote(ownCard?.note_expires_at && Date.parse(ownCard.note_expires_at) > Date.now() ? ownCard.status_note : "");
      setReady(true);
    }).catch(() => {
      if (live) setFailure("Could not load public profile settings. Close and try again.");
    });
    return () => { live = false; };
  }, [accountId, open]);

  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!ready || pending || !name.trim()) return;
    const displayName = name.trim();
    const status = note.trim();
    setPending(true);
    setFailure("");
    setMessage("");
    try {
      const client = await getSupabaseClient();
      const { data, error } = await client.rpc("save_cuber_card", { p_name: displayName, p_note: status });
      if (error || typeof data !== "string") throw error ?? new Error();
      setCard({ share_id: data, display_name: displayName, status_note: status, note_expires_at: null });
      notifyCuberCardChanged();
      setMessage("Public profile updated.");
    } catch {
      setFailure("Could not save your public profile.");
    } finally {
      setPending(false);
    }
  }

  async function unpublish() {
    if (!card || pending) return;
    setPending(true);
    setFailure("");
    setMessage("");
    try {
      const client = await getSupabaseClient();
      const { error } = await client.rpc("unpublish_cuber_card", { p_share_id: card.share_id });
      if (error) throw error;
      setCard(null);
      setNote("");
      notifyCuberCardChanged();
      setMessage("Public link turned off.");
    } catch {
      setFailure("Could not turn off your public link. Try again.");
    } finally {
      setPending(false);
    }
  }

  const href = card ? `#${cardPath(card.share_id)}` : "";
  async function copyLink() {
    try {
      await navigator.clipboard.writeText(new URL(href, location.href).href);
      setMessage("Link copied.");
    } catch {
      setMessage("Open the public profile and copy its address.");
    }
  }

  return (
    <div className="v3-public-card-settings">
      <button type="button" className="v3-pill-btn" aria-expanded={open} aria-controls="v3-public-card-editor" onClick={() => setOpen(!open)}>
        <Globe2 size={13} aria-hidden="true" /> Public profile
      </button>
      {open && (
        <div className="v3-public-card-editor v3-surface-muted" id="v3-public-card-editor">
          <p>Anyone with the link can see this name, your activity dot, and your status. Your private Profile is unchanged.</p>
          {ready && (
            <form onSubmit={save}>
              <label>Public name
                <input className="v3-input" required value={name} onChange={(e) => setName(limit(e.target.value))} placeholder="Your cuber name" />
              </label>
              <label>Public status <small>Optional · 24 hours</small>
                <input className="v3-input" value={note} onChange={(e) => setNote(limit(e.target.value))} placeholder="Chasing sub-15 🧩" />
              </label>
              <div className="v3-public-card-controls">
                <button className="v3-pill-btn" type="submit" disabled={pending || !name.trim()}>{card ? "Save changes" : "Publish profile"}</button>
                {card && (
                  <>
                    <a className="v3-link-btn" href={href}>View public profile</a>
                    <button className="v3-link-btn" type="button" onClick={() => void copyLink()}>Copy link</button>
                    <button className="v3-link-btn" type="button" disabled={pending} onClick={() => void unpublish()}>Unpublish</button>
                  </>
                )}
              </div>
            </form>
          )}
          {message && <p role="status">{message}</p>}
          {failure && <p role="alert">{failure}</p>}
        </div>
      )}
    </div>
  );
}

export function PublicCuberCardView({ shareId }: { shareId: string }) {
  const [card, setCard] = useState<PublicCuberCard | null | undefined>(undefined);
  const [error, setError] = useState(false);

  useEffect(() => {
    if (!SHARE_ID.test(shareId)) { setCard(null); return; }
    let live = true;
    let pending = false;
    async function refresh() {
      if (pending) return;
      pending = true;
      try {
        const next = await readPublicCuberCard(shareId);
        if (live) { setCard(next); setError(false); }
      } catch {
        if (live) { setCard(null); setError(true); }
      } finally {
        pending = false;
      }
    }
    function wake() { if (!document.hidden) void refresh(); }
    void refresh();
    const interval = setInterval(wake, 30_000);
    document.addEventListener("visibilitychange", wake);
    window.addEventListener("online", wake);
    return () => {
      live = false;
      clearInterval(interval);
      document.removeEventListener("visibilitychange", wake);
      window.removeEventListener("online", wake);
    };
  }, [shareId]);

  return (
    <div className="v3-stage-container v3-public-card-page" data-testid="v3-public-cuber-card">
      {card ? (
        <article className="v3-surface-card v3-profile-hero-card">
          <div className="v3-profile-hero-top">
            <ProfileActivityAvatar activity={card.activity}>
              <span aria-hidden="true">{getAccountInitials(card.display_name) || <User size={24} />}</span>
            </ProfileActivityAvatar>
            <div className="v3-profile-identity-text">
              <h1 data-v3-screen-heading>{card.display_name}</h1>
              <ProfileActivityLabel activity={card.activity} />
              {card.status_note && <p className="v3-profile-bio-preview" data-testid="v3-public-status-note">{card.status_note}</p>}
            </div>
          </div>
        </article>
      ) : card === undefined ? <p role="status">Loading profile…</p> : (
        <h1 data-v3-screen-heading>{error ? "Profile could not load" : "This profile isn’t public"}</h1>
      )}
    </div>
  );
}
