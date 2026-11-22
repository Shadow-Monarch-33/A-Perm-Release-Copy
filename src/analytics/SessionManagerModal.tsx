import { useEffect, useState } from "react";
import { Archive, ArchiveRestore, Check, Pencil, Plus, Trash2, X } from "lucide-react";
import { getPuzzle, type EventId } from "../core/events";
import type { SolvingSession } from "../data/sessions";
import { defaultSessionId, type Solve } from "../data/solves";
import { Dialog } from "../components/ui/Dialog";
import { DeleteSessionDialog } from "../components/ui/DeleteSessionDialog";

export function SessionManagerModal({
  open,
  close,
  eventId,
  sessions,
  activeSessionId,
  solves,
  onSelect,
  onCreate,
  onRename,
  onArchive,
  onRestore,
  onDelete,
}: {
  open: boolean;
  close: () => void;
  eventId: EventId;
  sessions: SolvingSession[];
  activeSessionId: string;
  solves: readonly Solve[];
  onSelect: (id: string) => void;
  onCreate: (name: string) => void;
  onRename: (id: string, name: string) => void;
  onArchive: (id: string) => void;
  onRestore: (id: string) => void;
  onDelete?: (id: string) => void | Promise<void>;
}) {
  const [newName, setNewName] = useState("");
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editingName, setEditingName] = useState("");
  const [deleteTarget, setDeleteTarget] = useState<SolvingSession | null>(null);

  useEffect(() => {
    if (!open) {
      setEditingId(null);
      setNewName("");
      setDeleteTarget(null);
    }
  }, [open]);

  const puzzle = getPuzzle(eventId);
  const activeSessions = sessions.filter((s) => !s.archived);
  const archivedSessions = sessions.filter((s) => s.archived);

  const countFor = (id: string) =>
    solves.filter(
      (s) =>
        (s.eventId ?? "333") === eventId &&
        (s.sessionId ?? defaultSessionId(eventId)) === id,
    ).length;

  return (
    <Dialog
      open={open}
      onClose={close}
      className="session-manager-dialog"
      ariaLabelledBy="session-manager-title"
    >
      <div className="session-manager-header">
        <div>
          <h2 id="session-manager-title">{puzzle.name} Sessions</h2>
          <p className="session-manager-sub">
            Archiving hides a session from the Timer without deleting solves.
          </p>
        </div>
        <button
          type="button"
          autoFocus
          className="icon-button"
          onClick={close}
          aria-label="Close session manager"
        >
          <X size={18} />
        </button>
      </div>

      <form
        className="session-create-form"
        onSubmit={(e) => {
          e.preventDefault();
          if (!newName.trim()) return;
          onCreate(newName.trim());
          setNewName("");
        }}
      >
        <input
          type="text"
          className="session-name-input"
          placeholder={`New ${puzzle.shortName} session name…`}
          aria-label="New session name"
          maxLength={48}
          value={newName}
          onChange={(e) => setNewName(e.target.value)}
        />
        <button
          type="submit"
          className="session-create-btn"
          disabled={!newName.trim()}
        >
          <Plus size={14} />
          <span>Create</span>
        </button>
      </form>

      <div className="session-manager-list">
        {activeSessions.map((session) => {
          const isSelected = session.id === activeSessionId;
          const count = countFor(session.id);
          return (
            <div
              key={session.id}
              className={`session-row ${isSelected ? "selected" : ""}`}
            >
              {editingId === session.id ? (
                <form
                  className="session-rename-form"
                  onSubmit={(e) => {
                    e.preventDefault();
                    if (editingName.trim()) onRename(session.id, editingName.trim());
                    setEditingId(null);
                  }}
                >
                  <input
                    type="text"
                    className="session-name-input"
                    aria-label="Rename session"
                    maxLength={48}
                    value={editingName}
                    onChange={(e) => setEditingName(e.target.value)}
                    autoFocus
                  />
                  <button type="submit" className="text-button">
                    Save
                  </button>
                  <button
                    type="button"
                    className="text-button"
                    onClick={() => setEditingId(null)}
                  >
                    Cancel
                  </button>
                </form>
              ) : (
                <>
                  <button
                    type="button"
                    className="session-select-btn"
                    onClick={() => onSelect(session.id)}
                  >
                    <span className="session-row-name">{session.name}</span>
                    <span className="session-row-count">
                      {count} {count === 1 ? "solve" : "solves"}
                    </span>
                    {isSelected && <Check size={15} className="puzzle-option-check" />}
                  </button>
                  <div className="session-row-actions">
                    <button
                      type="button"
                      className="icon-button"
                      aria-label={`Rename ${session.name}`}
                      onClick={() => {
                        setEditingId(session.id);
                        setEditingName(session.name);
                      }}
                    >
                      <Pencil size={13} />
                    </button>
                    <button
                      type="button"
                      className="icon-button"
                      disabled={activeSessions.length <= 1}
                      aria-label={`Archive ${session.name}`}
                      onClick={() => onArchive(session.id)}
                    >
                      <Archive size={13} />
                    </button>
                    {onDelete && (
                      <button
                        type="button"
                        className="icon-button delete"
                        disabled={activeSessions.length <= 1}
                        aria-label={`Delete ${session.name}`}
                        onClick={() => setDeleteTarget(session)}
                      >
                        <Trash2 size={13} />
                      </button>
                    )}
                  </div>
                </>
              )}
            </div>
          );
        })}
      </div>

      {archivedSessions.length > 0 && (
        <div className="session-archived-group">
          <h3 className="puzzle-group-title">Archived</h3>
          <div className="session-manager-list">
            {archivedSessions.map((session) => (
              <div key={session.id} className="session-row archived">
                <div className="session-archived-info">
                  <span className="session-row-name">{session.name}</span>
                  <span className="session-row-count">
                    {countFor(session.id)} solves
                  </span>
                </div>
                <div className="session-row-actions">
                  <button
                    type="button"
                    className="text-button"
                    aria-label={`Restore ${session.name}`}
                    onClick={() => onRestore(session.id)}
                  >
                    <ArchiveRestore size={14} />
                    <span>Restore</span>
                  </button>
                  {onDelete && (
                    <button
                      type="button"
                      className="icon-button delete"
                      aria-label={`Delete ${session.name}`}
                      onClick={() => setDeleteTarget(session)}
                    >
                      <Trash2 size={13} />
                    </button>
                  )}
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {onDelete && (
        <DeleteSessionDialog
          session={deleteTarget}
          onClose={() => setDeleteTarget(null)}
          onConfirm={onDelete}
        />
      )}
    </Dialog>
  );
}
