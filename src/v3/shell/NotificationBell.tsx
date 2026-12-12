import { lazy, Suspense, useCallback, useEffect, useId, useRef, useState } from "react";
import { Bell, X } from "lucide-react";
import { socialApi } from "../social/socialApi";
import { useInboxSignal } from "../social/shared";
import "./notificationBell.css";

const NotificationInbox = lazy(() => import("../social/NotificationInbox"));

export function NotificationBell({ viewer, disabled, onSignIn }: {
  viewer: string;
  disabled: boolean;
  onSignIn: () => void;
}) {
  const [open, setOpen] = useState(false);
  const [unread, setUnread] = useState(0);
  const request = useRef(0);
  const refreshUnread = useCallback(() => {
    if (!viewer || disabled) return;
    const seq = ++request.current;
    void socialApi.unreadCount().then(count => {
      if (seq === request.current) setUnread(count);
    }).catch(() => { /* Keep the last count during a temporary outage. */ });
  }, [viewer, disabled]);
  useInboxSignal(disabled ? null : viewer, refreshUnread);

  useEffect(() => {
    setUnread(0);
    if (!viewer || disabled) return;
    refreshUnread();
    const tick = window.setInterval(() => {
      if (document.visibilityState === "visible") refreshUnread();
    }, 30_000);
    return () => { window.clearInterval(tick); ++request.current; };
  }, [viewer, disabled, refreshUnread]);
  const badge = !disabled && unread > 0 ? (unread > 9 ? "9+" : String(unread)) : null;
  const label = badge ? `Notifications (${badge} unread)` : "Notifications";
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
    const onEscape = (event: KeyboardEvent) => {
      if (event.key !== "Escape" || event.defaultPrevented) return;
      event.preventDefault();
      setOpen(false);
      trigger.current?.focus({ preventScroll: true });
    };
    document.addEventListener("pointerdown", onOutside);
    document.addEventListener("keydown", onEscape);
    return () => {
      document.removeEventListener("pointerdown", onOutside);
      document.removeEventListener("keydown", onEscape);
    };
  }, [open, disabled]);

  function dismiss() {
    setOpen(false);
    trigger.current?.focus({ preventScroll: true });
  }

  return (
    <div className="v3-notifications" ref={root}>
      <button ref={trigger} type="button" className="v3-icon-btn v3-topbar-notifications" disabled={disabled}
        onClick={() => setOpen(value => !value)} aria-label={label} title={label}
        aria-haspopup="dialog" aria-expanded={open && !disabled} aria-controls={open && !disabled ? id : undefined}
        data-testid="v3-topbar-notifications">
        <Bell size={18} strokeWidth={2.25} aria-hidden="true" />
        {badge && <span className="v3-notification-badge" aria-hidden="true"
          data-testid="v3-notification-badge">{badge}</span>}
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
              <NotificationInbox viewer={viewer} onChanged={refreshUnread} onSignIn={() => { dismiss(); onSignIn(); }} />
            </Suspense>
          </div>
        </section>
      )}
    </div>
  );
}
