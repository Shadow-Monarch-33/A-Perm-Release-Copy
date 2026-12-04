import { useEffect, useState, type FormEvent, type ReactNode } from "react";
import { ChevronDown, Globe2, User } from "lucide-react";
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

import "./profileIdentityCard.css";

const SHARE_ID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const cardPath = (id: string) => `/u/${id}`;
const limit = (value: string) => Array.from(value).slice(0, 60).join("");
const NOTE_DURATIONS = [
  [60, "1 hour"], [180, "3 hours"], [480, "8 hours"], [1440, "24 hours"], [4320, "3 days"],
] as const;
const NOTE_UNITS = { minutes: 1, hours: 60, days: 1440 } as const;
type NoteUnit = keyof typeof NOTE_UNITS;
const DEFAULT_NOTE_DURATION = 1440;

export function ProfileActivityAvatar({
  activity,
  children,
  testId,
  note,
  noteTestId,
}: { activity: CuberActivity; children: ReactNode; testId?: string; note?: string; noteTestId?: string }) {
  return (
    <div className="v3-profile-avatar-stack">
      {note && <p className="v3-profile-note-bubble" data-testid={noteTestId}>{note}</p>}
      <div className="v3-profile-activity-avatar">
        <div className="v3-profile-avatar-lg" data-testid={testId}>{children}</div>
        <span className="v3-profile-activity-dot" data-activity={activity} aria-hidden="true" />
      </div>
    </div>
  );
}

export function ProfileActivityLabel({ activity, own }: { activity: CuberActivity; own?: boolean }) {
  return <span className="v3-profile-activity-label" role="status" data-testid="v3-profile-activity">
    <span className="sr-only">{own ? "Current activity: " : "Activity: "}</span>
    {ACTIVITY_LABEL[activity]}
  </span>;
}

export function PublicCuberCardEditor({ accountId }: { accountId: string }) {
  const [open, setOpen] = useState(false);
  const [card, setCard] = useState<OwnedCuberCard | null>(null);
  const [ready, setReady] = useState(false);
  const [name, setName] = useState("");
  const [note, setNote] = useState("");
  const [duration, setDuration] = useState(String(DEFAULT_NOTE_DURATION));
  const [customAmount, setCustomAmount] = useState("");
  const [customUnit, setCustomUnit] = useState<NoteUnit>("hours");
  const minutes = duration === "custom" ? Number(customAmount) * NOTE_UNITS[customUnit] : Number(duration);
  const validDuration = Number.isInteger(minutes) && minutes >= 1 && minutes <= 43200;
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
      const savedDuration = ownCard?.note_duration_minutes ?? DEFAULT_NOTE_DURATION;
      const preset = NOTE_DURATIONS.some(([value]) => value === savedDuration);
      setDuration(preset ? String(savedDuration) : "custom");
      setCustomAmount(preset ? "" : String(savedDuration));
      setCustomUnit(preset ? "hours" : "minutes");
      setReady(true);
    }).catch(() => {
      if (live) setFailure("Could not load public profile settings. Close and try again.");
    });
    return () => { live = false; };
  }, [accountId, open]);

  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!ready || pending || !name.trim() || (note.trim() && !validDuration)) return;
    const displayName = name.trim();
    const status = note.trim();
    setPending(true);
    setFailure("");
    setMessage("");
    try {
      const client = await getSupabaseClient();
      const chosenDuration = validDuration ? minutes : DEFAULT_NOTE_DURATION;
      const { data, error } = await client.rpc("save_cuber_card_with_duration", {
        p_name: displayName, p_note: status, p_duration_minutes: chosenDuration,
      });
      if (error || typeof data !== "string") throw error ?? new Error();
      setCard({ share_id: data, display_name: displayName, status_note: status, note_expires_at: null, note_duration_minutes: chosenDuration });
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
      <button type="button" className="v3-owner-share-toggle" aria-label="Public profile" aria-expanded={open} aria-controls="v3-public-card-editor" onClick={() => setOpen(!open)}>
        <Globe2 size={15} aria-hidden="true" />
        <span>Public profile</span>
        <small>Link sharing</small>
        <ChevronDown size={15} aria-hidden="true" />
      </button>
      {open && (
        <div className="v3-public-card-editor v3-surface-muted" id="v3-public-card-editor">
          <p>Anyone with the link can see your public name, activity, and unexpired note.</p>
          {ready && (
            <form onSubmit={save}>
              <label>Public name
                <input className="v3-input" required value={name} onChange={(e) => setName(limit(e.target.value))} placeholder="Your cuber name" />
              </label>
              <label>Public status <small>Optional</small>
                <input className="v3-input" value={note} onChange={(e) => setNote(limit(e.target.value))} placeholder="Chasing sub-15 🧩" />
              </label>
              {note.trim() && (
                <div className="v3-public-note-duration">
                  <label>Note duration
                    <select className="v3-input" value={duration} onChange={(e) => setDuration(e.target.value)}>
                      {NOTE_DURATIONS.map(([value, label]) => <option key={value} value={value}>{label}</option>)}
                      <option value="custom">Custom</option>
                    </select>
                  </label>
                  {duration === "custom" && (
                    <>
                      <label>Amount
                        <input className="v3-input" type="number" min="1" max={43200 / NOTE_UNITS[customUnit]} step="1"
                          value={customAmount} onChange={(e) => setCustomAmount(e.target.value)} required />
                      </label>
                      <label>Unit
                        <select className="v3-input" value={customUnit} onChange={(e) => setCustomUnit(e.target.value as NoteUnit)}>
                          <option value="minutes">Minutes</option>
                          <option value="hours">Hours</option>
                          <option value="days">Days</option>
                        </select>
                      </label>
                    </>
                  )}
                </div>
              )}
              <div className="v3-public-card-controls">
                <button className="v3-pill-btn" type="submit" disabled={pending || !name.trim() || (Boolean(note.trim()) && !validDuration)}>{card ? "Save changes" : "Publish profile"}</button>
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
            <ProfileActivityAvatar activity={card.activity} note={card.status_note} noteTestId="v3-public-status-note">
              <span aria-hidden="true">{getAccountInitials(card.display_name) || <User size={24} />}</span>
            </ProfileActivityAvatar>
            <div className="v3-profile-identity-text">
              <h1 data-v3-screen-heading>{card.display_name}</h1>
              <ProfileActivityLabel activity={card.activity} />
            </div>
          </div>
        </article>
      ) : card === undefined ? <p role="status">Loading profile…</p> : (
        <h1 data-v3-screen-heading>{error ? "Profile could not load" : "This profile isn’t public"}</h1>
      )}
    </div>
  );
}
