import { useEffect, useState } from "react";
import { useBlocker } from "react-router";
import { Dialog } from "../components/ui/Dialog";
import { useActivity } from "./ActivityProvider";

export function NavigationGuard() {
  const { hasActiveTimer, hasGuardedActivity, activeReason } = useActivity();
  const [timerBlockedNotice, setTimerBlockedNotice] = useState<string | null>(
    null,
  );

  const blocker = useBlocker(({ currentLocation, nextLocation }) => {
    if (!hasGuardedActivity) return false;
    return (
      currentLocation.pathname !== nextLocation.pathname ||
      currentLocation.search !== nextLocation.search
    );
  });

  useEffect(() => {
    if (blocker.state === "blocked" && hasActiveTimer) {
      blocker.reset();
      setTimerBlockedNotice(
        "Finish or cancel the active solve before leaving this screen.",
      );
    }
  }, [blocker, hasActiveTimer]);

  useEffect(() => {
    if (!hasActiveTimer && timerBlockedNotice) {
      setTimerBlockedNotice(null);
    }
  }, [hasActiveTimer, timerBlockedNotice]);

  useEffect(() => {
    if (!timerBlockedNotice) return;
    const id = window.setTimeout(() => setTimerBlockedNotice(null), 4000);
    return () => window.clearTimeout(id);
  }, [timerBlockedNotice]);

  return (
    <>
      {timerBlockedNotice && (
        <div role="alert" className="error-banner navigation-guard-banner">
          <span>{timerBlockedNotice}</span>
          <button type="button" onClick={() => setTimerBlockedNotice(null)}>
            Dismiss
          </button>
        </div>
      )}
      <Dialog
        open={blocker.state === "blocked" && !hasActiveTimer}
        onClose={() => blocker.reset?.()}
        ariaLabelledBy="nav-guard-title"
      >
        <h2 id="nav-guard-title">Leave active session?</h2>
        <p>
          {activeReason
            ? `${activeReason} is still active. Leave this screen anyway?`
            : "An active session is open. Leave this screen anyway?"}
        </p>
        <div className="dialog-actions">
          <button
            type="button"
            autoFocus
            onClick={() => blocker.reset?.()}
          >
            Stay
          </button>
          <button
            type="button"
            onClick={() => blocker.proceed?.()}
          >
            Leave
          </button>
        </div>
      </Dialog>
    </>
  );
}
