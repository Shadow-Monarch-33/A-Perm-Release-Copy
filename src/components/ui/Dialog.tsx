import {
  useCallback,
  useEffect,
  useId,
  useLayoutEffect,
  useRef,
  type ReactNode,
} from "react";
import { useOptionalInputCoordinator } from "../../input/InputProvider";
import {
  captureFocusOrigin,
  isPointerActivation,
  restoreFocusOrigin,
  trapTabKeyInContainer,
} from "../../input/focus";

let openDialogBodyLocks = 0;
let previousBodyOverflow = "";

function lockBodyScroll(): () => void {
  if (typeof document === "undefined") return () => {};
  if (openDialogBodyLocks === 0) {
    previousBodyOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
  }
  openDialogBodyLocks += 1;
  let released = false;
  return () => {
    if (released) return;
    released = true;
    openDialogBodyLocks = Math.max(0, openDialogBodyLocks - 1);
    if (openDialogBodyLocks === 0) {
      document.body.style.overflow = previousBodyOverflow;
    }
  };
}

export function Dialog({
  open,
  onClose,
  ariaLabelledBy,
  ariaLabel,
  className,
  closeOnBackdrop = true,
  returnFocusTo,
  onRestoreFocus,
  children,
}: {
  open: boolean;
  onClose: () => void;
  ariaLabelledBy?: string;
  ariaLabel?: string;
  className?: string;
  closeOnBackdrop?: boolean;
  returnFocusTo?: HTMLElement | string | (() => HTMLElement | null);
  onRestoreFocus?: (
    origin: HTMLElement | null,
    pointerBackdrop: boolean,
  ) => boolean | void;
  children: ReactNode;
}) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const originRef = useRef<HTMLElement | null>(null);
  const wasOpenRef = useRef(false);
  const pointerBackdropRef = useRef(false);
  const overlayId = useId();
  const coordinator = useOptionalInputCoordinator();

  const onCloseRef = useRef(onClose);
  const returnFocusRef = useRef(returnFocusTo);
  const onRestoreFocusRef = useRef(onRestoreFocus);
  useLayoutEffect(() => {
    onCloseRef.current = onClose;
    returnFocusRef.current = returnFocusTo;
    onRestoreFocusRef.current = onRestoreFocus;
  });

  const restoreOnClose = useCallback(() => {
    const pointerBackdrop = pointerBackdropRef.current;
    pointerBackdropRef.current = false;
    const origin = originRef.current;
    originRef.current = null;
    queueMicrotask(() => {
      if (onRestoreFocusRef.current?.(origin, pointerBackdrop)) {
        return;
      }
      restoreFocusOrigin(origin, returnFocusRef.current);
    });
  }, []);

  const dismiss = useCallback(
    (pointerBackdrop = false) => {
      pointerBackdropRef.current = pointerBackdrop;
      const el = dialogRef.current;
      if (el?.open) {
        el.close();
      } else if (wasOpenRef.current) {
        wasOpenRef.current = false;
        onCloseRef.current();
        restoreOnClose();
      }
    },
    [restoreOnClose],
  );

  useEffect(() => {
    const el = dialogRef.current;
    if (!el) return;

    if (open) {
      if (!wasOpenRef.current) {
        originRef.current = captureFocusOrigin();
        pointerBackdropRef.current = false;
      }
      wasOpenRef.current = true;
      if (!el.open) {
        el.showModal();
      }
      const releaseScroll = lockBodyScroll();
      const unregisterOverlay = coordinator?.registerOverlay({
        id: `dialog-${overlayId}`,
        close: () => dismiss(false),
      });
      return () => {
        unregisterOverlay?.();
        releaseScroll();
      };
    } else if (wasOpenRef.current) {
      wasOpenRef.current = false;
      if (el.open) {
        el.close();
      }
      restoreOnClose();
    }
  }, [open, coordinator, overlayId, dismiss, restoreOnClose]);

  return (
    <dialog
      ref={dialogRef}
      className={className}
      aria-labelledby={ariaLabelledBy}
      aria-label={ariaLabel}
      tabIndex={-1}
      onKeyDown={(e) => trapTabKeyInContainer(e, dialogRef.current)}
      onCancel={(e) => {
        if (e.target !== e.currentTarget) return;
        e.preventDefault();
        dismiss(false);
      }}
      onClose={(event) => {
        // React propagates close from nested dialogs; only this dialog owns its state.
        if (event.target !== event.currentTarget) return;
        if (wasOpenRef.current) {
          wasOpenRef.current = false;
          onCloseRef.current();
          restoreOnClose();
        }
      }}
      onClick={(e) => {
        if (closeOnBackdrop && e.target === dialogRef.current) {
          dismiss(isPointerActivation(e));
        }
      }}
    >
      {children}
    </dialog>
  );
}
