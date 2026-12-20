import { useState } from "react";
import { LockKeyhole } from "lucide-react";
import { Inbox } from "./Inbox";
import { LoadState, useInboxSignal } from "./shared";
import { useSocialSession } from "./useSocialSession";
import "./social.css";

export default function NotificationInbox({ viewer, onSignIn, onChanged }: { viewer: string; onSignIn: () => void; onChanged?: () => void }) {
  const {state, retry} = useSocialSession(viewer);
  const [revision, setRevision] = useState(0);
  const refresh = () => setRevision(value => value + 1);

  useInboxSignal(state === "ready" ? viewer : null, refresh, true);

  function afterChange() {
    refresh();
    onChanged?.();
  }

  if (state === "unavailable") return <LoadState error="Can’t reach your inbox right now." retry={retry} />;
  if (state === "checking") return <LoadState retry={retry}>Opening your inbox…</LoadState>;
  if (state === "sign-in") return (
    <div className="soc-state">
      <LockKeyhole size={22} aria-hidden="true" />
      <strong>Sign in again to see your notifications.</strong>
      <button type="button" className="soc-primary" onClick={onSignIn}>Sign in</button>
    </div>
  );
  return <Inbox viewer={viewer} revision={revision} onChanged={afterChange} onSignIn={onSignIn} compact />;
}
