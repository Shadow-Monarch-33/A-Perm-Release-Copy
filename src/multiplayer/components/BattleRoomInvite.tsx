import { useEffect, useId, useRef, useState } from "react";
import { Check, Copy, UserPlus, X } from "lucide-react";
import { useOptionalAccount } from "../../accounts/AccountProvider";
import { socialApi, type Person } from "../../v3/social/socialApi";
import { roomInvitationAvailable, sendRoomInvitation } from "../roomInvitation";
import type { RoomCredentials } from "../types";
import "./battleRoomInvite.css";

const pageSize = 20;

export function BattleRoomInvite({ room, allowFriends, copied, onCopy }: {
  room: RoomCredentials;
  allowFriends: boolean;
  copied: boolean;
  onCopy: () => void;
}) {
  const scope = useOptionalAccount()?.scope;
  const actor = scope?.kind === "account" ? scope.accountId : undefined;
  const [open, setOpen] = useState(false);
  const canInvite = Boolean(allowFriends && actor && roomInvitationAvailable);
  return <>
    <button type="button" className="battle-icon-btn" data-testid={canInvite ? "mp-invite-btn" : "mp-copy-invite"}
      aria-label={canInvite ? "Invite a friend" : copied ? "Invite link copied" : "Copy invite link"}
      aria-haspopup={canInvite ? "dialog" : undefined}
      onClick={() => canInvite ? setOpen(true) : onCopy()}>
      {canInvite ? <UserPlus size={14} aria-hidden="true" />
        : copied ? <Check size={14} aria-hidden="true" /> : <Copy size={14} aria-hidden="true" />}
      <span>{canInvite ? "Invite" : copied ? "Copied" : "Invite"}</span>
    </button>
    {open && canInvite && actor && (
      <InviteDialog key={`${actor}:${room.roomCode}`} room={room} actor={actor} copied={copied}
        onClose={() => setOpen(false)} onCopy={onCopy} />
    )}
  </>;
}

function InviteDialog({ room, actor, copied, onClose, onCopy }: {
  room: RoomCredentials;
  actor: string;
  copied: boolean;
  onClose: () => void;
  onCopy: () => void;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  const title = useId();
  const [page, setPage] = useState(0);
  const [retry, setRetry] = useState(0);
  const [result, setResult] = useState<{ rows: Person[]; next: boolean } | null>(null);
  const [loadFailed, setLoadFailed] = useState(false);
  const [sending, setSending] = useState<string | null>(null);
  const [sent, setSent] = useState<string[]>([]);
  const [sendError, setSendError] = useState("");
  useEffect(() => {
    const node = dialog.current;
    node?.showModal();
    return () => node?.close();
  }, []);
  useEffect(() => {
    let active = true;
    setResult(null);
    setLoadFailed(false);
    void socialApi.people("friends", "", page * pageSize).then(rows => {
      if (!active) return;
      setResult({
        rows: rows.filter(person => !person.relationship.isSelf &&
          person.relationship.following === "accepted" && person.relationship.followsYou === "accepted"),
        next: rows.length === pageSize,
      });
    }).catch(() => { if (active) setLoadFailed(true); });
    return () => { active = false; };
  }, [actor, page, retry]);
  async function invite(person: Person) {
    if (sending || sent.includes(person.id)) return;
    setSending(person.id);
    setSendError("");
    try {
      await sendRoomInvitation(room, actor, person.id);
      setSent(ids => [...ids, person.id]);
    } catch (error) {
      setSendError(error instanceof Error ? error.message : "Couldn’t send the invite.");
    } finally {
      setSending(null);
    }
  }
  return <dialog ref={dialog} className="battle-invite-dialog" aria-labelledby={title}
    onCancel={event => { event.preventDefault(); onClose(); }}>
    <header className="battle-invite-head">
      <div><h2 id={title}>Invite to Battle</h2><p>Room {room.roomCode} · Mutual friends</p></div>
      <button type="button" className="battle-icon-btn" aria-label="Close invitations" onClick={onClose}>
        <X size={18} aria-hidden="true" />
      </button>
    </header>
    <div className="battle-invite-scroll">
      {loadFailed ? <div role="alert">Couldn’t load friends. <button type="button" className="battle-icon-btn" onClick={() => setRetry(value => value + 1)}>Retry</button></div>
        : !result ? <p role="status">Loading friends…</p>
        : result.rows.length === 0 ? <p>No mutual friends {page ? "on this page." : "yet."}</p>
        : <ul className="battle-invite-list">
          {result.rows.map(person => <li key={person.id}>
            <span><strong>{person.displayName}</strong><small>@{person.username ?? person.handle}</small></span>
            <button type="button" className="battle-icon-btn" disabled={Boolean(sending) || sent.includes(person.id)}
              aria-label={sent.includes(person.id) ? `Sent to ${person.displayName}` : `Invite ${person.displayName}`}
              onClick={() => void invite(person)}>
              {sent.includes(person.id) ? "Sent" : sending === person.id ? "Sending…" : "Invite"}
            </button>
          </li>)}
        </ul>}
      {sendError && <p role="alert">{sendError}</p>}
      {Boolean(page || result?.next) && <nav className="battle-invite-pagination" aria-label="Friend pages">
        <button type="button" className="battle-icon-btn" disabled={page === 0 || Boolean(sending)} onClick={() => setPage(value => value - 1)}>Previous</button>
        <button type="button" className="battle-icon-btn" disabled={!result?.next || Boolean(sending)} onClick={() => setPage(value => value + 1)}>Next</button>
      </nav>}
    </div>
    <footer className="battle-invite-footer">
      <button type="button" className="battle-icon-btn" data-testid="mp-copy-invite" onClick={onCopy}>
        {copied ? <Check size={14} aria-hidden="true" /> : <Copy size={14} aria-hidden="true" />}
        {copied ? "Copied" : "Copy link"}
      </button>
    </footer>
  </dialog>;
}
