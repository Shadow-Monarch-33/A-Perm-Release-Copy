import { lazy, Suspense, useEffect, useId, useRef, useState } from "react";
import { Bell, X } from "lucide-react";
import "./notificationBell.css";

const NotificationInbox = lazy(() => import("../social/NotificationInbox"));

export function NotificationBell({ viewer, disabled, onSignIn }: {
  viewer: string;
  disabled: boolean;
  onSignIn: () => void;
}) {
  const [open, setOpen] = useState(false);
  const root = useRef<HTMLDivElement>(null);
  const trigger = useRef<HTMLButtonElement>(null);
  const close = useRef<HTMLButtonElement>(null);
  const id = useId();

  useEffect(() => {
    if (disabled) setOpen(false);
  }, [disabled]);

  useEffect(() => {
    if (!open || disabled) return;
    close.current?.focus({ preventScroll: true });
    const onOutside = (event: PointerEvent) => {
      if (event.target instanceof Node && !root.current?.contains(event.target)) setOpen(false);
    };
    document.addEventListener("pointerdown", onOutside);
    return () => document.removeEventListener("pointerdown", onOutside);
  }, [open, disabled]);

  function dismiss() {
    setOpen(false);
    trigger.current?.focus({ preventScroll: true });
  }

  return (
    <div className="v3-notifications" ref={root} onKeyDown={event => {
      if (event.key !== "Escape" || !open) return;
      event.preventDefault();
      event.stopPropagation();
      dismiss();
    }} onBlur={event => {
      if (event.relatedTarget instanceof Node && !event.currentTarget.contains(event.relatedTarget)) setOpen(false);
    }}>
      <button ref={trigger} type="button" className="v3-icon-btn v3-topbar-notifications" disabled={disabled}
        onClick={() => setOpen(value => !value)} aria-label="Notifications" title="Notifications"
        aria-haspopup="dialog" aria-expanded={open && !disabled} aria-controls={open && !disabled ? id : undefined}
        data-testid="v3-topbar-notifications">
        <Bell size={18} strokeWidth={2.25} aria-hidden="true" />
      </button>
      {open && !disabled && (
        <section id={id} role="dialog" aria-label="Notifications" className="soc-shell v3-notification-panel">
          <header className="v3-notification-heading">
            <h2>Notifications</h2>
            <button type="button" ref={close} className="v3-notification-close" onClick={dismiss}
              aria-label="Close notifications"><X size={16} aria-hidden="true" /></button>
          </header>
          <div className="v3-notification-body">
            <Suspense fallback={<p role="status" className="soc-state">Opening your inbox…</p>}>
              <NotificationInbox viewer={viewer} onSignIn={() => { dismiss(); onSignIn(); }} />
            </Suspense>
          </div>
        </section>
      )}
    </div>
  );
}
