import { useSyncExternalStore } from "react";
import { useActivity } from "../app/ActivityProvider";
import {
  applyPwaUpdate,
  dismissPwaUpdate,
  getPwaSnapshot,
  subscribePwa,
} from "./register";

export function UpdateNotice() {
  const pwa = useSyncExternalStore(subscribePwa, getPwaSnapshot);
  const activity = useActivity();

  if (!pwa.needRefresh) return null;

  const blocked = activity.hasGuardedActivity;

  return (
    <div
      className="pwa-update-notice"
      role="status"
      aria-live="polite"
      data-testid="pwa-update-notice"
    >
      <div className="pwa-update-copy">
        <strong>Update ready</strong>
        <span>
          {blocked
            ? "Finish your active solve or battle room before updating."
            : "A newer version of A Perm is ready to load."}
        </span>
      </div>
      <div className="pwa-update-actions">
        <button
          type="button"
          className="text-button pwa-update-btn"
          disabled={blocked || pwa.applying}
          onClick={() => void applyPwaUpdate()}
        >
          {pwa.applying ? "Updating…" : "Update now"}
        </button>
        <button
          type="button"
          className="text-button"
          disabled={pwa.applying}
          onClick={dismissPwaUpdate}
        >
          Later
        </button>
      </div>
    </div>
  );
}
