import { useEffect, useMemo, useRef, useState } from "react";
import {
  Archive,
  ArchiveRestore,
  Check,
  ChevronDown,
  Layers,
  Pencil,
  Plus,
  X,
} from "lucide-react";
import { getPuzzle, type EventId } from "../core/events";
import type { SolvingSession } from "../data/sessions";
import { defaultSessionId, type Solve } from "../data/solves";

export function SessionSelector({
  currentEvent,
  sessions,
  activeSessionId,
  solves,
  disabled = false,
  onSelect,
  onCreate,
  onRename,
  onArchive,
  onRestore,
  onOpenChange,
}: {
  currentEvent: EventId;
  sessions: SolvingSession[];
  activeSessionId: string;
  solves: readonly Solve[];
  disabled?: boolean;
  onSelect: (sessionId: string) => void;
  onCreate: (name: string) => void;
  onRename: (sessionId: string, name: string) => void;
  onArchive: (sessionId: string) => void;
  onRestore: (sessionId: string) => void;
  onOpenChange?: (open: boolean) => void;
}) {
  const [open, setOpen] = useState(false);
  const [newName, setNewName] = useState("");
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editingName, setEditingName] = useState("");
  const triggerRef = useRef<HTMLButtonElement>(null);

  const setOpenSafe = (next: boolean) => {
    setOpen(next);
    onOpenChange?.(next);
    if (!next) {
      setEditingId(null);
      setNewName("");
    }
  };

  useEffect(() => {
    if (disabled && open) setOpenSafe(false);
  });

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setOpenSafe(false);
        triggerRef.current?.focus();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  });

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
        aria-label={`Select session. Current: ${activeSession?.name ?? "Main Session"}`}
        aria-haspopup="dialog"
        aria-expanded={open}
      >
        <Layers size={14} className="session-trigger-icon" />
        <span className="puzzle-trigger-name session-trigger-name">
          {activeSession?.name ?? "Main Session"}
        </span>
        <ChevronDown
          size={14}
          className={`puzzle-chevron ${open ? "open" : ""}`}
        />
      </button>

      {open && (
        <>
          <div
            className="puzzle-backdrop"
            onClick={() => setOpenSafe(false)}
            aria-hidden="true"
          />
          <div
            className="puzzle-popover session-popover"
            role="dialog"
            aria-label={`${puzzle.name} sessions`}
          >
            <div className="puzzle-popover-header">
              <div>
                <h3 className="puzzle-popover-title">
                  {puzzle.shortName} Sessions
                </h3>
                <p className="puzzle-popover-subtitle">
                  Separate histories and stats for {puzzle.name}
                </p>
              </div>
              <button
                type="button"
                className="icon-button puzzle-close-btn"
                onClick={() => {
                  setOpenSafe(false);
                  triggerRef.current?.focus();
                }}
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
                              triggerRef.current?.focus();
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
                          <button
                            type="button"
                            className="text-button"
                            aria-label={`Restore ${session.name}`}
                            onClick={() => onRestore(session.id)}
                          >
                            <ArchiveRestore size={14} />
                            <span>Restore</span>
                          </button>
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}
            </div>
          </div>
        </>
      )}
    </div>
  );
}
