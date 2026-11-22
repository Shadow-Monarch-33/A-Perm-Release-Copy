import { RefreshCw, X } from "lucide-react";
import type { PublicationSyncStatus } from "./usePublicationSync";

export function PublicationStatus({
  status,
  onRetry,
  onDismiss,
}: {
  status: PublicationSyncStatus;
  onRetry: () => void;
  onDismiss: () => void;
}) {
  if (status.state === "idle" || !status.message) {
    return null;
  }

  const isError = status.state === "error";

  return (
    <div
      className={`publication-status is-${status.state}`}
      role={isError ? "alert" : "status"}
      data-testid="publication-status"
    >
      <span className="publication-status-text">{status.message}</span>
      <div className="publication-status-actions">
        {status.canRetry && (
          <button
            type="button"
            className="text-button publication-retry-btn"
            onClick={onRetry}
          >
            <RefreshCw size={14} />
            <span>Retry publish</span>
          </button>
        )}
        {status.state !== "syncing" && (
          <button
            type="button"
            className="icon-button publication-dismiss-btn"
            aria-label="Dismiss publication status"
            onClick={onDismiss}
          >
            <X size={14} />
          </button>
        )}
      </div>
    </div>
  );
}
