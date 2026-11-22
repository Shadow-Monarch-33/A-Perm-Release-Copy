import type { SolvingSession } from "../../data/sessions";
import { Dialog } from "./Dialog";

export function DeleteSessionDialog({
  session,
  onClose,
  onConfirm,
}: {
  session: SolvingSession | null;
  onClose: () => void;
  onConfirm: (sessionId: string) => void | Promise<void>;
}) {
  return (
    <Dialog
      open={Boolean(session)}
      onClose={onClose}
      ariaLabelledBy="delete-session-title"
    >
      <h2 id="delete-session-title">Delete session?</h2>
      <p>
        {session
          ? `Delete ‘${session.name}’ and its saved solves? This cannot be undone.`
          : ""}
      </p>
      <div className="dialog-actions">
        <button type="button" autoFocus onClick={onClose}>
          Cancel
        </button>
        <button
          type="button"
          className="danger-button"
          onClick={async () => {
            const target = session;
            onClose();
            if (target) {
              await onConfirm(target.id);
            }
          }}
        >
          Delete session
        </button>
      </div>
    </Dialog>
  );
}
