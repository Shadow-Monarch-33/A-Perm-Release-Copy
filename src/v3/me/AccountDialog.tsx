import { useEffect, useRef, useState } from "react";
import { Mail, X } from "lucide-react";
import { useOptionalAccount } from "../../accounts/AccountProvider";
import {
  isOAuthDemoPreviewEnabled,
  type OAuthProviderId,
} from "../../accounts/supabaseClient";
import { useDialogFocus } from "../components/useDialogFocus";

export type AuthModalMode = "signup" | "login";

function GoogleColorIcon() {
  return (
    <svg width="17" height="17" viewBox="0 0 24 24" aria-hidden="true">
      <path
        fill="#4285F4"
        d="M23.745 12.27c0-.7-.06-1.4-.19-2.07H12v4.51h6.6c-.29 1.52-1.14 2.82-2.4 3.68v3.05h3.88c2.27-2.09 3.665-5.17 3.665-9.17Z"
      />
      <path
        fill="#34A853"
        d="M12 24c3.3 0 6.08-1.09 8.11-2.96l-3.88-3.05c-1.1.74-2.51 1.18-4.23 1.18-3.26 0-6.02-2.2-7-5.16H1.01v3.14C3.05 21.2 7.21 24 12 24Z"
      />
      <path
        fill="#FBBC05"
        d="M5 14.01c-.25-.74-.39-1.54-.39-2.36 0-.82.14-1.62.39-2.36V6.15H1.01A11.98 11.98 0 0 0 0 11.65c0 1.94.46 3.77 1.01 5.5l3.99-3.14Z"
      />
      <path
        fill="#EA4335"
        d="M12 4.75c1.8 0 3.41.62 4.68 1.84l3.51-3.51C18.07 1.19 15.3 0 12 0 7.21 0 3.05 2.8 1.01 6.85l3.99 3.14c.98-2.96 3.74-5.24 7-5.24Z"
      />
    </svg>
  );
}

function GitHubMark() {
  return (
    <svg width="17" height="17" viewBox="0 0 24 24" aria-hidden="true">
      <path
        fill="currentColor"
        fillRule="evenodd"
        clipRule="evenodd"
        d="M12 1.5C6.2 1.5 1.5 6.2 1.5 12c0 4.64 3.01 8.58 7.18 9.97.52.1.72-.23.72-.5 0-.25-.01-1.08-.01-1.96-2.64.49-3.32-.64-3.53-1.23-.12-.3-.63-1.23-1.08-1.48-.37-.2-.89-.69-.01-.7.82-.01 1.41.76 1.61 1.07.94 1.58 2.44 1.14 3.04.86.09-.68.37-1.14.67-1.4-2.33-.26-4.78-1.16-4.78-5.19 0-1.15.41-2.09 1.08-2.82-.11-.26-.47-1.33.1-2.77 0 0 .88-.28 2.89 1.08a10.02 10.02 0 0 1 5.26 0c2.01-1.36 2.89-1.08 2.89-1.08.57 1.44.21 2.51.1 2.77.67.73 1.08 1.66 1.08 2.82 0 4.04-2.46 4.93-4.8 5.19.38.33.71.96.71 1.94 0 1.4-.01 2.53-.01 2.88 0 .28.19.61.72.5A10.51 10.51 0 0 0 22.5 12c0-5.8-4.7-10.5-10.5-10.5Z"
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
  const dialogRef = useRef<HTMLDivElement>(null);

  const [mode, setMode] = useState<AuthModalMode>(initialMode);
  const [email, setEmail] = useState("");
  const [step, setStep] = useState<"email" | "otp">("email");
  const [otp, setOtp] = useState("");
  const [busy, setBusy] = useState(false);
  const [oauthBusy, setOauthBusy] = useState<OAuthProviderId | null>(null);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [resendCooldown, setResendCooldown] = useState(0);

  useDialogFocus({
    open: Boolean(open && account && account.scope.kind === "guest"),
    containerRef: dialogRef,
    disabled: busy,
    onClose,
  });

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
    }
  }, [open]);

  useEffect(() => {
    if (resendCooldown <= 0) return;
    const t = window.setTimeout(() => setResendCooldown((c) => c - 1), 1000);
    return () => window.clearTimeout(t);
  }, [resendCooldown]);

  if (!open || !account || account.scope.kind !== "guest") return null;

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
      onClose();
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

  const isSignup = mode === "signup";
  const showUnconfiguredOAuth = isOAuthDemoPreviewEnabled();
  const providerList: Array<{
    id: OAuthProviderId;
    label: string;
    icon: React.ReactNode;
  }> = [
    { id: "google", label: "Continue with Google", icon: <GoogleColorIcon /> },
    { id: "github", label: "Continue with GitHub", icon: <GitHubMark /> },
  ];
  const visibleProviders = showUnconfiguredOAuth
    ? providerList
    : providerList.filter((p) => account.oauthProviders[p.id]);
  const anyOAuthDisabled = visibleProviders.some(
    (p) => !account.oauthProviders[p.id],
  );

  return (
    <div
      className="v3-dialog-backdrop"
      role="presentation"
      onClick={(e) => {
        if (e.target === e.currentTarget && !busy) onClose();
      }}
    >
      <div
        ref={dialogRef}
        className="v3-dialog v3-account-dialog"
        role="dialog"
        aria-modal="true"
        aria-labelledby="v3-account-dialog-title"
        tabIndex={-1}
        data-testid="v3-account-dialog"
      >
        <div className="v3-account-dialog-head">
          <h2 id="v3-account-dialog-title">
            {isSignup ? "Create account" : "Log in"}
          </h2>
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

          {!account.configured ? (
            <p className="v3-muted-note" data-testid="v3-account-unconfigured">
              Account sync is not configured in this preview.
            </p>
          ) : (
            <div key={`${mode}-${step}`} className="v3-auth-panel">
              {visibleProviders.length > 0 && (
                <>
                  <div className="v3-oauth-stack" aria-label="Third-party sign-in">
                    {visibleProviders.map((p) => {
                      const enabled = account.oauthProviders[p.id];
                      const isLoading = oauthBusy === p.id;
                      return (
                        <button
                          key={p.id}
                          type="button"
                          className="v3-oauth-btn"
                          data-testid={`v3-oauth-${p.id}-btn`}
                          disabled={!enabled || busy}
                          aria-disabled={!enabled || busy}
                          aria-describedby={!enabled ? "v3-oauth-preview-note" : undefined}
                          title={!enabled ? "Not configured in this preview" : undefined}
                          onClick={() => void handleOAuth(p.id)}
                        >
                          {p.icon}
                          <span>{isLoading ? "Redirecting…" : p.label}</span>
                        </button>
                      );
                    })}
                    {anyOAuthDisabled && (
                      <span id="v3-oauth-preview-note" className="v3-sr-only">
                        Disabled provider options are not configured in this preview.
                      </span>
                    )}
                  </div>

                  <div className="v3-auth-divider" aria-hidden="true">
                    <span>or with email</span>
                  </div>
                </>
              )}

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
            </div>
          )}

          <div className="v3-auth-guest-footer">
            <button
              type="button"
              className="v3-link-btn v3-auth-guest-btn"
              data-testid="v3-account-continue-guest"
              onClick={onClose}
              disabled={busy}
            >
              Continue as guest
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
