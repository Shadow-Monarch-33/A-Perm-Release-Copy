import { useEffect, useLayoutEffect, useRef, useState } from "react";
import {
  Download,
  LogOut,
  Moon,
  RefreshCw,
  Settings,
  ShieldAlert,
  Sun,
  X,
} from "lucide-react";
import { useOptionalAccount, type SignOutMode } from "../../accounts/AccountProvider";
import { maskEmail } from "../../accounts/syncEngine";
import type {
  ImportCategory,
  ImportManifest,
  ImportPreview,
} from "../../accounts/types";
import { useActivity } from "../../app/ActivityProvider";
import { LegacyProfileLink } from "./PublicCuberCard";

export function AccountDrawer({
  open,
  logoutOnly = false,
  theme,
  onToggleTheme,
  onOpenSettings,
  onClose,
}: {
  open: boolean;
  logoutOnly?: boolean;
  theme: "light" | "dark";
  onToggleTheme: () => void;
  onOpenSettings: () => void;
  onClose: () => void;
}) {
  const account = useOptionalAccount();
  const activity = useActivity();
  const drawerRef = useRef<HTMLDialogElement>(null);

  const [busy, setBusy] = useState(false);
  const [manualSync, setManualSync] = useState(false);
  const [importPreviewFailed, setImportPreviewFailed] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [importPreview, setImportPreview] = useState<ImportPreview | null>(null);
  const [selectedCategories, setSelectedCategories] = useState<
    Set<ImportCategory>
  >(new Set());
  const [importResult, setImportResult] = useState<ImportManifest | null>(null);

  const [confirmSignOutPending, setConfirmSignOutPending] = useState(false);
  const [manageExpanded, setManageExpanded] = useState(false);
  const [confirmDeleteOpen, setConfirmDeleteOpen] = useState(false);
  const [deleteOtpSent, setDeleteOtpSent] = useState(false);
  const [deleteOtp, setDeleteOtp] = useState("");
  const [deleteConfirmText, setDeleteConfirmText] = useState("");

  const drawerOpen = open && account?.scope.kind === "account";
  useLayoutEffect(() => {
    const drawer = drawerRef.current;
    if (!drawerOpen || !drawer) return;
    // The modal top layer escapes route animation stacking and inerts the app.
    drawer.showModal();
    return () => drawer.close();
  }, [drawerOpen]);

  useEffect(() => {
    if (!open) {
      setError("");
      setNotice("");
      setConfirmSignOutPending(false);
      setManageExpanded(false);
      setConfirmDeleteOpen(false);
      setDeleteOtpSent(false);
      setDeleteOtp("");
      setDeleteConfirmText("");
      setSelectedCategories(new Set());
      setImportResult(null);
    }
  }, [open]);

  const previewGuestImport = account?.previewImport;
  const activeAccountId = account?.scope.kind === "account" ? account.scope.accountId : null;
  const dataVersion = account?.dataVersion;
  useEffect(() => {
    if (!open || logoutOnly || !previewGuestImport || !activeAccountId) {
      setImportPreview(null);
      setImportPreviewFailed(false);
      return;
    }
    let cancelled = false;
    void previewGuestImport().then((preview) => {
      if (cancelled) return;
      setImportPreview(preview);
      setImportPreviewFailed(false);
    }).catch(() => {
      if (cancelled) return;
      setImportPreview(null);
      setImportPreviewFailed(true);
    });
    return () => { cancelled = true; };
  }, [open, logoutOnly, previewGuestImport, activeAccountId, dataVersion]);

  if (!open || !account || account.scope.kind !== "account") return null;

  const lockState = {
    timerActive: activity.isLocked,
    roomActive: false,
    uncommittedWrites: false,
  };

  const conflictedOps = account.outboxOps.filter(
    (o) => o.status === "paused_conflict",
  );
  const unsyncedCount = account.outboxOps.length - conflictedOps.length;
  const hasPending = account.outboxOps.length > 0;

  async function handleRetrySync() {
    if (!account?.syncStatus.canRetry || manualSync || busy) return;
    setManualSync(true);
    setError("");
    setNotice("");
    try {
      if (!(await account.syncNow())) {
        setError("Couldn't sync just now. Your changes are still saved on this device.");
      }
    } catch {
      setError("Couldn't sync just now. Your changes are still saved on this device.");
    } finally {
      setManualSync(false);
    }
  }

  async function handleConflict(opId: string, choice: "accept_server" | "reapply_local") {
    if (!account || busy || manualSync) return;
    setBusy(true);
    setError("");
    setNotice("");
    try {
      await account.resolveConflict(opId, choice);
    } catch {
      setError("Couldn't resolve this conflict. Try again.");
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
      setSelectedCategories(new Set());
      setNotice(
        `Imported ${res.importedCount} records. Guest data remains on this device.`,
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : "Guest import failed.");
    } finally {
      setBusy(false);
    }
  }

  async function handleExport(): Promise<boolean> {
    if (!account) return false;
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
      return true;
    } catch (err) {
      setError(err instanceof Error ? err.message : "Export failed.");
      return false;
    } finally {
      setBusy(false);
    }
  }

  async function handleSignOut(
    modeArg: SignOutMode,
  ) {
    if (!account) return;
    setBusy(true);
    setError("");
    try {
      if (modeArg === "export_then_remove") {
        const exported = await handleExport();
        if (!exported) return;
      }
      const res = await account.signOut(modeArg, lockState);
      if (res.hasUnsyncedChanges) {
        setConfirmSignOutPending(true);
      } else if (!res.ok) {
        setError(res.error ?? "Could not sign out.");
      } else {
        setConfirmSignOutPending(false);
        onClose();
      }
    } catch {
      setError("Could not sign out. Try again.");
    } finally {
      setBusy(false);
    }
  }

  async function handleSendDeleteOtp() {
    if (!account) return;
    setBusy(true);
    setError("");
    setNotice("");
    try {
      await account.sendDeleteOtp();
      setDeleteOtpSent(true);
      setNotice("Sent a fresh 6-digit confirmation code to your email.");
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Could not send confirmation code.",
      );
    } finally {
      setBusy(false);
    }
  }

  async function handleDeleteAccount() {
    if (!account) return;
    if (!/^\d{6}$/.test(deleteOtp.trim())) {
      setError("Enter the 6-digit verification code sent to your email.");
      return;
    }
    if (deleteConfirmText.trim().toUpperCase() !== "DELETE") {
      setError('Type "DELETE" to confirm permanent account deletion.');
      return;
    }
    setBusy(true);
    setError("");
    try {
      const res = await account.deleteCloudAccount(deleteOtp, lockState);
      if (!res.ok) {
        setError(res.error ?? "Account deletion failed.");
      } else {
        onClose();
      }
    } finally {
      setBusy(false);
    }
  }

  return (
    <dialog
      ref={drawerRef}
      className={`v3-drawer-backdrop${logoutOnly ? " is-logout" : ""}`}
      aria-labelledby="v3-account-drawer-title"
      tabIndex={-1}
      data-testid="v3-account-drawer"
      onCancel={(e) => {
        e.preventDefault();
        if (!busy) onClose();
      }}
      onClick={(e) => {
        if (e.target === e.currentTarget && !busy) onClose();
      }}
    >
      <div className={`v3-account-drawer${logoutOnly ? " is-logout" : ""}`}>
        <div className="v3-account-drawer-head">
          <h2 id="v3-account-drawer-title">{logoutOnly ? "Log out?" : "Account"}</h2>
          {!logoutOnly && <button
            type="button"
            className="v3-icon-btn"
            onClick={onClose}
            disabled={busy}
            aria-label="Close account drawer"
          >
            <X size={16} />
          </button>}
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

        {!logoutOnly && <div className="v3-account-drawer-body">
          {/* 1. Profile & Sync */}
          <section className="v3-drawer-section" aria-label="Profile and sync">
            <h3 className="v3-drawer-label">Profile &amp; Sync</h3>
            <div className="v3-account-status-card">
              <div>
                <strong data-testid="v3-account-masked-email">
                  {maskEmail(account.scope.email)}
                </strong>
                <p className="v3-muted-note" data-testid="v3-account-sync-status" role="status" aria-live="polite">
                  {manualSync ? "Syncing…" : account.syncStatus.label}
                  {!manualSync && account.syncStatus.errorMessage
                    ? ` — ${account.syncStatus.errorMessage}`
                    : ""}
                </p>
              </div>
              {account.syncStatus.canRetry && (
                <button
                  type="button"
                  className="v3-pill-btn"
                  data-testid="v3-account-sync-retry"
                  disabled={busy || manualSync}
                  onClick={() => void handleRetrySync()}
                >
                  <RefreshCw size={13} aria-hidden="true" />
                  <span>{manualSync ? "Syncing…" : "Retry sync"}</span>
                </button>
              )}
            </div>

            {conflictedOps.length > 0 && (
              <div className="v3-account-conflicts" data-testid="v3-account-conflicts">
                <h4>Sync conflicts ({conflictedOps.length})</h4>
                {conflictedOps.map((op) => (
                  <div key={op.opId} className="v3-account-conflict-row">
                    <span>
                      {op.kind} · {op.conflictReason ?? "Modified elsewhere"}
                    </span>
                    <div className="v3-account-actions-row">
                      <button
                        type="button"
                        className="v3-pill-btn"
                        disabled={busy || manualSync || account.syncStatus.state === "offline"}
                        onClick={() => void handleConflict(op.opId, "accept_server")}
                      >
                        Keep server
                      </button>
                      <button
                        type="button"
                        className="v3-pill-btn"
                        disabled={busy || manualSync || account.syncStatus.state === "offline"}
                        onClick={() => void handleConflict(op.opId, "reapply_local")}
                      >
                        Reapply mine
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}

            {importPreviewFailed && (
              <p className="v3-muted-note">Couldn’t check this device’s guest data. Reopen Account to try again.</p>
            )}
            {importPreview && importPreview.totalEligible > 0 && (
              <div className="v3-account-import" data-testid="v3-account-import-box">
                <h4>Device guest data</h4>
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
                    className="v3-pill-btn"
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
          </section>

          {/* 2. Appearance */}
          <section className="v3-drawer-section" aria-label="Appearance">
            <h3 className="v3-drawer-label">Appearance</h3>
            <div className="v3-drawer-row">
              <span>Theme</span>
              <button
                type="button"
                className="v3-pill-btn"
                data-testid="v3-drawer-theme-toggle"
                onClick={onToggleTheme}
              >
                {theme === "light" ? (
                  <>
                    <Moon size={14} aria-hidden="true" />
                    <span>Dark</span>
                  </>
                ) : (
                  <>
                    <Sun size={14} aria-hidden="true" />
                    <span>Light</span>
                  </>
                )}
              </button>
            </div>
          </section>

          <LegacyProfileLink key={account.scope.accountId} accountId={account.scope.accountId} />

          {/* 3. Settings & Account Management */}
          <section className="v3-drawer-section" aria-label="Settings and data">
            <h3 className="v3-drawer-label">Settings</h3>
            <div className="v3-account-actions-col">
              <button
                type="button"
                className="v3-pill-btn v3-drawer-full-btn"
                data-testid="v3-drawer-settings-btn"
                disabled={busy}
                onClick={() => {
                  onClose();
                  onOpenSettings();
                }}
              >
                <Settings size={14} aria-hidden="true" />
                <span>Preferences &amp; Backup</span>
              </button>

              <button
                type="button"
                className="v3-pill-btn v3-drawer-full-btn"
                data-testid="v3-account-export-btn"
                disabled={busy}
                onClick={() => void handleExport()}
              >
                <Download size={14} aria-hidden="true" />
                <span>Export account data (JSON)</span>
              </button>

              <button
                type="button"
                className="v3-pill-btn v3-drawer-full-btn"
                data-testid="v3-drawer-manage-toggle"
                aria-expanded={manageExpanded}
                onClick={() => setManageExpanded((v) => !v)}
              >
                {manageExpanded ? "Hide account deletion" : "Manage account & deletion"}
              </button>

              {manageExpanded && (
                <div className="v3-drawer-manage-panel">
                  {!confirmDeleteOpen ? (
                    <button
                      type="button"
                      className="v3-pill-btn is-danger v3-drawer-full-btn"
                      data-testid="v3-account-delete-open"
                      onClick={() => setConfirmDeleteOpen(true)}
                    >
                      Delete cloud account…
                    </button>
                  ) : (
                    <div className="v3-account-delete-box" data-testid="v3-account-delete-box">
                      <p className="v3-muted-note v3-delete-warning">
                        <ShieldAlert size={15} />
                        <span>
                          Permanently deletes your cloud account, purges synced data,
                          and removes local copies. Guest records remain untouched.
                        </span>
                      </p>
                      {!deleteOtpSent ? (
                        <div className="v3-account-actions-row">
                          <button
                            type="button"
                            className="v3-pill-btn"
                            data-testid="v3-account-delete-send-otp"
                            disabled={busy}
                            onClick={() => void handleSendDeleteOtp()}
                          >
                            {busy ? "Sending…" : "Send fresh verification code"}
                          </button>
                          <button
                            type="button"
                            className="v3-pill-btn"
                            disabled={busy}
                            onClick={() => setConfirmDeleteOpen(false)}
                          >
                            Cancel
                          </button>
                        </div>
                      ) : (
                        <>
                          <label htmlFor="v3-account-delete-otp">
                            Fresh 6-digit email code
                          </label>
                          <input
                            id="v3-account-delete-otp"
                            type="text"
                            inputMode="numeric"
                            maxLength={6}
                            data-testid="v3-account-delete-otp-input"
                            value={deleteOtp}
                            onChange={(e) =>
                              setDeleteOtp(
                                e.target.value.replace(/\D/g, "").slice(0, 6),
                              )
                            }
                            placeholder="6-digit code"
                            autoComplete="one-time-code"
                          />
                          <label htmlFor="v3-account-delete-confirm-text">
                            Type DELETE to confirm
                          </label>
                          <input
                            id="v3-account-delete-confirm-text"
                            type="text"
                            data-testid="v3-account-delete-input"
                            value={deleteConfirmText}
                            onChange={(e) => setDeleteConfirmText(e.target.value)}
                            placeholder="DELETE"
                          />
                          <div className="v3-account-actions-row">
                            <button
                              type="button"
                              className="v3-pill-btn is-danger"
                              data-testid="v3-account-delete-confirm"
                              disabled={
                                busy ||
                                deleteOtp.length !== 6 ||
                                deleteConfirmText.trim().toUpperCase() !== "DELETE"
                              }
                              onClick={() => void handleDeleteAccount()}
                            >
                              {busy ? "Deleting…" : "Confirm permanent delete"}
                            </button>
                            <button
                              type="button"
                              className="v3-pill-btn"
                              disabled={busy}
                              onClick={() => {
                                setConfirmDeleteOpen(false);
                                setDeleteOtpSent(false);
                                setDeleteOtp("");
                                setDeleteConfirmText("");
                              }}
                            >
                              Cancel
                            </button>
                          </div>
                        </>
                      )}
                    </div>
                  )}
                </div>
              )}
            </div>
          </section>
        </div>}

        {/* Sign out options are shared by account management and the quick entry. */}
        <footer className="v3-account-drawer-foot">
          {!(confirmSignOutPending || (logoutOnly && hasPending)) ? (
            <>
              {logoutOnly && <p className="v3-logout-copy">Your synced solves stay in your account.</p>}
              <div className={logoutOnly ? "v3-logout-actions" : undefined}>
                {logoutOnly && <button type="button" className="v3-pill-btn" onClick={onClose} disabled={busy}
                  aria-label="Cancel logout">Cancel</button>}
                <button
                  type="button"
                  className={logoutOnly ? "v3-btn-primary" : "v3-pill-btn v3-drawer-full-btn"}
                  data-testid="v3-account-signout-btn"
                  disabled={busy}
                  onClick={() => {
                    if (hasPending) {
                      setConfirmSignOutPending(true);
                    } else {
                      void handleSignOut("if_clean");
                    }
                  }}
                >
                  {!logoutOnly && <LogOut size={14} aria-hidden="true" />}
                  <span>{logoutOnly ? "Log out" : "Sign out from this device"}</span>
                </button>
              </div>
            </>
          ) : (
            <div className="v3-account-signout-guard" data-testid="v3-account-signout-guard">
              <p className="v3-muted-note">
                You have {[
                  unsyncedCount > 0 && `${unsyncedCount} unsynced ${unsyncedCount === 1 ? "change" : "changes"}`,
                  conflictedOps.length > 0 && `${conflictedOps.length} sync ${conflictedOps.length === 1 ? "conflict" : "conflicts"}`,
                ].filter(Boolean).join(" and ") || "unsynced changes"}.
              </p>
              <div className={logoutOnly ? "v3-logout-stack" : "v3-account-actions-row"}>
                <button
                  type="button"
                  className={logoutOnly ? "v3-btn-primary" : "v3-pill-btn"}
                  data-testid="v3-signout-sync-first"
                  disabled={busy}
                  onClick={() => void handleSignOut("sync_first")}
                >
                  {logoutOnly ? "Sync & log out" : "Sync then sign out"}
                </button>
                <button
                  type="button"
                  className="v3-pill-btn"
                  data-testid="v3-signout-export-remove"
                  disabled={busy}
                  onClick={() => void handleSignOut("export_then_remove")}
                >
                  {logoutOnly ? "Export backup & log out" : "Export & remove"}
                </button>
                {logoutOnly ? <div className="v3-logout-choice-foot">
                  <button type="button" className="v3-link-btn" onClick={onClose} disabled={busy}
                    aria-label="Cancel logout">Cancel</button>
                  <button type="button" className="v3-link-btn is-danger" data-testid="v3-signout-discard"
                    disabled={busy} onClick={() => void handleSignOut("discard")}>Discard &amp; log out</button>
                </div> : <button
                  type="button"
                  className="v3-pill-btn is-danger"
                  data-testid="v3-signout-discard"
                  disabled={busy}
                  onClick={() => void handleSignOut("discard")}
                >
                  Discard unsynced
                </button>}
              </div>
            </div>
          )}
        </footer>
      </div>
    </dialog>
  );
}
