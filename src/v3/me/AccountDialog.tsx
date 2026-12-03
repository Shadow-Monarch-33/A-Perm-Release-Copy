import { useEffect, useState } from "react";
import { X } from "lucide-react";
import { useOptionalAccount } from "../../accounts/AccountProvider";
import { maskEmail } from "../../accounts/syncEngine";
import type {
  ImportCategory,
  ImportManifest,
  ImportPreview,
} from "../../accounts/types";
import { useActivity } from "../../app/ActivityProvider";

export function AccountDialog({
  open,
  onClose,
}: {
  open: boolean;
  onClose: () => void;
}) {
  const account = useOptionalAccount();
  const activity = useActivity();

  const [email, setEmail] = useState("");
  const [step, setStep] = useState<"email" | "otp">("email");
  const [otp, setOtp] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [resendCooldown, setResendCooldown] = useState(0);

  const [importPreview, setImportPreview] = useState<ImportPreview | null>(null);
  const [selectedCategories, setSelectedCategories] = useState<
    Set<ImportCategory>
  >(new Set());
  const [importResult, setImportResult] = useState<ImportManifest | null>(null);

  const [confirmSignOutPending, setConfirmSignOutPending] = useState(false);
  const [confirmDeleteOpen, setConfirmDeleteOpen] = useState(false);
  const [deleteConfirmText, setDeleteConfirmText] = useState("");

  useEffect(() => {
    if (!open) {
      setError("");
      setNotice("");
      setConfirmSignOutPending(false);
      setConfirmDeleteOpen(false);
      setDeleteConfirmText("");
    }
  }, [open]);

  useEffect(() => {
    if (resendCooldown <= 0) return;
    const t = window.setTimeout(() => setResendCooldown((c) => c - 1), 1000);
    return () => window.clearTimeout(t);
  }, [resendCooldown]);

  useEffect(() => {
    if (!open || !account || account.scope.kind !== "account") {
      setImportPreview(null);
      return;
    }
    void account.previewImport().then((preview) => {
      setImportPreview(preview);
    });
  }, [open, account, account?.scope.kind]);

  if (!open || !account) return null;

  const lockState = {
    timerActive: activity.isLocked,
    roomActive: false,
    uncommittedWrites: false,
  };

  async function handleSendOtp(e: React.FormEvent) {
    e.preventDefault();
    if (!account) return;
    setError("");
    setNotice("");
    setBusy(true);
    try {
      await account.sendOtp(email);
      setStep("otp");
      setResendCooldown(30);
      setNotice("If this email is valid, a 6-digit code has been sent.");
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Could not send sign-in code.",
      );
    } finally {
      setBusy(false);
    }
  }

  async function handleVerifyOtp(e: React.FormEvent) {
    e.preventDefault();
    if (!account) return;
    setError("");
    setNotice("");
    setBusy(true);
    try {
      await account.verifyOtp(email, otp);
      setOtp("");
      setStep("email");
      setNotice("Signed in and synced.");
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Code invalid or expired. Request a new code.",
      );
    } finally {
      setBusy(false);
    }
  }

  async function handleRunImport() {
    if (!account || selectedCategories.size === 0) return;
    setBusy(true);
    setError("");
    try {
      const res = await account.runImport([...selectedCategories]);
      setImportResult(res);
      setNotice(
        `Imported ${res.importedCount} records. Guest data remains on this device.`,
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : "Guest import failed.");
    } finally {
      setBusy(false);
    }
  }

  async function handleExport() {
    if (!account) return;
    setBusy(true);
    setError("");
    try {
      const exp = await account.exportAccountBackup();
      const blob = new Blob([exp.json], { type: "application/json" });
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = exp.filename;
      a.click();
      URL.revokeObjectURL(url);
      setNotice(
        exp.reflectsServer
          ? "Exported confirmed server snapshot."
          : `Exported local account state (${exp.pendingCount} pending, ${exp.conflictedCount} conflicts).`,
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : "Export failed.");
    } finally {
      setBusy(false);
    }
  }

  async function handleSignOut(
    mode: "sync_first" | "export_then_remove" | "discard",
  ) {
    if (!account) return;
    setBusy(true);
    setError("");
    try {
      if (mode === "export_then_remove") {
        await handleExport();
      }
      const res = await account.signOut(mode, lockState);
      if (!res.ok) {
        setError(res.error ?? "Could not sign out.");
      } else {
        setConfirmSignOutPending(false);
        onClose();
      }
    } finally {
      setBusy(false);
    }
  }

  async function handleDeleteAccount() {
    if (!account) return;
    if (deleteConfirmText.trim().toUpperCase() !== "DELETE") {
      setError('Type "DELETE" to confirm cloud account deletion.');
      return;
    }
    setBusy(true);
    setError("");
    try {
      const res = await account.deleteCloudAccount(lockState);
      if (!res.ok) {
        setError(res.error ?? "Account deletion failed.");
      } else {
        onClose();
      }
    } finally {
      setBusy(false);
    }
  }

  const conflictedOps = account.outboxOps.filter(
    (o) => o.status === "paused_conflict",
  );
  const hasPending =
    account.syncStatus.pendingCount > 0 ||
    account.syncStatus.conflictedCount > 0;

  return (
    <div
      className="v3-dialog-backdrop"
      role="presentation"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div
        className="v3-dialog v3-account-dialog"
        role="dialog"
        aria-modal="true"
        aria-labelledby="v3-account-dialog-title"
        data-testid="v3-account-dialog"
      >
        <div className="v3-account-dialog-head">
          <h2 id="v3-account-dialog-title">
            {account.scope.kind === "account"
              ? "Account & Sync"
              : "Sync my solves"}
          </h2>
          <button
            type="button"
            className="v3-icon-btn"
            onClick={onClose}
            aria-label="Close account dialog"
          >
            <X size={16} />
          </button>
        </div>

        {error && (
          <p className="v3-account-alert is-error" role="alert">
            {error}
          </p>
        )}
        {notice && (
          <p className="v3-account-alert is-notice" role="status">
            {notice}
          </p>
        )}

        {account.scope.kind === "guest" ? (
          <div className="v3-account-section">
            <p className="v3-muted-note">
              Optional private backup across devices. Your local guest solves stay
              on this device unless you choose to import them.
            </p>
            {!account.configured ? (
              <p className="v3-muted-note">
                Account sync is not configured in this local build.
              </p>
            ) : step === "email" ? (
              <form onSubmit={(e) => void handleSendOtp(e)} className="v3-account-form">
                <label htmlFor="v3-account-email">Email address</label>
                <input
                  id="v3-account-email"
                  data-testid="v3-account-email-input"
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="you@example.com"
                  autoComplete="email"
                />
                <button
                  type="submit"
                  className="v3-btn-primary"
                  data-testid="v3-account-send-otp"
                  disabled={busy}
                >
                  {busy ? "Sending…" : "Send 6-digit code"}
                </button>
              </form>
            ) : (
              <form onSubmit={(e) => void handleVerifyOtp(e)} className="v3-account-form">
                <label htmlFor="v3-account-otp">6-digit code</label>
                <input
                  id="v3-account-otp"
                  data-testid="v3-account-otp-input"
                  type="text"
                  inputMode="numeric"
                  pattern="[0-9]{6}"
                  maxLength={6}
                  required
                  value={otp}
                  onChange={(e) => setOtp(e.target.value.replace(/\D/g, "").slice(0, 6))}
                  placeholder="123456"
                  autoComplete="one-time-code"
                />
                <div className="v3-account-actions-row">
                  <button
                    type="submit"
                    className="v3-btn-primary"
                    data-testid="v3-account-verify-otp"
                    disabled={busy || otp.length !== 6}
                  >
                    {busy ? "Verifying…" : "Verify & sign in"}
                  </button>
                  <button
                    type="button"
                    className="v3-pill-btn"
                    disabled={busy || resendCooldown > 0}
                    onClick={(e) => void handleSendOtp(e)}
                  >
                    {resendCooldown > 0
                      ? `Resend (${resendCooldown}s)`
                      : "Resend code"}
                  </button>
                  <button
                    type="button"
                    className="v3-link-btn"
                    onClick={() => {
                      setStep("email");
                      setOtp("");
                      setError("");
                    }}
                  >
                    Change email
                  </button>
                </div>
              </form>
            )}
          </div>
        ) : (
          <div className="v3-account-section">
            <div className="v3-account-status-card">
              <div>
                <strong data-testid="v3-account-masked-email">
                  {maskEmail(account.scope.email)}
                </strong>
                <p className="v3-muted-note" data-testid="v3-account-sync-status">
                  {account.syncStatus.label}
                  {account.syncStatus.errorMessage
                    ? ` — ${account.syncStatus.errorMessage}`
                    : ""}
                </p>
              </div>
              <button
                type="button"
                className="v3-pill-btn"
                data-testid="v3-account-sync-now"
                disabled={busy}
                onClick={() => void account.syncNow()}
              >
                {account.syncStatus.state === "needs_attention"
                  ? "Retry sync"
                  : "Sync now"}
              </button>
            </div>

            {conflictedOps.length > 0 && (
              <div className="v3-account-conflicts" data-testid="v3-account-conflicts">
                <h3>Sync conflicts ({conflictedOps.length})</h3>
                {conflictedOps.map((op) => (
                  <div key={op.opId} className="v3-account-conflict-row">
                    <span>
                      {op.kind} · {op.conflictReason ?? "Modified elsewhere"}
                    </span>
                    <div className="v3-account-actions-row">
                      <button
                        type="button"
                        className="v3-pill-btn"
                        onClick={() =>
                          void account.resolveConflict(op.opId, "accept_server")
                        }
                      >
                        Keep server
                      </button>
                      <button
                        type="button"
                        className="v3-pill-btn"
                        onClick={() =>
                          void account.resolveConflict(op.opId, "reapply_local")
                        }
                      >
                        Reapply mine
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}

            {importPreview && importPreview.totalEligible > 0 && (
              <div className="v3-account-import" data-testid="v3-account-import-box">
                <h3>Device guest data</h3>
                <p className="v3-muted-note">
                  Keep separate by default, or select categories to copy into your
                  account. Guest records remain on this device.
                </p>
                <div className="v3-account-import-list">
                  {importPreview.categories
                    .filter((c) => c.eligibleCount > 0)
                    .map((c) => (
                      <label key={c.category} className="v3-account-check">
                        <input
                          type="checkbox"
                          checked={selectedCategories.has(c.category)}
                          onChange={(e) => {
                            setSelectedCategories((prev) => {
                              const next = new Set(prev);
                              if (e.target.checked) next.add(c.category);
                              else next.delete(c.category);
                              return next;
                            });
                          }}
                        />
                        <span>
                          {c.label} ({c.eligibleCount})
                        </span>
                      </label>
                    ))}
                </div>
                <div className="v3-account-actions-row">
                  <button
                    type="button"
                    className="v3-pill-btn"
                    data-testid="v3-account-import-btn"
                    disabled={busy || selectedCategories.size === 0}
                    onClick={() => void handleRunImport()}
                  >
                    Import selected
                  </button>
                  <button
                    type="button"
                    className="v3-link-btn"
                    data-testid="v3-account-keep-separate"
                    onClick={() => setSelectedCategories(new Set())}
                  >
                    Keep separate
                  </button>
                </div>
                {importResult && (
                  <p className="v3-muted-note">
                    Imported {importResult.importedCount}, skipped{" "}
                    {importResult.skippedIdentical} identical,{" "}
                    {importResult.skippedTombstones} deleted,{" "}
                    {importResult.quarantined.length} quarantined.
                  </p>
                )}
              </div>
            )}

            <div className="v3-account-actions-col">
              <button
                type="button"
                className="v3-pill-btn"
                data-testid="v3-account-export-btn"
                disabled={busy}
                onClick={() => void handleExport()}
              >
                Export account data (JSON)
              </button>

              {!confirmSignOutPending ? (
                <button
                  type="button"
                  className="v3-pill-btn"
                  data-testid="v3-account-signout-btn"
                  disabled={busy}
                  onClick={() => {
                    if (hasPending) {
                      setConfirmSignOutPending(true);
                    } else {
                      void handleSignOut("discard");
                    }
                  }}
                >
                  Sign out from this device
                </button>
              ) : (
                <div className="v3-account-signout-guard" data-testid="v3-account-signout-guard">
                  <p className="v3-muted-note">
                    You have {account.syncStatus.pendingCount} unsynced changes
                    {account.syncStatus.conflictedCount > 0
                      ? ` and ${account.syncStatus.conflictedCount} conflicts`
                      : ""}
                    .
                  </p>
                  <div className="v3-account-actions-row">
                    <button
                      type="button"
                      className="v3-pill-btn"
                      data-testid="v3-signout-sync-first"
                      disabled={busy}
                      onClick={() => void handleSignOut("sync_first")}
                    >
                      Sync then sign out
                    </button>
                    <button
                      type="button"
                      className="v3-pill-btn"
                      data-testid="v3-signout-export-remove"
                      disabled={busy}
                      onClick={() => void handleSignOut("export_then_remove")}
                    >
                      Export &amp; remove
                    </button>
                    <button
                      type="button"
                      className="v3-pill-btn is-danger"
                      data-testid="v3-signout-discard"
                      disabled={busy}
                      onClick={() => void handleSignOut("discard")}
                    >
                      Discard unsynced
                    </button>
                  </div>
                </div>
              )}

              {!confirmDeleteOpen ? (
                <button
                  type="button"
                  className="v3-link-btn is-danger"
                  data-testid="v3-account-delete-open"
                  onClick={() => setConfirmDeleteOpen(true)}
                >
                  Delete cloud account…
                </button>
              ) : (
                <div className="v3-account-delete-box" data-testid="v3-account-delete-box">
                  <p className="v3-muted-note">
                    Permanently disables this cloud account and purges local copies.
                    Guest records remain untouched. Type DELETE to confirm.
                  </p>
                  <input
                    type="text"
                    data-testid="v3-account-delete-input"
                    value={deleteConfirmText}
                    onChange={(e) => setDeleteConfirmText(e.target.value)}
                    placeholder="Type DELETE"
                  />
                  <div className="v3-account-actions-row">
                    <button
                      type="button"
                      className="v3-pill-btn is-danger"
                      data-testid="v3-account-delete-confirm"
                      disabled={busy}
                      onClick={() => void handleDeleteAccount()}
                    >
                      Confirm delete
                    </button>
                    <button
                      type="button"
                      className="v3-link-btn"
                      onClick={() => setConfirmDeleteOpen(false)}
                    >
                      Cancel
                    </button>
                  </div>
                </div>
              )}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
