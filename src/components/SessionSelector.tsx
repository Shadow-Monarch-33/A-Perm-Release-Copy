import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  Archive,
  ArchiveRestore,
  Check,
  ChevronDown,
  Layers,
  Pencil,
  Plus,
  Trash2,
  X,
} from "lucide-react";
import { getPuzzle, type EventId } from "../core/events";
import type { SolvingSession } from "../data/sessions";
import { defaultSessionId, type Solve } from "../data/solves";
import { Popover } from "./ui/Popover";
import { DeleteSessionDialog } from "./ui/DeleteSessionDialog";

export function SessionSelector({
  currentEvent,
  sessions,
  activeSessionId,
  solves,
  disabled = false,
  compact = false,
  onSelect,
  onCreate,
  onRename,
  onArchive,
  onRestore,
  onDelete,
  onOpenChange,
}: {
  currentEvent: EventId;
  sessions: SolvingSession[];
  activeSessionId: string;
  solves: readonly Solve[];
  disabled?: boolean;
  compact?: boolean;
  onSelect: (sessionId: string) => void;
  onCreate: (name: string) => void;
  onRename: (sessionId: string, name: string) => void;
  onArchive: (sessionId: string) => void;
  onRestore: (sessionId: string) => void;
  onDelete?: (sessionId: string) => void | Promise<void>;
  onOpenChange?: (open: boolean) => void;
}) {
  const [open, setOpen] = useState(false);
  const [newName, setNewName] = useState("");
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editingName, setEditingName] = useState("");
  const [deleteTarget, setDeleteTarget] = useState<SolvingSession | null>(null);
  const triggerRef = useRef<HTMLButtonElement>(null);

  const setOpenSafe = useCallback(
    (next: boolean) => {
      setOpen(next);
      onOpenChange?.(next);
      if (!next) {
        setEditingId(null);
        setNewName("");
      }
    },
    [onOpenChange],
  );

  useEffect(() => {
    if (disabled && open) setOpenSafe(false);
  }, [disabled, open, setOpenSafe]);

  const activeSessions = useMemo(
    () => sessions.filter((s) => !s.archived),
    [sessions],
  );
  const archivedSessions = useMemo(
    () => sessions.filter((s) => s.archived),
    [sessions],
  );

  const countBySession = useMemo(() => {
    const map = new Map<string, number>();
    for (const s of solves) {
      const ev = s.eventId ?? "333";
      if (ev !== currentEvent) continue;
      const sid = s.sessionId ?? defaultSessionId(ev);
      map.set(sid, (map.get(sid) ?? 0) + 1);
    }
    return map;
  }, [solves, currentEvent]);

  const activeSession =
    activeSessions.find((s) => s.id === activeSessionId) ?? activeSessions[0];
  const puzzle = getPuzzle(currentEvent);

  const handleCreate = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = newName.trim();
    if (!trimmed) return;
    onCreate(trimmed);
    setNewName("");
  };

  const handleRenameSubmit = (e: React.FormEvent, id: string) => {
    e.preventDefault();
    const trimmed = editingName.trim();
    if (trimmed) onRename(id, trimmed);
    setEditingId(null);
  };

  return (
    <div className="session-selector-wrapper">
      <button
        ref={triggerRef}
        type="button"
        className="session-selector-trigger"
        onClick={() => setOpenSafe(!open)}
        disabled={disabled}
        aria-label={`Select session (recording). Current: ${activeSession?.name ?? "Main Session"}`}
        aria-haspopup="dialog"
        aria-expanded={open}
      >
        <Layers size={14} className="session-trigger-icon" />
        <span className="session-scope-badge">Recording</span>
        <span className="puzzle-trigger-name session-trigger-name">
          {activeSession?.name ?? "Main Session"}
        </span>
        <ChevronDown
          size={14}
          className={`puzzle-chevron ${open ? "open" : ""}`}
        />
      </button>

      <Popover
        open={open}
        onClose={() => setOpenSafe(false)}
        triggerRef={triggerRef}
        ariaLabel={`${puzzle.name} recording sessions`}
        className={`puzzle-popover session-popover${compact ? " v3-picker v3-session-picker" : ""}`}
        backdropClassName={compact ? "puzzle-backdrop v3-picker-backdrop" : "puzzle-backdrop"}
        compactPicker={compact}
      >
        <div className="puzzle-popover-header">
          <div>
            <h3 className="puzzle-popover-title">
              Recording session · {puzzle.shortName}
            </h3>
            <p className="puzzle-popover-subtitle">
              {compact ? "New solves go to the selected session." : `New solves in Timer save to this ${puzzle.name} recording session`}
            </p>
          </div>
          <button
            type="button"
            className="icon-button puzzle-close-btn"
            onClick={() => setOpenSafe(false)}
            aria-label="Close session selector"
          >
            <X size={16} />
          </button>
        </div>

        <div className="puzzle-popover-body session-popover-body">
          <form className="session-create-form" onSubmit={handleCreate}>
            <input
              type="text"
              className="session-name-input"
              placeholder="New session name…"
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

          <div className="session-list" role="listbox" aria-label="Active sessions">
            {activeSessions.map((session) => {
              const isSelected = session.id === activeSessionId;
              const count = countBySession.get(session.id) ?? 0;
              const isEditing = editingId === session.id;
              return (
                <div
                  key={session.id}
                  className={`session-row ${isSelected ? "selected" : ""}`}
                >
                  {isEditing ? (
                    <form
                      className="session-rename-form"
                      onSubmit={(e) => handleRenameSubmit(e, session.id)}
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
                        role="option"
                        aria-selected={isSelected}
                        onClick={() => {
                          onSelect(session.id);
                          setOpenSafe(false);
                        }}
                      >
                        <span className="session-row-name">
                          {session.name}
                        </span>
                        <span className="session-row-count">
                          {count} {count === 1 ? "solve" : "solves"}
                        </span>
                        {isSelected && (
                          <Check
                            size={15}
                            className="puzzle-option-check"
                          />
                        )}
                      </button>
                      <div className="session-row-actions">
                        <button
                          type="button"
                          className="icon-button"
                          aria-label={`Rename ${session.name}`}
                          title="Rename session"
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
                          title={
                            activeSessions.length <= 1
                              ? "Keep at least one active session"
                              : "Archive session (preserves solves)"
                          }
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
                            title={
                              activeSessions.length <= 1
                                ? "Keep at least one active session"
                                : `Delete ${session.name}`
                            }
                            onClick={() => {
                              setOpenSafe(false);
                              setDeleteTarget(session);
                            }}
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
              <h4 className="puzzle-group-title">Archived sessions</h4>
              <div className="session-list">
                {archivedSessions.map((session) => {
                  const count = countBySession.get(session.id) ?? 0;
                  return (
                    <div key={session.id} className="session-row archived">
                      <div className="session-archived-info">
                        <span className="session-row-name">
                          {session.name}
                        </span>
                        <span className="session-row-count">
                          {count} {count === 1 ? "solve" : "solves"}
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
                            title={`Delete ${session.name}`}
                            onClick={() => {
                              setOpenSafe(false);
                              setDeleteTarget(session);
                            }}
                          >
                            <Trash2 size={13} />
                          </button>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}
        </div>
      </Popover>

      {onDelete && (
        <DeleteSessionDialog
          session={deleteTarget}
          onClose={() => setDeleteTarget(null)}
          onConfirm={onDelete}
        />
      )}
    </div>
  );
}
