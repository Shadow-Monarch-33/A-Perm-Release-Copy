import { useEffect, useRef, useState } from "react";
import { ChevronDown, Check, X } from "lucide-react";
import {
  EVENT_SELECTOR_ORDER,
  PENDING_EVENTS,
  PUZZLES,
  getPuzzle,
  isEventId,
  type EventId,
  type PendingEventDefinition,
  type PuzzleDefinition,
} from "../core/events";
import { Popover } from "./ui/Popover";

const PUZZLE_BY_ID = new Map<EventId, PuzzleDefinition>(
  PUZZLES.map((p) => [p.id, p]),
);
const PENDING_BY_ID = new Map<string, PendingEventDefinition>(
  PENDING_EVENTS.map((p) => [p.id, p]),
);

export function PuzzleSelector({
  currentEvent,
  onSelect,
  disabled = false,
}: {
  currentEvent: EventId;
  onSelect: (eventId: EventId) => void;
  disabled?: boolean;
}) {
  const [open, setOpen] = useState(false);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const activePuzzle = getPuzzle(currentEvent);

  useEffect(() => {
    if (disabled && open) {
      setOpen(false);
    }
  }, [disabled, open]);

  const choose = (id: EventId) => {
    if (disabled) return;
    onSelect(id);
    setOpen(false);
  };

  return (
    <div className="puzzle-selector-wrapper">
      <button
        ref={triggerRef}
        type="button"
        className="puzzle-selector-trigger"
        onClick={() => setOpen((prev) => !prev)}
        disabled={disabled}
        aria-label={`Select puzzle. Current: ${activePuzzle.name}`}
        aria-haspopup="dialog"
        aria-expanded={open}
      >
        <span className="puzzle-trigger-badge">{activePuzzle.glyph}</span>
        <span className="puzzle-trigger-name">{activePuzzle.name}</span>
        <ChevronDown
          size={14}
          className={`puzzle-chevron ${open ? "open" : ""}`}
        />
      </button>

      <Popover
        open={open}
        onClose={() => setOpen(false)}
        triggerRef={triggerRef}
        ariaLabel="Select puzzle"
        className="puzzle-popover"
        backdropClassName="puzzle-backdrop"
      >
        <div className="puzzle-popover-header">
          <span className="puzzle-popover-title">Events</span>
          <button
            type="button"
            className="icon-button puzzle-close-btn"
            onClick={() => setOpen(false)}
            aria-label="Close puzzle selector"
          >
            <X size={16} />
          </button>
        </div>
        <div className="puzzle-popover-body" role="listbox">
          <div className="puzzle-event-list">
            {EVENT_SELECTOR_ORDER.map((id) => {
              if (isEventId(id)) {
                const p = PUZZLE_BY_ID.get(id)!;
                const isSelected = p.id === currentEvent;
                return (
                  <button
                    key={p.id}
                    type="button"
                    className={`puzzle-option ${isSelected ? "selected" : ""}`}
                    onClick={() => choose(p.id)}
                    aria-selected={isSelected}
                    role="option"
                  >
                    <span className="puzzle-option-badge">{p.glyph}</span>
                    <div className="puzzle-option-meta">
                      <strong className="puzzle-option-name">
                        {p.name}
                        {!p.officialWca && (
                          <span className="puzzle-unofficial-tag">
                            Unofficial
                          </span>
                        )}
                      </strong>
                      <span className="puzzle-option-desc">{p.description}</span>
                    </div>
                    {isSelected && (
                      <Check size={16} className="puzzle-option-check" />
                    )}
                  </button>
                );
              }
              const pending = PENDING_BY_ID.get(id);
              if (!pending) return null;
              return (
                <button
                  key={pending.id}
                  type="button"
                  className="puzzle-option puzzle-option--pending"
                  disabled
                  aria-disabled="true"
                  role="option"
                  aria-selected="false"
                  title={pending.description}
                >
                  <span className="puzzle-option-badge">{pending.glyph}</span>
                  <div className="puzzle-option-meta">
                    <strong className="puzzle-option-name">
                      {pending.name}
                      <span className="puzzle-pending-tag">{pending.badge}</span>
                    </strong>
                    <span className="puzzle-option-desc">
                      {pending.description}
                    </span>
                  </div>
                </button>
              );
            })}
          </div>
        </div>
      </Popover>
    </div>
  );
}
