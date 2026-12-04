import { useEffect, useState, type FormEvent } from "react";
import { Cloud, Settings as SettingsIcon, User } from "lucide-react";
import { useOptionalAccount } from "../../accounts/AccountProvider";
import { maskEmail } from "../../accounts/syncEngine";
import type { AuthModalMode } from "./AccountDialog";

export function getAccountInitials(name: string): string {
  const parts = name
    .trim()
    .split(/\s+/)
    .filter(Boolean);
  if (parts.length === 0) return "";
  if (parts.length === 1) {
    return parts[0].slice(0, 2).toUpperCase();
  }
  return `${parts[0][0] ?? ""}${parts[parts.length - 1][0] ?? ""}`.toUpperCase();
}

export function ProfileView({
  publicDisplayName,
  onOpenSettings,
  onOpenAuth,
  onOpenAccountDrawer,
}: {
  publicDisplayName: string;
  onOpenSettings: () => void;
  onOpenAuth: (mode: AuthModalMode) => void;
  onOpenAccountDrawer: () => void;
}) {
  const account = useOptionalAccount();
  const isSignedIn = account?.scope.kind === "account";
  const activeScope = account?.scope.kind === "account" ? account.scope : null;
  const savedDisplayName = activeScope?.displayName ?? "";

  const [draftName, setDraftName] = useState(savedDisplayName);
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState("");
  const [error, setError] = useState("");

  useEffect(() => {
    setNotice("");
    setError("");
  }, [activeScope?.accountId]);

  useEffect(() => {
    setDraftName(savedDisplayName);
  }, [savedDisplayName]);

  if (account && !account.bootReady) {
    return (
      <section
        className="v3-stage-container v3-profile-page"
        data-testid="v3-screen-profile"
      >
        <p role="status">Completing account transition…</p>
      </section>
    );
  }

  const trimmedDraft = draftName.trim().slice(0, 60);
  const isDirty = trimmedDraft !== savedDisplayName;
  const initials = getAccountInitials(savedDisplayName);

  async function handleSaveDisplayName(e: FormEvent) {
    e.preventDefault();
    if (!account || !isSignedIn || busy) return;
    setBusy(true);
    setError("");
    setNotice("");
    try {
      const saved = await account.updateDisplayName(trimmedDraft);
      setDraftName(saved);
      setNotice(saved ? "Display name saved." : "Display name cleared.");
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Could not save display name.",
      );
    } finally {
      setBusy(false);
    }
  }

  return (
    <section
      className="v3-stage-container v3-profile-page"
      data-testid="v3-screen-profile"
    >
      <header className="v3-me-head">
        <div>
          <h1 data-v3-screen-heading>Profile</h1>
          <p className="v3-section-sub">
            {isSignedIn
              ? "Private account identity and sync access."
              : "Local guest identity on this device."}
          </p>
        </div>

        <div className="v3-me-head-controls">
          <button
            type="button"
            className="v3-pill-btn"
            onClick={onOpenSettings}
            data-testid="v3-profile-settings-btn"
          >
            <SettingsIcon size={14} aria-hidden="true" />
            <span>Settings</span>
          </button>
        </div>
      </header>

      <div className="v3-profile-grid">
        {activeScope && account ? (
          <>
            <div className="v3-surface-card v3-profile-card">
              <div className="v3-profile-identity">
                <span className="v3-profile-avatar" aria-hidden="true">
                  {initials || <User size={20} strokeWidth={2} />}
                </span>
                <div className="v3-profile-identity-text">
                  <h2 data-testid="v3-profile-heading-name">
                    {savedDisplayName || "Account"}
                  </h2>
                  <p className="v3-profile-meta" data-testid="v3-profile-email">
                    {maskEmail(activeScope.email)} · {account.syncStatus.label}
                  </p>
                </div>
              </div>

              <form
                className="v3-profile-form"
                onSubmit={(e) => void handleSaveDisplayName(e)}
              >
                <div className="v3-auth-field">
                  <label
                    className="v3-auth-label"
                    htmlFor="v3-profile-display-name"
                  >
                    Display name
                  </label>
                  <input
                    id="v3-profile-display-name"
                    type="text"
                    className="v3-input"
                    value={draftName}
                    onChange={(e) => {
                      setDraftName(e.target.value);
                      if (notice) setNotice("");
                      if (error) setError("");
                    }}
                    placeholder="Add a display name"
                    maxLength={60}
                    autoComplete="name"
                    disabled={busy}
                    data-testid="v3-profile-display-name-input"
                  />
                  <p className="v3-profile-hint">
                    {publicDisplayName
                      ? `Private to your account menu. Separate from your public Race handle (${publicDisplayName}).`
                      : "Private to your account menu. Separate from your public Race handle."}
                  </p>
                </div>

                {error && (
                  <p className="v3-inline-error" role="alert">
                    {error}
                  </p>
                )}
                {notice && (
                  <p
                    className="v3-inline-notice"
                    role="status"
                    data-testid="v3-profile-save-notice"
                  >
                    {notice}
                  </p>
                )}

                <div className="v3-profile-actions">
                  <button
                    type="submit"
                    className="v3-btn-primary"
                    disabled={busy || !isDirty}
                    data-testid="v3-profile-save-name"
                  >
                    {busy ? "Saving…" : "Save display name"}
                  </button>
                </div>
              </form>
            </div>

            <div className="v3-surface-card v3-profile-card">
              <h3>Account &amp; Sync</h3>
              <p className="v3-profile-hint">
                Manage cloud sync, import guest data, export a backup, or sign
                out safely.
              </p>
              <div className="v3-profile-actions">
                <button
                  type="button"
                  className="v3-pill-btn"
                  onClick={onOpenAccountDrawer}
                  data-testid="v3-profile-manage-account"
                >
                  <Cloud size={14} aria-hidden="true" />
                  <span>Manage account &amp; sync</span>
                </button>
              </div>
            </div>
          </>
        ) : (
          <div className="v3-surface-card v3-profile-card">
            <div className="v3-profile-identity">
              <span className="v3-profile-avatar" aria-hidden="true">
                <User size={20} strokeWidth={2} />
              </span>
              <div className="v3-profile-identity-text">
                <h2 data-testid="v3-profile-heading-name">Guest</h2>
                <p className="v3-profile-meta">On this device</p>
              </div>
            </div>

            <p className="v3-profile-hint">
              Your solves, sessions, and settings are saved locally on this
              device. Sign in or create an account to back up and sync across
              devices.
            </p>

            {account?.configured && (
              <div className="v3-profile-actions">
                <button
                  type="button"
                  className="v3-btn-primary"
                  onClick={() => onOpenAuth("login")}
                  data-testid="v3-profile-login-btn"
                >
                  Log in
                </button>
                <button
                  type="button"
                  className="v3-pill-btn"
                  onClick={() => onOpenAuth("signup")}
                  data-testid="v3-profile-signup-btn"
                >
                  Sign up
                </button>
              </div>
            )}
          </div>
        )}
      </div>
    </section>
  );
}
