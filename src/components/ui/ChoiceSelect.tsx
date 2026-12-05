import {
  Children, isValidElement, useEffect, useId, useLayoutEffect, useRef, useState,
  type ButtonHTMLAttributes, type CSSProperties, type FC, type KeyboardEvent, type ReactNode, type Ref,
} from "react";
import { createPortal } from "react-dom";
import { Check, ChevronDown } from "lucide-react";
import { useOptionalInputCoordinator } from "../../input/InputProvider";
import "./choiceSelect.css";

type OptionProps = { value?: string | number; disabled?: boolean; children?: ReactNode };
export const ChoiceOption: FC<OptionProps> = () => null;

function optionText(node: ReactNode): string {
  return Children.toArray(node).map((part) =>
    typeof part === "string" || typeof part === "number" ? String(part) :
      isValidElement<{ children?: ReactNode }>(part) ? optionText(part.props.children) : "",
  ).join("").trim();
}

type ChoiceProps = Omit<ButtonHTMLAttributes<HTMLButtonElement>, "children" | "onChange" | "value" | "size"> & {
  children: ReactNode;
  value: string | number;
  onValueChange: (next: string) => void;
  placeholder?: string;
};
type EditableProps = Pick<ChoiceProps, "id" | "aria-label" | "aria-labelledby" | "disabled" | "className" | "children" | "onValueChange" | "placeholder"> & {
  value: string;
  maxLength?: number;
  "data-testid"?: string;
};

function useChoices({ children, value, disabled, onValueChange }: Pick<ChoiceProps, "children" | "value" | "disabled" | "onValueChange">) {
  const id = useId();
  const anchor = useRef<HTMLElement | null>(null);
  const panel = useRef<HTMLDivElement>(null);
  const typed = useRef({ text: "", time: 0 });
  const coordinator = useOptionalInputCoordinator();
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(-1);
  const [filter, setFilter] = useState("");
  const [style, setStyle] = useState<CSSProperties | undefined>();
  const all = Children.toArray(children).filter((child): child is React.ReactElement<OptionProps> => isValidElement(child) && child.type === ChoiceOption)
    .map(({ props }) => ({ value: String(props.value ?? optionText(props.children)), label: props.children, text: optionText(props.children), disabled: !!props.disabled }));
  const items = filter ? all.filter((option) => option.text.toLocaleLowerCase().includes(filter.toLocaleLowerCase())) : all;
  const selected = all.find((option) => option.value === String(value));
  const available = items.flatMap((item, index) => item.disabled ? [] : [index]);
  const target = active >= 0 && available.includes(active) ? active : -1;

  function close() {
    setOpen(false);
    setFilter("");
    setActive(-1);
    typed.current = { text: "", time: 0 };
  }
  function reveal(direction = 0) {
    if (disabled || !all.length) return;
    setFilter("");
    setOpen(true);
    const current = all.findIndex((item) => item.value === String(value) && !item.disabled);
    const enabled = all.flatMap((item, index) => item.disabled ? [] : [index]);
    setActive(current >= 0 ? current : direction < 0 ? enabled.at(-1) ?? -1 : enabled[0] ?? -1);
  }
  function choose(index: number) {
    const option = items[index];
    if (!option || option.disabled) return;
    close();
    if (option.value !== String(value)) onValueChange(option.value);
  }
  function onKey(event: KeyboardEvent<HTMLElement>, editable = false) {
    if (event.key === "Tab") { close(); return; }
    if (event.key === "Escape" && open) {
      event.preventDefault(); event.stopPropagation(); close(); return;
    }
    if ((event.key === "Enter" || (!editable && event.key === " ")) && (open || !editable)) {
      event.preventDefault(); event.stopPropagation();
      if (open) {
        if (target !== -1) choose(target); else close();
      } else reveal();
      return;
    }
    if (event.key === "ArrowDown" || event.key === "ArrowUp" || (open && !editable && (event.key === "Home" || event.key === "End"))) {
      event.preventDefault(); event.stopPropagation();
      const step = event.key === "ArrowUp" ? -1 : 1;
      if (!open) { reveal(step); return; }
      if (!available.length) return;
      const i = available.indexOf(target);
      setActive(event.key === "Home" ? available[0] : event.key === "End" ? available.at(-1)! :
        i < 0 ? (step > 0 ? available[0] : available.at(-1)!) : available[(i + step + available.length) % available.length]);
      return;
    }
    if (!editable && !event.ctrlKey && !event.metaKey && !event.altKey && event.key.length === 1 && /\S/u.test(event.key)) {
      event.preventDefault(); event.stopPropagation();
      const now = Date.now();
      const previous = now - typed.current.time > 650 ? "" : typed.current.text;
      const key = event.key.toLocaleLowerCase();
      const search = previous && [...previous].every((letter) => letter === key) ? key : previous + key;
      typed.current = { text: search, time: now };
      const start = search.length === 1 && target >= 0 ? target + 1 : 0;
      for (let offset = 0; offset < items.length; offset += 1) {
        const index = (start + offset) % items.length;
        if (!items[index].disabled && items[index].text.toLocaleLowerCase().startsWith(search)) {
          if (open) setActive(index); else choose(index);
          break;
        }
      }
    }
  }

  useEffect(() => { if (disabled) close(); }, [disabled]);
  useLayoutEffect(() => {
    if (!open || !panel.current || !anchor.current) return;
    const element = panel.current;
    const trigger = anchor.current;
    const position = () => {
      const rect = trigger.getBoundingClientRect();
      const viewport = window.visualViewport;
      const w = viewport?.width ?? window.innerWidth;
      const h = viewport?.height ?? window.innerHeight;
      const x = viewport?.offsetLeft ?? 0, y = viewport?.offsetTop ?? 0;
      const margin = 8, gap = 5;
      const width = Math.min(Math.max(rect.width, 172), w - margin * 2);
      const below = h + y - margin - rect.bottom - gap;
      const above = rect.top - gap - y - margin;
      const wantAbove = below < Math.min(240, element.scrollHeight) && above > below;
      const room = Math.max(56, Math.min(300, wantAbove ? above : below));
      setStyle({
        width, maxHeight: room,
        left: Math.max(x + margin, Math.min(rect.left, x + w - width - margin)),
        top: wantAbove ? undefined : Math.max(y + margin, rect.bottom + gap),
        bottom: wantAbove ? window.innerHeight - rect.top + gap : undefined,
      });
    };
    try { element.showPopover?.(); } catch { /* Older browser: fixed-position portal. */ }
    position();
    window.addEventListener("resize", position);
    window.addEventListener("scroll", position, true);
    window.visualViewport?.addEventListener("resize", position);
    window.visualViewport?.addEventListener("scroll", position);
    const outside = (event: PointerEvent) => {
      const clicked = event.target as Node;
      if (!element.contains(clicked) && !trigger.contains(clicked)) close();
    };
    document.addEventListener("pointerdown", outside, true);
    const unregister = coordinator?.registerOverlay({ id: `choice-${id}`, close });
    return () => {
      window.removeEventListener("resize", position);
      window.removeEventListener("scroll", position, true);
      window.visualViewport?.removeEventListener("resize", position);
      window.visualViewport?.removeEventListener("scroll", position);
      document.removeEventListener("pointerdown", outside, true);
      unregister?.();
      try { element.hidePopover?.(); } catch { /* Older browser fallback. */ }
    };
  }, [open, coordinator, id, items.length]);
  useLayoutEffect(() => {
    const option = panel.current?.children[target] as HTMLElement | undefined;
    const scroll = panel.current;
    if (!open || !option || !scroll) return;
    const row = option.getBoundingClientRect(), list = scroll.getBoundingClientRect();
    if (row.top < list.top) scroll.scrollTop -= list.top - row.top + 4;
    else if (row.bottom > list.bottom) scroll.scrollTop += row.bottom - list.bottom + 4;
  }, [open, target, style?.maxHeight]);

  function surface(label?: string, labelledBy?: string) {
    if (!open || !anchor.current) return null;
    const root = anchor.current.closest("dialog[open], [role=dialog]") ?? document.body;
    return createPortal(
      <div id={id} ref={panel} popover="manual" role="listbox" aria-label={label ?? "Choices"}
        aria-labelledby={labelledBy} className="aperm-choice-list" style={style}>
        {items.map((item, index) => (
          <div key={item.value} id={`${id}-${index}`} role="option" aria-selected={item.value === String(value)}
            aria-disabled={item.disabled || undefined} data-value={item.value} data-active={target === index}
            className="aperm-choice-option" onPointerMove={(event) => {
              if (event.pointerType === "mouse" && !item.disabled) setActive(index);
            }} onMouseDown={(event) => event.preventDefault()} onClick={() => choose(index)}>
            <span>{item.label}</span>
            {item.value === String(value) && <Check size={14} aria-hidden="true" />}
          </div>
        ))}
        {!items.length && <p className="aperm-choice-empty">No preset matches. You can use what you typed.</p>}
      </div>, root,
    );
  }
  return {
    anchor, open, close, reveal, onKey, selected, surface,
    listId: id, activeId: open && target !== -1 ? `${id}-${target}` : undefined,
    typeQuery(next: string) { setFilter(next.trim()); setActive(-1); setOpen(all.length > 0); },
  };
}

export function ChoiceSelect({ ref, children, className, value, onValueChange, disabled, placeholder = "Choose an option", ...props }: ChoiceProps & { ref?: Ref<HTMLButtonElement> }) {
  const choices = useChoices({ children, value, onValueChange, disabled });
  return <>
    <button {...props} ref={(node) => {
      choices.anchor.current = node;
      if (typeof ref === "function") ref(node);
      else if (ref) ref.current = node;
    }} type="button" role="combobox" aria-haspopup="listbox" aria-expanded={choices.open}
      aria-controls={choices.open ? choices.listId : undefined} aria-activedescendant={choices.activeId}
      className={`aperm-choice-trigger ${className ?? ""}`} disabled={disabled} value={value} data-value={String(value)}
      onClick={() => choices.open ? choices.close() : choices.reveal()}
      onBlur={choices.close} onKeyDown={choices.onKey}>
      <span className="aperm-choice-value">{choices.selected?.label ?? placeholder}</span>
      <ChevronDown size={14} aria-hidden="true" />
    </button>
    {choices.surface(props["aria-label"], props["aria-labelledby"])}
  </>;
}

export function ChoiceAutocomplete({ children, value, onValueChange, disabled, className, ...props }: EditableProps) {
  const choices = useChoices({ children, value, onValueChange, disabled });
  const input = useRef<HTMLInputElement>(null);
  return <>
    <span className="aperm-choice-edit" ref={(node) => { choices.anchor.current = node; }}>
      <input {...props} type="text" role="combobox" aria-autocomplete="list" aria-haspopup="listbox"
        aria-expanded={choices.open} aria-controls={choices.open ? choices.listId : undefined}
        aria-activedescendant={choices.activeId} autoComplete="off"
        ref={input} className={className} disabled={disabled} value={value}
        onBlur={choices.close} onClick={() => { if (!choices.open) choices.reveal(); }}
        onKeyDown={(event) => choices.onKey(event, true)}
        onChange={(event) => { choices.typeQuery(event.target.value); onValueChange(event.target.value); }} />
      <button type="button" aria-label="Show method choices" aria-expanded={choices.open}
        disabled={disabled} tabIndex={-1} onMouseDown={(event) => event.preventDefault()}
        onClick={() => { input.current?.focus(); if (choices.open) choices.close(); else choices.reveal(); }}>
        <ChevronDown size={14} aria-hidden="true" />
      </button>
    </span>
    {choices.surface(props["aria-label"], props["aria-labelledby"])}
  </>;
}
