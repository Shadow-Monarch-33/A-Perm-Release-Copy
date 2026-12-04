import {
  useCallback,
  useEffect,
  useId,
  useLayoutEffect,
  useRef,
  useState,
  type CSSProperties,
  type KeyboardEvent as ReactKeyboardEvent,
  type ReactNode,
  type RefObject,
} from "react";
import { createPortal } from "react-dom";
import { useOptionalInputCoordinator } from "../../input/InputProvider";
import {
  FOCUSABLE_SELECTOR,
  restoreFocusOrigin,
  trapTabKeyInContainer,
} from "../../input/focus";

const VIEWPORT_MARGIN = 8;
const TRIGGER_GAP = 6;
const MOBILE_SHEET_BREAKPOINT = 640;

export function Popover({
  open,
  onClose,
  triggerRef,
  ariaLabel,
  ariaLabelledBy,
  className,
  backdropClassName = "puzzle-backdrop",
  placement = "below",
  showBackdrop = true,
  autoFocusOnOpen = true,
  restoreFocusOnClose = true,
  compactPicker = false,
  initialFocusSelector,
  onPointerEnter,
  onPointerLeave,
  onKeyDownExtra,
  children,
}: {
  open: boolean;
  onClose: () => void;
  triggerRef: RefObject<HTMLElement | null>;
  ariaLabel?: string;
  ariaLabelledBy?: string;
  className?: string;
  backdropClassName?: string;
  placement?: "below" | "right";
  showBackdrop?: boolean;
  autoFocusOnOpen?: boolean;
  restoreFocusOnClose?: boolean;
  compactPicker?: boolean;
  initialFocusSelector?: string;
  onPointerEnter?: () => void;
  onPointerLeave?: () => void;
  onKeyDownExtra?: (e: ReactKeyboardEvent<HTMLDivElement>) => void;
  children: ReactNode;
}) {
  const popoverRef = useRef<HTMLDivElement>(null);
  const wasOpenRef = useRef(false);
  const overlayId = useId();
  const coordinator = useOptionalInputCoordinator();
  const [floatingStyle, setFloatingStyle] = useState<CSSProperties>(() => ({
    position: "fixed",
    margin: 0,
    zIndex: 201,
  }));

  const onCloseRef = useRef(onClose);
  const restoreFocusRef = useRef(restoreFocusOnClose);
  useLayoutEffect(() => {
    onCloseRef.current = onClose;
    restoreFocusRef.current = restoreFocusOnClose;
  });

  const updatePosition = useCallback(() => {
    const panel = popoverRef.current;
    if (!panel || typeof window === "undefined") return;

    const vw = window.innerWidth;
    const vh = window.innerHeight;

    if (vw <= MOBILE_SHEET_BREAKPOINT) {
      setFloatingStyle({
        position: "fixed",
        top: "auto",
        bottom: compactPicker ? "calc(8px + env(safe-area-inset-bottom, 0px))" : 0,
        left: compactPicker ? 8 : 0,
        right: compactPicker ? 8 : 0,
        margin: 0,
        width: compactPicker ? "auto" : "100%",
        maxWidth: compactPicker ? "calc(100vw - 16px)" : "100vw",
        maxHeight: compactPicker ? "min(68dvh, 420px)" : "82dvh",
        zIndex: 201,
      });
      return;
    }

    const trigger = triggerRef.current;
    if (!trigger) return;

    const triggerRect = trigger.getBoundingClientRect();
    const panelRect = panel.getBoundingClientRect();
    const width = Math.min(panelRect.width || 340, vw - VIEWPORT_MARGIN * 2);
    const height = Math.min(panelRect.height || 260, vh - VIEWPORT_MARGIN * 2);

    if (placement === "right") {
      const asideRect = trigger.closest("aside")?.getBoundingClientRect();
      const anchorRight = asideRect
        ? Math.max(triggerRect.right, asideRect.right)
        : triggerRect.right;
      const anchorLeft = asideRect
        ? Math.min(triggerRect.left, asideRect.left)
        : triggerRect.left;
      const rightGap = 8;
      const preferredLeft = anchorRight + rightGap;
      const fitsRight = preferredLeft + width <= vw - VIEWPORT_MARGIN;
      const left = fitsRight
        ? preferredLeft
        : Math.max(VIEWPORT_MARGIN, anchorLeft - width - rightGap);
      const maxTop = Math.max(VIEWPORT_MARGIN, vh - height - VIEWPORT_MARGIN);
      const top = Math.min(
        Math.max(VIEWPORT_MARGIN, triggerRect.top - 6),
        maxTop,
      );

      setFloatingStyle({
        position: "fixed",
        top: `${Math.round(top)}px`,
        left: `${Math.round(left)}px`,
        right: "auto",
        bottom: "auto",
        margin: 0,
        maxWidth: `calc(100vw - ${VIEWPORT_MARGIN * 2}px)`,
        maxHeight: `calc(100dvh - ${VIEWPORT_MARGIN * 2}px)`,
        zIndex: 201,
      });
      return;
    }

    const maxLeft = Math.max(VIEWPORT_MARGIN, vw - width - VIEWPORT_MARGIN);
    const left = Math.min(Math.max(VIEWPORT_MARGIN, triggerRect.left), maxLeft);

    const spaceBelow = vh - triggerRect.bottom - TRIGGER_GAP - VIEWPORT_MARGIN;
    const spaceAbove = triggerRect.top - TRIGGER_GAP - VIEWPORT_MARGIN;
    const openAbove = spaceBelow < height && spaceAbove > spaceBelow;
    const preferredTop = openAbove
      ? triggerRect.top - height - TRIGGER_GAP
      : triggerRect.bottom + TRIGGER_GAP;
    const maxTop = Math.max(VIEWPORT_MARGIN, vh - height - VIEWPORT_MARGIN);
    const top = Math.min(Math.max(VIEWPORT_MARGIN, preferredTop), maxTop);

    setFloatingStyle({
      position: "fixed",
      top: `${Math.round(top)}px`,
      left: `${Math.round(left)}px`,
      right: "auto",
      bottom: "auto",
      margin: 0,
      maxWidth: `calc(100vw - ${VIEWPORT_MARGIN * 2}px)`,
      maxHeight: compactPicker ? "min(68dvh, 420px)" : `calc(100dvh - ${VIEWPORT_MARGIN * 2}px)`,
      zIndex: 201,
    });
  }, [compactPicker, placement, triggerRef]);

  useLayoutEffect(() => {
    const panel = popoverRef.current;
    if (!open || !panel) return;

    if (typeof panel.showPopover === "function") {
      try {
        if (!panel.matches(":popover-open")) {
          panel.showPopover();
        }
      } catch {
        // Ignore if environment lacks full top-layer support
      }
    }

    updatePosition();
    const raf = requestAnimationFrame(updatePosition);
    const resizeObserver =
      typeof ResizeObserver !== "undefined"
        ? new ResizeObserver(() => updatePosition())
        : null;
    resizeObserver?.observe(panel);
    window.addEventListener("resize", updatePosition);
    window.addEventListener("scroll", updatePosition, true);

    return () => {
      cancelAnimationFrame(raf);
      resizeObserver?.disconnect();
      window.removeEventListener("resize", updatePosition);
      window.removeEventListener("scroll", updatePosition, true);
      if (typeof panel.hidePopover === "function") {
        try {
          if (panel.matches(":popover-open")) {
            panel.hidePopover();
          }
        } catch {
          // Ignore
        }
      }
    };
  }, [open, updatePosition]);

  useEffect(() => {
    if (!open) {
      if (wasOpenRef.current) {
        wasOpenRef.current = false;
        const trigger = triggerRef.current;
        queueMicrotask(() => {
          if (!restoreFocusRef.current) return;
          if (document.querySelector("dialog[open]")) return;
          restoreFocusOrigin(trigger);
        });
      }
      return;
    }

    wasOpenRef.current = true;
    const unregisterOverlay = coordinator?.registerOverlay({
      id: `popover-${overlayId}`,
      close: () => onCloseRef.current(),
    });

    const handleOutsidePointer = (e: PointerEvent) => {
      const target = e.target as Node | null;
      if (!target) return;
      if (popoverRef.current?.contains(target)) return;
      if (triggerRef.current?.contains(target)) return;
      onCloseRef.current();
    };
    document.addEventListener("pointerdown", handleOutsidePointer, true);

    if (autoFocusOnOpen) {
      queueMicrotask(() => {
        const container = popoverRef.current;
        if (!container) return;
        if (!initialFocusSelector && container.contains(document.activeElement)) return;
        const firstFocusable =
          (initialFocusSelector ? container.querySelector<HTMLElement>(initialFocusSelector) : null) ??
          container.querySelector<HTMLElement>("[autofocus]") ??
          container.querySelector<HTMLElement>(FOCUSABLE_SELECTOR) ??
          container;
        firstFocusable.focus({ preventScroll: true });
        if (initialFocusSelector) {
          // Bring the current option into the picker without moving the page.
          const scrollArea = firstFocusable.closest<HTMLElement>(".puzzle-popover-body");
          if (scrollArea) {
            const row = firstFocusable.getBoundingClientRect();
            const area = scrollArea.getBoundingClientRect();
            if (row.top < area.top) scrollArea.scrollTop -= area.top - row.top;
            else if (row.bottom > area.bottom) scrollArea.scrollTop += row.bottom - area.bottom;
          }
        }
      });
    }

    return () => {
      document.removeEventListener("pointerdown", handleOutsidePointer, true);
      unregisterOverlay?.();
    };
  }, [open, coordinator, overlayId, triggerRef, autoFocusOnOpen, initialFocusSelector]);

  function handleKeyDown(e: ReactKeyboardEvent<HTMLDivElement>) {
    onKeyDownExtra?.(e);
    if (e.defaultPrevented) return;
    trapTabKeyInContainer(e, popoverRef.current);
  }

  if (!open) return null;

  const content = (
    <>
      {showBackdrop && (
        <div
          className={backdropClassName}
          onClick={() => onCloseRef.current()}
          aria-hidden="true"
        />
      )}
      <div
        ref={popoverRef}
        popover="manual"
        className={className}
        style={floatingStyle}
        role="dialog"
        aria-modal="true"
        aria-label={ariaLabel}
        aria-labelledby={ariaLabelledBy}
        tabIndex={-1}
        onKeyDown={handleKeyDown}
        onPointerEnter={onPointerEnter}
        onPointerLeave={onPointerLeave}
      >
        {children}
      </div>
    </>
  );

  return typeof document !== "undefined"
    ? createPortal(content, document.body)
    : content;
}
