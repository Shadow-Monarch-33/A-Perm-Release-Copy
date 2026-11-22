import type { MouseEvent } from "react";
import type { Penalty } from "../../core/penalties";

const OPTIONS: readonly { value: Penalty; label: string }[] = [
  { value: "none", label: "OK" },
  { value: "+2", label: "+2" },
  { value: "dnf", label: "DNF" },
];

export interface PenaltyActionsProps {
  value: Penalty;
  onSelect: (penalty: Penalty, event: MouseEvent<HTMLButtonElement>) => void;
  disabled?: boolean;
  ariaLabel?: string;
  className?: string;
}

export function PenaltyActions({
  value,
  onSelect,
  disabled = false,
  ariaLabel = "Result penalty",
  className = "",
}: PenaltyActionsProps) {
  return (
    <div
      className={`ui-penalty-actions ${className}`.trim()}
      role="group"
      aria-label={ariaLabel}
    >
      {OPTIONS.map((option) => {
        const active = value === option.value;
        return (
          <button
            key={option.value}
            type="button"
            className={`ui-penalty-btn result-${option.value} ${
              active ? "is-active" : ""
            }`.trim()}
            data-penalty={option.value}
            aria-pressed={active}
            disabled={disabled}
            onClick={(e) => onSelect(option.value, e)}
          >
            {option.label}
          </button>
        );
      })}
    </div>
  );
}
