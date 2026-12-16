import { STATUS_COLORS, statusColorStyle } from "./statusColor";
import { ChoiceOption, ChoiceSelect } from "../../components/ui/ChoiceSelect";
import { lazy, Suspense, useEffect, useId, useLayoutEffect, useRef, useState, type FormEvent, type ReactNode } from "react";
import { Check, ChevronDown, Copy, ExternalLink, Globe2, LockKeyhole, MessageCirclePlus, Pencil, RotateCcw, SmilePlus, Trash2, User, X } from "lucide-react";
import { getSupabaseClient } from "../../accounts/supabaseClient";
import { getAccountInitials } from "./profileIdentity";
import { CubingStatusSticker } from "./CubingStatusSticker";
import { getCubingStatusEmoji } from "./cubingStatusEmoji";
import { splitStatusNote } from "./profileStatusEmoji";
import {
  ACTIVITY_LABEL,
  ACTIVITY_MODES,
  notifyCuberStatusChanged,
  readOwnedStatusNote,
  type CuberActivityPreference,
  notifyCuberCardChanged,
  readOwnedCuberCard,
  readPublicCuberCard,
  type CuberActivity,
  type OwnedCuberCard,
  type PublicCuberCard,
} from "./publicCuberCards";

import "./profileIdentityCard.css";

const StatusEmojiPicker = lazy(() => import("./ProfileEmojiPicker"));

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
  noteColor,
  noteTestId,
  reserveNoteSpace,
  photoEdit,
  onStatus,
  showActivityDot = true,
}: {
  activity: CuberActivity; children: ReactNode; testId?: string; note?: string; noteColor?: string | null; noteTestId?: string;
  reserveNoteSpace?: boolean; photoEdit?: { onClick: () => void; disabled: boolean };
  onStatus?: () => void; showActivityDot?: boolean;
}) {
  const avatar = <>
    <span className="v3-profile-avatar-lg" data-testid={testId}>{children}</span>
    {showActivityDot && <span className="v3-profile-activity-dot" data-activity={activity} aria-hidden="true" />}
  </>;
  const { emoji, message } = splitStatusNote(note ?? "");
  const cubing = getCubingStatusEmoji(emoji);
  const content = message || (cubing ? <CubingStatusSticker value={emoji} /> : emoji);
  const noteCopy = note && <>
    {emoji && message && <span className="v3-profile-note-sticker"><CubingStatusSticker value={emoji} /></span>}
    <span className="v3-profile-note-copy">
      <span className="v3-profile-note-text" aria-hidden="true">{content}</span>
      <span className="v3-profile-note-full">{content}</span>
    </span>
  </>;
  return (
    <div className="v3-profile-avatar-stack">
      {(note || onStatus || reserveNoteSpace) && (
        <div className="v3-profile-note-slot">
          {note ? onStatus ? (
            <button type="button" className="v3-profile-note-bubble v3-profile-note-action" data-testid={noteTestId} style={statusColorStyle(noteColor)}
              aria-label={`Edit status: ${cubing ? [cubing.label, message].filter(Boolean).join(", ") : note}`} onClick={onStatus}>{noteCopy}</button>
          ) : (
            <p className="v3-profile-note-bubble" data-testid={noteTestId} style={statusColorStyle(noteColor)} tabIndex={0}>
              {noteCopy}
            </p>
          ) : onStatus && (
            <button type="button" className="v3-profile-note-bubble v3-profile-note-action is-empty" onClick={onStatus}>
              <MessageCirclePlus size={13} aria-hidden="true" /> Add status
            </button>
          )}
        </div>
      )}
      <div className="v3-profile-photo-wrap">
        {photoEdit ? (
          <button type="button" className="v3-profile-activity-avatar v3-profile-photo-edit"
            disabled={photoEdit.disabled} onClick={photoEdit.onClick}
            data-testid="v3-profile-avatar-upload-btn" aria-label="Edit profile photo" aria-haspopup="dialog">
            {avatar}
            <span className="v3-profile-photo-pencil" aria-hidden="true"><Pencil size={17} /></span>
          </button>
        ) : <div className="v3-profile-activity-avatar">{avatar}</div>}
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

export function ProfileDialog({ title, onClose, children }: { title: string; onClose: () => void; children: ReactNode }) {
  const ref = useRef<HTMLDialogElement>(null);
  const heading = useId();
  useEffect(() => {
    const dialog = ref.current;
    if (dialog && !dialog.open) dialog.showModal();
    return () => { if (dialog?.open) dialog.close(); };
  }, []);
  function dismiss() {
    // Close before React unmounts the dialog so the browser can restore focus.
    ref.current?.close();
    onClose();
  }
  return (
    <dialog ref={ref} className="v3-profile-dialog" aria-labelledby={heading}
      onCancel={(event) => { event.preventDefault(); dismiss(); }}
      onClick={(event) => { if (event.target === event.currentTarget) dismiss(); }}>
      <div className="v3-profile-dialog-inner">
        <header>
          <h2 id={heading}>{title}</h2>
          <button type="button" className="v3-profile-dialog-close" aria-label="Close" onClick={dismiss}><X size={18} /></button>
        </header>
        {children}
      </div>
    </dialog>
  );
}

export function CuberStatusEditor({ accountId, onClose, avatar, activity }: {
  accountId: string; onClose: () => void; avatar: ReactNode; activity: CuberActivity;
}) {
  const [ready, setReady] = useState(false);
  const [hasNote, setHasNote] = useState(false);
  const [message, setMessage] = useState("");
  const [color, setColor] = useState("");
  const [emoji, setEmoji] = useState("");
  const [showEmoji, setShowEmoji] = useState(false);
  const pickerId = useId();
  const pickerToggle = useRef<HTMLButtonElement>(null);
  const pickerPanel = useRef<HTMLDivElement>(null);
  const messageInput = useRef<HTMLInputElement>(null);
  const [duration, setDuration] = useState(String(DEFAULT_NOTE_DURATION));
  const [customAmount, setCustomAmount] = useState("");
  const [customUnit, setCustomUnit] = useState<NoteUnit>("hours");
  const [pending, setPending] = useState(false);
  const [error, setError] = useState("");
  const composed = [emoji, message.trim()].filter(Boolean).join(" ");
  const length = Array.from(composed).length;
  const minutes = duration === "custom" ? Number(customAmount) * NOTE_UNITS[customUnit] : Number(duration);
  const valid = Number.isInteger(minutes) && minutes >= 1 && minutes <= 43200;

  useEffect(() => {
    let live = true;
    void readOwnedStatusNote(accountId).then((record) => {
      if (!live) return;
      if (record && Date.parse(record.note_expires_at) > Date.now()) {
        const savedNote = splitStatusNote(record.status_note);
        setHasNote(true);
        setEmoji(savedNote.emoji);
        setMessage(savedNote.message);
        setColor(record.status_color ?? "");
        const saved = record.note_duration_minutes;
        const preset = NOTE_DURATIONS.some(([value]) => value === saved);
        setDuration(preset ? String(saved) : "custom");
        setCustomAmount(preset ? "" : String(saved));
        setCustomUnit(preset ? "hours" : "minutes");
      }
      setReady(true);
    }).catch(() => { if (live) setError("Could not load your status. Close and try again."); });
    return () => { live = false; };
  }, [accountId]);

  async function save(clear: boolean) {
    if (!ready || pending || (!clear && (!valid || !length || length > 60))) return;
    setPending(true);
    setError("");
    try {
      const client = await getSupabaseClient();
      const args = { p_owner_id: accountId, p_note: clear ? "" : composed,
        p_duration_minutes: clear ? DEFAULT_NOTE_DURATION : minutes };
      let { error: failure } = await client.rpc("set_cuber_status_note", {
        ...args, p_status_color: clear ? null : color || null,
      });
      if (failure?.code === "PGRST202" && !color) {
        ({ error: failure } = await client.rpc("set_cuber_status_note", args));
      }
      if (failure) throw failure;
      notifyCuberStatusChanged();
      onClose();
    } catch {
      setError("Could not save your status. Try again.");
    } finally {
      setPending(false);
    }
  }

  // Stay in the modal's top layer, but float relative to the visual viewport
  // rather than increasing the height (and moving the position) of the form.
  useLayoutEffect(() => {
    const panel = pickerPanel.current;
    const toggle = pickerToggle.current;
    if (!showEmoji || !panel || !toggle) return;
    const viewport = window.visualViewport;
    const padding = 8;
    const offset = 7;
    const place = () => {
      const compose = toggle.parentElement?.getBoundingClientRect() ?? toggle.getBoundingClientRect();
      const viewportX = viewport?.offsetLeft ?? 0;
      const viewportY = viewport?.offsetTop ?? 0;
      const viewportWidth = viewport?.width ?? window.innerWidth;
      const viewportHeight = viewport?.height ?? window.innerHeight;
      const width = Math.min(Math.max(compose.width, 246), 384, viewportWidth - padding * 2);
      const removeRow = panel.querySelector(".v3-profile-emoji-remove");
      const removeHeight = removeRow ? removeRow.getBoundingClientRect().height + 7 : 0;
      const desired = Math.min(320, Math.max(228, viewportHeight * .46));
      const above = compose.top - offset - (viewportY + padding) - removeHeight;
      const below = viewportY + viewportHeight - padding - compose.bottom - offset - removeHeight;
      const useAbove = above >= Math.min(228, desired) || above >= below;
      const height = Math.min(desired, Math.max(160, useAbove ? above : below), viewportHeight - padding * 2 - removeHeight);
      const maxLeft = viewportX + viewportWidth - padding - width;

      const preferredTop = useAbove ? compose.top - height - removeHeight - offset : compose.bottom + offset;
      const top = Math.max(viewportY + padding, Math.min(preferredTop, viewportY + viewportHeight - padding - height - removeHeight));
      panel.style.left = `${Math.max(viewportX + padding, Math.min(compose.left, maxLeft))}px`;
      panel.style.top = `${top}px`;
      panel.style.width = `${width}px`;
      panel.style.setProperty("--status-picker-height", `${height}px`);
    };
    const outside = (event: PointerEvent) => {
      if (event.target instanceof Node && !panel.contains(event.target) && !toggle.contains(event.target)) {
        setShowEmoji(false);
      }
    };
    place();
    const observer = new ResizeObserver(place);
    if (toggle.parentElement) observer.observe(toggle.parentElement);
    viewport?.addEventListener("resize", place);
    viewport?.addEventListener("scroll", place);
    window.addEventListener("resize", place);
    window.addEventListener("scroll", place, true);
    document.addEventListener("pointerdown", outside, true);
    return () => {
      observer.disconnect();
      viewport?.removeEventListener("resize", place);
      viewport?.removeEventListener("scroll", place);
      window.removeEventListener("resize", place);
      window.removeEventListener("scroll", place, true);
      document.removeEventListener("pointerdown", outside, true);
    };
  }, [showEmoji, emoji]);

  function dismissEmojiPicker() {
    setShowEmoji(false);
    pickerToggle.current?.focus();
  }

  return (
    <ProfileDialog title={hasNote ? "Edit status" : "Set a custom status"} onClose={onClose}>
      <form className="v3-profile-dialog-form"
        onKeyDownCapture={(event) => {
          if (!showEmoji || event.key !== "Escape") return;
          event.preventDefault();
          event.stopPropagation();
          dismissEmojiPicker();
        }}
        onSubmit={(event) => {
          event.preventDefault();
          if (!pickerPanel.current?.contains(document.activeElement)) void save(false);
        }}>
        <div className="v3-profile-note-compose">
          <button ref={pickerToggle} className="v3-pill-btn" type="button" aria-label="Choose emoji" aria-expanded={showEmoji}
            aria-controls={showEmoji ? pickerId : undefined} disabled={!ready}
            onClick={() => setShowEmoji(!showEmoji)}>{emoji ? <CubingStatusSticker value={emoji} /> : <SmilePlus size={17} aria-hidden="true" />}</button>
          <label><span className="sr-only">Status text</span>
            <input ref={messageInput} className="v3-input" autoFocus disabled={!ready} value={message}
              onChange={(event) => setMessage(limit(event.target.value))} placeholder="What are you up to?" />
          </label>
        </div>
        {showEmoji && <div className="v3-profile-emoji-picker" ref={pickerPanel} id={pickerId} role="group" aria-label="Status emoji">
          <Suspense fallback={<p className="v3-profile-dialog-hint" role="status">Loading emoji…</p>}>
            <StatusEmojiPicker onClose={dismissEmojiPicker} onSelect={(choice) => {
              setEmoji(choice);
              setShowEmoji(false);
              messageInput.current?.focus();
            }} />
          </Suspense>
          {emoji && <button className="v3-profile-emoji-remove" type="button" onClick={() => {
            setEmoji("");
            dismissEmojiPicker();
          }}>Remove emoji</button>}
        </div>}
        <small className="v3-profile-dialog-hint">{length}/60 · Shown to link visitors only if you publish your profile.</small>
        <fieldset className="v3-status-colors" disabled={!ready || pending}>
          <legend>Status background</legend>
          {([["", "Default"], ...STATUS_COLORS] as const).map(([id, label]) => (
            <label key={id} className="v3-status-color" title={label}>
              <input type="radio" name="status-color" aria-label={label} checked={color === id} onChange={() => setColor(id)} />
              <span aria-hidden="true" style={statusColorStyle(id)}>{!id && <RotateCcw size={16} />}</span>
            </label>
          ))}
        </fieldset>
        <div className="v3-owner-identity-card v3-status-preview" role="group" aria-label="Status preview">
          <span className="v3-status-preview-label" aria-hidden="true">Preview</span>
          <ProfileActivityAvatar activity={activity} showActivityDot={false}
            note={composed || "Your status"} noteColor={color} noteTestId="v3-draft-status-note">
            {avatar}
          </ProfileActivityAvatar>
        </div>
        <div className="v3-public-note-duration">
          <label>Clear after
            <ChoiceSelect aria-label="Clear after" className="v3-input" value={duration} disabled={!ready} onValueChange={(value) => setDuration(value)}>
              {NOTE_DURATIONS.map(([value, label]) => <ChoiceOption key={value} value={value}>{label}</ChoiceOption>)}
              <ChoiceOption value="custom">Custom</ChoiceOption>
            </ChoiceSelect>
          </label>
          {duration === "custom" && <>
            <label>Amount
              <input className="v3-input" type="number" min="1" max={Math.floor(43200 / NOTE_UNITS[customUnit])}
                value={customAmount} onChange={(event) => setCustomAmount(event.target.value)} required />
            </label>
            <label>Unit
              <ChoiceSelect aria-label="Unit" className="v3-input" value={customUnit} onValueChange={(value) => setCustomUnit(value as NoteUnit)}>
                <ChoiceOption value="minutes">Minutes</ChoiceOption><ChoiceOption value="hours">Hours</ChoiceOption><ChoiceOption value="days">Days</ChoiceOption>
              </ChoiceSelect>
            </label>
          </>}
        </div>
        {error && <p className="v3-inline-error" role="alert">{error}</p>}
        <footer>
          {hasNote && <button className="v3-pill-btn is-danger" type="button" disabled={pending} onClick={() => void save(true)}>
            <Trash2 size={14} aria-hidden="true" /> Clear status
          </button>}
          <button className="v3-btn-primary" type="submit" disabled={!ready || pending || !valid || !length || length > 60}>Save status</button>
        </footer>
      </form>
    </ProfileDialog>
  );
}

const MODE_HINT = {
  automatic: "Follow your activity", online: "Available", idle: "Taking a break", away: "Away for now",
  dnd: "Busy", invisible: "Appear offline to others",
};

export function CuberPresenceMenu({
  preference, activity, onStatus, note,
}: {
  preference: CuberActivityPreference; activity: CuberActivity; onStatus: () => void; note: string;
}) {
  const [open, setOpen] = useState(false);
  const menu = useRef<HTMLDivElement>(null);
  const trigger = useRef<HTMLButtonElement>(null);
  const group = useId();
  const current = preference.mode === "invisible" ? "invisible" : activity;
  useEffect(() => {
    if (!open) return;
    const outside = (event: PointerEvent) => {
      if (!menu.current?.contains(event.target as Node)) setOpen(false);
    };
    menu.current?.querySelector<HTMLButtonElement>('[aria-pressed="true"]')?.focus();
    window.addEventListener("pointerdown", outside);
    return () => window.removeEventListener("pointerdown", outside);
  }, [open]);
  return (
    <div ref={menu} className="v3-presence-menu" onBlur={(event) => {
      if (!event.currentTarget.contains(event.relatedTarget)) setOpen(false);
    }} onKeyDown={(event) => {
      if (!open) return;
      if (event.key === "Escape") { event.stopPropagation(); setOpen(false); trigger.current?.focus(); }
      if (event.key === "ArrowDown" || event.key === "ArrowUp") {
        event.preventDefault();
        const choices = Array.from(menu.current?.querySelectorAll<HTMLButtonElement>(".v3-presence-popover button:not(:disabled)") ?? []);
        const selected = choices.indexOf(document.activeElement as HTMLButtonElement);
        const step = event.key === "ArrowDown" ? 1 : -1;
        choices[(selected + step + choices.length) % choices.length]?.focus();
      }
    }}>
      <button type="button" ref={trigger} className="v3-presence-trigger"
        data-testid="v3-profile-activity-trigger" aria-label={`Change activity, currently ${ACTIVITY_LABEL[current]}`}
        aria-expanded={open} aria-controls={open ? group : undefined} onClick={() => setOpen(!open)}>
        <span className="v3-presence-mark" data-mode={current} aria-hidden="true" />
        <span>{ACTIVITY_LABEL[current]}</span>
        <ChevronDown size={12} aria-hidden="true" />
      </button>
      <span className="sr-only" role="status" data-testid="v3-profile-activity">{ACTIVITY_LABEL[current]}</span>
      {open && <div className="v3-presence-popover" id={group} role="group" aria-label="Choose activity">
        {ACTIVITY_MODES.filter((mode) => mode !== "dnd").map((mode) => (
          <button type="button" key={mode} aria-pressed={preference.mode === mode} disabled={preference.pending}
            onClick={async () => { if (await preference.setMode(mode)) { setOpen(false); trigger.current?.focus(); } }}>
            <span className="v3-presence-mark" data-mode={mode} aria-hidden="true" />
            <span>{ACTIVITY_LABEL[mode]}<small>{mode === "automatic" && preference.mode === "automatic"
              ? `Currently ${ACTIVITY_LABEL[activity].toLowerCase()}` : MODE_HINT[mode]}</small></span>
            {preference.mode === mode && <Check size={14} aria-hidden="true" />}
          </button>
        ))}
        <button type="button" className="v3-presence-edit-status" onClick={() => {
          setOpen(false); trigger.current?.focus(); onStatus();
        }}>
          <MessageCirclePlus size={14} aria-hidden="true" /><span>{note ? "Edit custom status" : "Set custom status"}</span>
        </button>
      </div>}
    </div>
  );
}

export function PublicCuberCardEditor({ accountId, note, activity }: { accountId: string; note: string; activity: CuberActivity }) {
  const [open, setOpen] = useState(false);
  const [card, setCard] = useState<OwnedCuberCard | null>(null);
  const [ready, setReady] = useState(false);
  const [name, setName] = useState("");
  const [pending, setPending] = useState(false);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const [preview, setPreview] = useState(false);
  const [confirmUnpublish, setConfirmUnpublish] = useState(false);

  useEffect(() => {
    let live = true;
    setReady(false);
    setError("");
    void readOwnedCuberCard(accountId).then((value) => {
      if (!live) return;
      setCard(value);
      setName(value?.display_name ?? "");
      setReady(true);
    }).catch(() => { if (live) setError("Could not load link settings."); });
    return () => { live = false; };
  }, [accountId, open]);

  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (pending || !ready || !name.trim()) return;
    setPending(true);
    setError("");
    setMessage("");
    try {
      const client = await getSupabaseClient();
      const { data, error: failure } = await client.rpc("save_cuber_profile_link", { p_owner_id: accountId, p_name: name.trim() });
      if (failure || typeof data !== "string") throw failure ?? new Error();
      setCard({ share_id: data, display_name: name.trim() });
      notifyCuberCardChanged();
      setMessage(card ? "Public profile updated." : "Public link is on.");
    } catch {
      setError("Could not save public profile. Try again.");
    } finally {
      setPending(false);
    }
  }

  async function unpublish() {
    if (!card || pending) return;
    setPending(true);
    setError("");
    setMessage("");
    try {
      const client = await getSupabaseClient();
      const { error: failure } = await client.rpc("unpublish_cuber_card", { p_share_id: card.share_id });
      if (failure) throw failure;
      setCard(null);
      setConfirmUnpublish(false);
      notifyCuberCardChanged();
      setMessage("Public link turned off.");
    } catch {
      setError("Could not turn off your public link. Try again.");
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
    <>
      <button type="button" className="v3-pill-btn v3-profile-share-button" aria-haspopup="dialog"
        onClick={() => { setMessage(""); setPreview(false); setConfirmUnpublish(false); setOpen(true); }}>
        {card ? <Globe2 size={14} aria-hidden="true" /> : <LockKeyhole size={14} aria-hidden="true" />}
        <span>Profile link</span>
      </button>
      {open && <ProfileDialog title="Public profile" onClose={() => setOpen(false)}>
        <p className="v3-profile-dialog-hint">Share a card with your public name, activity, and current status. Your Social privacy settings still apply. This link never includes your photo, email, or solves.</p>
        <form className="v3-profile-dialog-form" onSubmit={save}>
          <label>Public name
            <input className="v3-input" value={name} disabled={!ready || pending} required
              onChange={(event) => setName(limit(event.target.value))} placeholder="Your cuber name" />
          </label>
          {preview && <div className="v3-profile-sharing-preview" aria-label="Public card preview">
            <ProfileActivityAvatar activity={activity} note={note}>
              <span aria-hidden="true">{getAccountInitials(name.trim() || "Cuber")}</span>
            </ProfileActivityAvatar>
            <div><strong>{name.trim() || "Your public name"}</strong><p>{ACTIVITY_LABEL[activity]}</p></div>
          </div>}
          {confirmUnpublish ? (
            <div className="v3-profile-unpublish-confirm">
              <p>Turn this link off? Your status stays on your own profile.</p>
              <button className="v3-pill-btn" type="button" onClick={() => setConfirmUnpublish(false)}>Keep link</button>
              <button className="v3-pill-btn is-danger" type="button" disabled={pending} onClick={() => void unpublish()}>Turn off link</button>
            </div>
          ) : <footer>
            <button className="v3-pill-btn" type="button" aria-expanded={preview} onClick={() => setPreview(!preview)}>{preview ? "Hide preview" : "Preview"}</button>
            <button className="v3-btn-primary" type="submit" disabled={!ready || pending || !name.trim()}>{card ? "Save name" : "Publish profile"}</button>
          </footer>}
        </form>
        {card && !confirmUnpublish && <div className="v3-profile-link-tools">
          <button className="v3-link-btn" type="button" onClick={() => void copyLink()}><Copy size={14} /> Copy link</button>
          <a className="v3-link-btn" href={href} target="_blank" rel="noreferrer"><ExternalLink size={14} /> View public profile</a>
          <button className="v3-link-btn" type="button" onClick={() => setConfirmUnpublish(true)}>Unpublish</button>
        </div>}
        {message && <p className="v3-profile-dialog-hint" role="status">{message}</p>}
        {error && <p className="v3-inline-error" role="alert">{error}</p>}
      </ProfileDialog>}
    </>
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
            <ProfileActivityAvatar activity={card.activity} note={card.status_note} noteColor={card.status_color} noteTestId="v3-public-status-note" reserveNoteSpace>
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
