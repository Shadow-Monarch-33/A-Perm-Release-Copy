import { useEffect, useState } from "react";
import { Mail, ShieldAlert, X } from "lucide-react";
import { useOptionalAccount } from "../../accounts/AccountProvider";
import type { OAuthProviderId } from "../../accounts/supabaseClient";
import { maskEmail } from "../../accounts/syncEngine";
import type {
  ImportCategory,
  ImportManifest,
  ImportPreview,
} from "../../accounts/types";
import { useActivity } from "../../app/ActivityProvider";

export type AuthModalMode = "signup" | "login";

function GoogleIcon() {
  return (
    <svg width="16" height="16" viewBox="0 0 24 24" aria-hidden="true">
      <path
        fill="currentColor"
        d="M21.35 11.1H12v2.98h5.35c-.23 1.48-1.7 4.34-5.35 4.34a6.2 6.2 0 1 1 0-12.4c1.77 0 2.95.75 3.63 1.4l2.47-2.38C16.52 3.57 14.47 2.7 12 2.7a9.3 9.3 0 1 0 0 18.6c5.37 0 8.93-3.78 8.93-9.1 0-.61-.07-1.08-.16-1.1Z"
      />
    </svg>
  );
}

function GitHubIcon() {
  return (
    <svg width="16" height="16" viewBox="0 0 24 24" aria-hidden="true">
      <path
        fill="currentColor"
        d="M12 2a10 10 0 0 0-3.16 19.49c.5.09.68-.22.68-.48v-1.7c-2.78.6-3.37-1.34-3.37-1.34-.45-1.15-1.11-1.46-1.11-1.46-.91-.62.07-.61.07-.61 1 .07 1.53 1.03 1.53 1.03.9 1.53 2.35 1.09 2.92.83.09-.65.35-1.09.63-1.34-2.22-.25-4.55-1.11-4.55-4.94 0-1.09.39-1.98 1.03-2.68-.1-.25-.45-1.27.1-2.64 0 0 .84-.27 2.75 1.02A9.56 9.56 0 0 1 12 6.84c.85 0 1.71.11 2.51.33 1.91-1.29 2.75-1.02 2.75-1.02.55 1.37.2 2.39.1 2.64.64.7 1.03 1.59 1.03 2.68 0 3.84-2.34 4.68-4.57 4.93.36.31.68.92.68 1.85v2.75c0 .27.18.58.69.48A10 10 0 0 0 12 2Z"
      />
    </svg>
  );
}

export function AccountDialog({
  open,
  initialMode = "login",
  onClose,
}: {
  open: boolean;
  initialMode?: AuthModalMode;
  onClose: () => void;
}) {
  const account = useOptionalAccount();
  const activity = useActivity();

  const [mode, setMode] = useState<AuthModalMode>(initialMode);
  const [email, setEmail] = useState("");
  const [step, setStep] = useState<"email" | "otp">("email");
  const [otp, setOtp] = useState("");
  const [busy, setBusy] = useState(false);
  const [oauthBusy, setOauthBusy] = useState<OAuthProviderId | null>(null);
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
  const [deleteOtpSent, setDeleteOtpSent] = useState(false);
  const [deleteOtp, setDeleteOtp] = useState("");
  const [deleteConfirmText, setDeleteConfirmText] = useState("");

  useEffect(() => {
    if (open) {
      setMode(initialMode);
    }
  }, [open, initialMode]);

  useEffect(() => {
    if (!open) {
      setError("");
      setNotice("");
      setStep("email");
      setOtp("");
      setOauthBusy(null);
      setConfirmSignOutPending(false);
      setConfirmDeleteOpen(false);
      setDeleteOtpSent(false);
      setDeleteOtp("");
      setDeleteConfirmText("");
    }
  }, [open]);

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape" && !busy) {
        onClose();
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [open, busy, onClose]);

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
  }, [open, account, account?.scope.kind, account?.dataVersion]);

  if (!open || !account) return null;

  const lockState = {
    timerActive: activity.isLocked,
    roomActive: false,
    uncommittedWrites: false,
  };

  const activeError = error || account.oauthError;
  const activeNotice = notice || account.oauthNotice;

  function switchAuthMode(nextMode: AuthModalMode) {
    if (busy) return;
    setMode(nextMode);
    setStep("email");
    setOtp("");
    setError("");
    setNotice("");
    account?.clearOAuthFeedback();
  }

  async function handleOAuth(provider: OAuthProviderId) {
    if (!account) return;
    setError("");
    setNotice("");
    account.clearOAuthFeedback();
    setOauthBusy(provider);
    setBusy(true);
    try {
      await account.signInWithOAuth(provider);
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Could not start provider sign-in.",
      );
      setBusy(false);
      setOauthBusy(null);
    }
  }

  async function handleSendOtp(e: React.FormEvent) {
    e.preventDefault();
    if (!account) return;
    setError("");
    setNotice("");
    account.clearOAuthFeedback();
    setBusy(true);
    try {
      const shouldCreateUser = mode === "signup";
      await account.sendOtp(email, { shouldCreateUser });
      setStep("otp");
      setResendCooldown(30);
      setNotice(
        shouldCreateUser
          ? "If this email is valid, a 6-digit sign-up code has been sent."
          : "If an account exists for this email, a 6-digit log-in code has been sent.",
      );
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Could not send verification code.",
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
    modeArg: "sync_first" | "export_then_remove" | "discard",
  ) {
    if (!account) return;
    setBusy(true);
    setError("");
    try {
      if (modeArg === "export_then_remove") {
        await handleExport();
      }
      const res = await account.signOut(modeArg, lockState);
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

  const conflictedOps = account.outboxOps.filter(
    (o) => o.status === "paused_conflict",
  );
  const hasPending =
    account.syncStatus.pendingCount > 0 ||
    account.syncStatus.conflictedCount > 0;

  const isSignup = mode === "signup";
  const providerList: Array<{
    id: OAuthProviderId;
    label: string;
    icon: React.ReactNode;
  }> = [
    { id: "google", label: "Continue with Google", icon: <GoogleIcon /> },
    { id: "github", label: "Continue with GitHub", icon: <GitHubIcon /> },
  ];

  return (
    <div
      className="v3-dialog-backdrop"
      role="presentation"
      onClick={(e) => {
        if (e.target === e.currentTarget && !busy) onClose();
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
          <div>
            <h2 id="v3-account-dialog-title">
              {account.scope.kind === "account"
                ? "Account & Sync"
                : isSignup
                  ? "Create an A Perm account"
                  : "Log in to A Perm"}
            </h2>
          </div>
          <button
            type="button"
            className="v3-icon-btn"
            onClick={onClose}
            disabled={busy}
            aria-label="Close account dialog"
          >
            <X size={16} />
          </button>
        </div>

        {activeError && (
          <p className="v3-account-alert is-error" role="alert">
            {activeError}
          </p>
        )}
        {activeNotice && (
          <p className="v3-account-alert is-notice" role="status">
            {activeNotice}
          </p>
        )}

        {account.scope.kind === "guest" ? (
          <div className="v3-account-section">
            <div
              className="v3-auth-tabs"
              role="tablist"
              aria-label="Account access mode"
            >
              <button
                type="button"
                role="tab"
                aria-selected={isSignup}
                className={`v3-auth-tab ${isSignup ? "is-active" : ""}`}
                data-testid="v3-auth-tab-signup"
                onClick={() => switchAuthMode("signup")}
                disabled={busy}
              >
                Sign Up
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={!isSignup}
                className={`v3-auth-tab ${!isSignup ? "is-active" : ""}`}
                data-testid="v3-auth-tab-login"
                onClick={() => switchAuthMode("login")}
                disabled={busy}
              >
                Log In
              </button>
            </div>

            <p className="v3-muted-note">
              {isSignup
                ? "Optional private backup across devices. Your local guest records stay on this device unless you choose to import them."
                : "Sign in to your existing A Perm account. Local guest solves remain separate unless you choose to import them."}
            </p>

            {!account.configured ? (
              <p className="v3-muted-note" data-testid="v3-account-unconfigured">
                Account sync is not configured in this local build.
              </p>
            ) : (
              <>
                <div className="v3-oauth-stack" aria-label="Third-party sign-in">
                  {providerList.map((p) => {
                    const enabled = account.oauthProviders[p.id];
                    const isLoading = oauthBusy === p.id;
                    return (
                      <div key={p.id} className="v3-oauth-item">
                        <button
                          type="button"
                          className="v3-oauth-btn"
                          data-testid={`v3-oauth-${p.id}-btn`}
                          disabled={!enabled || busy}
                          onClick={() => void handleOAuth(p.id)}
                        >
                          {p.icon}
                          <span>
                            {isLoading ? "Redirecting…" : p.label}
                          </span>
                        </button>
                        {!enabled && (
                          <span
                            className="v3-oauth-hint"
                            data-testid={`v3-oauth-${p.id}-disabled-hint`}
                          >
                            Not configured in this preview
                          </span>
                        )}
                      </div>
                    );
                  })}
                </div>

                <div className="v3-auth-divider" aria-hidden="true">
                  <span>or with email</span>
                </div>

                {step === "email" ? (
                  <form
                    onSubmit={(e) => void handleSendOtp(e)}
                    className="v3-account-form"
                  >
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
                      className="v3-btn-primary v3-auth-submit"
                      data-testid="v3-account-send-otp"
                      disabled={busy}
                    >
                      <Mail size={15} />
                      <span>
                        {busy
                          ? "Sending code…"
                          : isSignup
                            ? "Send sign-up code"
                            : "Send log-in code"}
                      </span>
                    </button>
                  </form>
                ) : (
                  <form
                    onSubmit={(e) => void handleVerifyOtp(e)}
                    className="v3-account-form"
                  >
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
                      onChange={(e) =>
                        setOtp(e.target.value.replace(/\D/g, "").slice(0, 6))
                      }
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
                        {busy
                          ? "Verifying…"
                          : isSignup
                            ? "Verify & create account"
                            : "Verify & log in"}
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
                        disabled={busy}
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
              </>
            )}

            <div className="v3-auth-guest-footer">
              <button
                type="button"
                className="v3-link-btn v3-auth-guest-btn"
                data-testid="v3-account-continue-guest"
                onClick={onClose}
                disabled={busy}
              >
                Continue on this device without an account
              </button>
            </div>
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
                        className="v3-link-btn"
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
                          className="v3-link-btn"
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
          </div>
        )}
      </div>
    </div>
  );
}
