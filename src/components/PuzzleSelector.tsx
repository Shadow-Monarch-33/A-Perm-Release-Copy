import { useEffect, useRef, useState, type KeyboardEvent } from "react";
import { ChevronDown, Check, X } from "lucide-react";
import {
  EVENT_SELECTOR_ORDER,
  PENDING_EVENTS,
  PUZZLES,
  getPuzzle,
  isEventId,
  type EventId,
  type PendingEventDefinition,
  type PendingEventId,
  type PuzzleDefinition,
} from "../core/events";
import { isPointerActivation } from "../input/focus";
import { Popover } from "./ui/Popover";

const PUZZLE_BY_ID = new Map<EventId, PuzzleDefinition>(
  PUZZLES.map((p) => [p.id, p]),
);
const PENDING_BY_ID = new Map<string, PendingEventDefinition>(
  PENDING_EVENTS.map((p) => [p.id, p]),
);

const PICKER_GROUPS = [
  { label: "Cubes", ids: PUZZLES.filter((puzzle) => puzzle.category === "cubes").map((puzzle) => puzzle.id) },
  { label: "Other puzzles", ids: PUZZLES.filter((puzzle) => puzzle.category === "side" || puzzle.id === "clock").map((puzzle) => puzzle.id) },
  { label: "Blindfolded", ids: PUZZLES.filter((puzzle) => puzzle.category === "special" && puzzle.id !== "clock").map((puzzle) => puzzle.id) },
  { label: "Not timed yet", ids: PENDING_EVENTS.map((puzzle) => puzzle.id) },
] as const;

function navigatePuzzleList(event: KeyboardEvent<HTMLDivElement>) {
  const options = Array.from(event.currentTarget.querySelectorAll<HTMLButtonElement>('[role="option"]:not(:disabled)'));
  if (options.length === 0) return;
  const active = options.indexOf(document.activeElement as HTMLButtonElement);
  let next: number;
  switch (event.key) {
    case "Home": next = 0; break;
    case "End": next = options.length - 1; break;
    case "ArrowUp":
    case "ArrowLeft": next = active < 0 ? options.length - 1 : (active + options.length - 1) % options.length; break;
    case "ArrowDown":
    case "ArrowRight": next = (active + 1) % options.length; break;
    default: return;
  }
  event.preventDefault();
  options[next].focus();
}

export function PuzzleSelector({
  currentEvent,
  onSelect,
  disabled = false,
  compact = false,
  onPointerSelect,
  activeSpecialEvent,
  onSelectSpecial,
}: {
  currentEvent: EventId;
  onSelect: (eventId: EventId) => void;
  disabled?: boolean;
  compact?: boolean;
  onPointerSelect?: () => void;
  activeSpecialEvent?: PendingEventId;
  onSelectSpecial?: (eventId: PendingEventId) => void;
}) {
  const [open, setOpen] = useState(false);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const activePuzzle = (activeSpecialEvent && PENDING_BY_ID.get(activeSpecialEvent)) || getPuzzle(currentEvent);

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

  function renderOption(id: (typeof EVENT_SELECTOR_ORDER)[number]) {
    if (isEventId(id)) {
      const p = PUZZLE_BY_ID.get(id)!;
      const isSelected = !activeSpecialEvent && p.id === currentEvent;
      return (
        <button
          key={p.id}
          type="button"
          className={`puzzle-option ${isSelected ? "selected" : ""}`}
          onClick={(event) => {
            choose(p.id);
            // Run after the popover restores its trigger's focus on close.
            if (onPointerSelect && isPointerActivation(event)) {
              requestAnimationFrame(onPointerSelect);
            }
          }}
          aria-selected={isSelected}
          aria-label={compact ? `${p.name}${p.officialWca || p.wcaDebut ? "" : ", unofficial"}` : undefined}
          title={compact ? p.description : undefined}
          role="option"
        >
          <span className="puzzle-option-badge">{p.glyph}</span>
          <div className="puzzle-option-meta">
            <strong className="puzzle-option-name">
              {p.name}
              {!p.officialWca && !p.wcaDebut && (
                <span className="puzzle-unofficial-tag">
                  Unofficial
                </span>
              )}
            </strong>
            {!compact && <span className="puzzle-option-desc">{p.description}</span>}
          </div>
          {isSelected && (
            <Check size={16} className="puzzle-option-check" />
          )}
        </button>
      );
    }
    const pending = PENDING_BY_ID.get(id);
    if (!pending) return null;
    const isSelected = pending.id === activeSpecialEvent;
    return (
      <button
        key={pending.id}
        type="button"
        className={`puzzle-option${onSelectSpecial ? "" : " puzzle-option--pending"}${isSelected ? " selected" : ""}`}
        disabled={disabled || !onSelectSpecial}
        aria-disabled={disabled || !onSelectSpecial}
        onClick={() => {
          if (!disabled && onSelectSpecial) {
            onSelectSpecial(pending.id);
            setOpen(false);
          }
        }}
        role="option"
        aria-selected={isSelected}
        aria-label={onSelectSpecial ? pending.name : undefined}
        title={onSelectSpecial ? undefined : pending.description}
      >
        <span className="puzzle-option-badge">{pending.glyph}</span>
        <div className="puzzle-option-meta">
          <strong className="puzzle-option-name">
            {pending.name}
            {!onSelectSpecial && <span className="puzzle-pending-tag">{compact ? "Soon" : pending.badge}</span>}
          </strong>
          {!compact && <span className="puzzle-option-desc">{pending.description}</span>}
        </div>
        {isSelected && <Check size={16} className="puzzle-option-check" />}
      </button>
    );
  }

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
        className={`puzzle-popover${compact ? " v3-picker v3-event-picker" : ""}`}
        backdropClassName={compact ? "puzzle-backdrop v3-picker-backdrop" : "puzzle-backdrop"}
        compactPicker={compact}
        initialFocusSelector={compact ? '.puzzle-option[aria-selected="true"]' : undefined}
        onKeyDownExtra={compact ? navigatePuzzleList : undefined}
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
        <div className="puzzle-popover-body" role="listbox" aria-label="Puzzle events">
          {compact ? PICKER_GROUPS.map(({ label, ids }) => (
            <div key={label} className="puzzle-group" role="group" aria-label={onSelectSpecial && label === "Not timed yet" ? "Special events" : label}>
              <h3 className="puzzle-group-title" aria-hidden="true">{onSelectSpecial && label === "Not timed yet" ? "Special events" : label}</h3>
              <div className="puzzle-event-list">{ids.map(renderOption)}</div>
            </div>
          )) : (
            <div className="puzzle-event-list">{EVENT_SELECTOR_ORDER.map(renderOption)}</div>
          )}
        </div>
      </Popover>
    </div>
  );
}
