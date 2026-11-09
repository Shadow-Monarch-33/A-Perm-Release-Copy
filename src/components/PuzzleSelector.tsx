import { useEffect, useRef, useState } from "react";
import { ChevronDown, Check, X } from "lucide-react";
import { PUZZLES, getPuzzle, type EventId, type PuzzleDefinition } from "../core/events";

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
  const popoverRef = useRef<HTMLDivElement>(null);
  const activePuzzle = getPuzzle(currentEvent);

  useEffect(() => {
    if (disabled && open) {
      setOpen(false);
    }
  }, [disabled, open]);

  useEffect(() => {
    if (!open) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setOpen(false);
        triggerRef.current?.focus();
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [open]);

  const cubes = PUZZLES.filter((p) => p.category === "cubes");
  const side = PUZZLES.filter((p) => p.category === "side");
  const special = PUZZLES.filter((p) => p.category === "special");

  const choose = (id: EventId) => {
    if (disabled) return;
    onSelect(id);
    setOpen(false);
    triggerRef.current?.focus();
  };

  const renderGroup = (title: string, items: readonly PuzzleDefinition[]) => (
    <div className="puzzle-group" key={title}>
      <h4 className="puzzle-group-title">{title}</h4>
      <div className="puzzle-group-grid">
        {items.map((p) => {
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
                <strong className="puzzle-option-name">{p.name}</strong>
                <span className="puzzle-option-desc">{p.description}</span>
              </div>
              {isSelected && <Check size={16} className="puzzle-option-check" />}
            </button>
          );
        })}
      </div>
    </div>
  );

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
        <ChevronDown size={14} className={`puzzle-chevron ${open ? "open" : ""}`} />
      </button>

      {open && (
        <>
          <div
            className="puzzle-backdrop"
            onClick={() => setOpen(false)}
            aria-hidden="true"
          />
          <div
            ref={popoverRef}
            className="puzzle-popover"
            role="dialog"
            aria-label="Select puzzle"
          >
            <div className="puzzle-popover-header">
              <span className="puzzle-popover-title">Puzzles</span>
              <button
                type="button"
                className="icon-button puzzle-close-btn"
                onClick={() => {
                  setOpen(false);
                  triggerRef.current?.focus();
                }}
                aria-label="Close puzzle selector"
              >
                <X size={16} />
              </button>
            </div>
            <div className="puzzle-popover-body" role="listbox">
              {renderGroup("Cubes", cubes)}
              {renderGroup("Side Events", side)}
              {renderGroup("Special", special)}
            </div>
          </div>
        </>
      )}
    </div>
  );
}
