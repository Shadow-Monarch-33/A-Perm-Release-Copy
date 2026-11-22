import { useId, useRef, type KeyboardEvent, type ReactNode } from "react";

export interface TabOption<T extends string = string> {
  id: T;
  label: string;
  icon?: ReactNode;
  disabled?: boolean;
}

export interface TabsProps<T extends string = string> {
  ariaLabel: string;
  items: readonly TabOption<T>[];
  value: T;
  onChange: (value: T) => void;
  idPrefix?: string;
  className?: string;
}

export function Tabs<T extends string = string>({
  ariaLabel,
  items,
  value,
  onChange,
  idPrefix,
  className = "",
}: TabsProps<T>) {
  const autoPrefix = useId();
  const prefix = idPrefix ?? autoPrefix;
  const buttonRefs = useRef<(HTMLButtonElement | null)[]>([]);

  function moveFocus(nextIndex: number) {
    const item = items[nextIndex];
    const btn = buttonRefs.current[nextIndex];
    if (!item || item.disabled || !btn) return;
    btn.focus({ preventScroll: true });
    onChange(item.id);
  }

  function findAdjacentEnabled(startIndex: number, step: 1 | -1): number {
    const len = items.length;
    for (let offset = 1; offset <= len; offset++) {
      const idx = (startIndex + step * offset + len) % len;
      if (!items[idx].disabled) return idx;
    }
    return startIndex;
  }

  function handleKeyDown(e: KeyboardEvent<HTMLButtonElement>, index: number) {
    if (e.key === "ArrowRight") {
      e.preventDefault();
      moveFocus(findAdjacentEnabled(index, 1));
    } else if (e.key === "ArrowLeft") {
      e.preventDefault();
      moveFocus(findAdjacentEnabled(index, -1));
    } else if (e.key === "Home") {
      e.preventDefault();
      const first = items.findIndex((item) => !item.disabled);
      if (first >= 0) moveFocus(first);
    } else if (e.key === "End") {
      e.preventDefault();
      for (let i = items.length - 1; i >= 0; i--) {
        if (!items[i].disabled) {
          moveFocus(i);
          break;
        }
      }
    }
  }

  return (
    <div
      className={`ui-tabs ${className}`.trim()}
      role="tablist"
      aria-label={ariaLabel}
    >
      {items.map((item, index) => {
        const selected = item.id === value;
        return (
          <button
            key={item.id}
            ref={(el) => {
              buttonRefs.current[index] = el;
            }}
            id={`${prefix}-tab-${item.id}`}
            type="button"
            role="tab"
            className="ui-tab"
            aria-selected={selected}
            aria-controls={`${prefix}-panel-${item.id}`}
            tabIndex={selected ? 0 : -1}
            disabled={item.disabled}
            onClick={() => {
              if (!item.disabled) onChange(item.id);
            }}
            onKeyDown={(e) => handleKeyDown(e, index)}
          >
            {item.icon}
            <span>{item.label}</span>
          </button>
        );
      })}
    </div>
  );
}
