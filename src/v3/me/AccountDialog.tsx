import "./accountFeedback.css";
import { useEffect, useRef, useState } from "react";
import type { ComponentProps } from "react";
import { Eye, EyeOff, X } from "lucide-react";
import { useOptionalAccount } from "../../accounts/AccountProvider";
import { normalizeLoginIdentifier } from "../../accounts/loginIdentifier";
import {
  isOAuthDemoPreviewEnabled,
  type OAuthProviderId,
} from "../../accounts/supabaseClient";
import { useDialogFocus } from "../components/useDialogFocus";

export type AuthModalMode = "signup" | "login";
type InternalAuthMode = AuthModalMode | "forgot";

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

function PasswordField(props: Omit<ComponentProps<"input">, "type">) {
  const [visible, setVisible] = useState(false);
  const Icon = visible ? EyeOff : Eye;
  const fieldName = props.placeholder === "Confirm Password" ? "confirmation password" : "password";
  return (
    <div className="v3-auth-password-field">
      <input {...props} type={visible ? "text" : "password"} />
      <button type="button" className="v3-auth-password-toggle" aria-controls={props.id}
        aria-label={`${visible ? "Hide" : "Show"} ${fieldName}`}
        onClick={() => setVisible((value) => !value)}>
        <Icon size={18} aria-hidden="true" />
      </button>
    </div>
  );
}

const MIN_PASSWORD_LENGTH = 8;

export function AccountDialog({
  open,
  initialMode = "login",
  reauthenticate = false,
  onClose,
}: {
  open: boolean;
  initialMode?: AuthModalMode;
  reauthenticate?: boolean;
  onClose: () => void;
}) {
  const account = useOptionalAccount();
  const dialogRef = useRef<HTMLDivElement>(null);
  const reconnect = reauthenticate && account?.scope.kind === "account" ? account.scope : null;
  const canOpen = open && Boolean(reconnect || account?.scope.kind === "guest");

  const [mode, setMode] = useState<InternalAuthMode>(initialMode);
  const [step, setStep] = useState<"form" | "confirm">("form");
  const [username, setUsername] = useState("");
  const [displayName, setDisplayName] = useState("");
  const [identifier, setIdentifier] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [otp, setOtp] = useState("");
  const [busy, setBusy] = useState(false);
  const [oauthBusy, setOauthBusy] = useState<OAuthProviderId | null>(null);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [resendCooldown, setResendCooldown] = useState(0);

  useDialogFocus({
    open: canOpen,
    containerRef: dialogRef,
    disabled: busy,
    onClose,
  });

  useEffect(() => {
    if (open) {
      setMode(initialMode);
      setStep("form");
    }
  }, [open, initialMode]);

  useEffect(() => {
    if (!open) {
      setError("");
      setNotice("");
      setStep("form");
      setPassword("");
      setConfirmPassword("");
      setOtp("");
      setOauthBusy(null);
    }
  }, [open]);

  useEffect(() => {
    if (resendCooldown <= 0) return;
    const t = window.setTimeout(() => setResendCooldown((c) => c - 1), 1000);
    return () => window.clearTimeout(t);
  }, [resendCooldown]);

  if (!canOpen || !account) return null;
  const loginIdentifier = reconnect?.email ?? identifier;

  const activeError = error || account.oauthError;
  const activeNotice = notice || account.oauthNotice;

  function switchAuthMode(nextMode: InternalAuthMode) {
    if (busy) return;
    if (nextMode === "forgot" && loginIdentifier.includes("@")) setEmail(loginIdentifier.trim());
    if (nextMode === "login" && email) setIdentifier(email.trim());
    setMode(nextMode);
    setStep("form");
    setPassword("");
    setConfirmPassword("");
    setOtp("");
    setError("");
    setNotice("");
    account?.clearOAuthFeedback();
    window.requestAnimationFrame(() => {
      const input = dialogRef.current?.querySelector<HTMLInputElement>(
        'form input:not([type="hidden"])',
      );
      input?.focus();
    });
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

  async function handleLoginSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!account) return;
    setError("");
    setNotice("");
    account.clearOAuthFeedback();
    setBusy(true);
    try {
      await account.signInWithPassword(loginIdentifier, password, reconnect?.accountId);
      setPassword("");
      onClose();
    } catch (err) {
      setPassword("");
      const msg = err instanceof Error ? err.message : "";
      if (/email not confirmed/i.test(msg)) {
        setError("Confirm your email address before logging in.");
      } else if (/invalid login credentials/i.test(msg)) {
        setError(normalizeLoginIdentifier(loginIdentifier).includes("@") ? "Invalid email or password." : "Invalid username or password.");
      } else {
        setError(msg || "Could not log in. Check your sign-in details.");
      }
    } finally {
      setBusy(false);
    }
  }

  async function handleSignupSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!account) return;
    setError("");
    setNotice("");
    account.clearOAuthFeedback();

    if (!/^[A-Za-z0-9_]{3,24}$/.test(username.trim())) {
      setError("Use 3–24 letters, numbers or underscores for your username.");
      return;
    }
    if (!displayName.trim() || [...displayName.trim()].length > 60 || /\p{Cc}/u.test(displayName.trim())) {
      setError("Use a display name between 1 and 60 characters without control characters.");
      return;
    }
    if (password.length < MIN_PASSWORD_LENGTH) {
      setError(`Password must be at least ${MIN_PASSWORD_LENGTH} characters.`);
      return;
    }
    if (password !== confirmPassword) {
      setError("Passwords do not match.");
      return;
    }

    setBusy(true);
    try {
      await account.signUpWithPassword(email, password, username.trim(), displayName.trim());
      setPassword("");
      setConfirmPassword("");
      setStep("confirm");
      setResendCooldown(30);
      setNotice(
        "If this email can be registered, a 6-digit confirmation code has been sent.",
      );
    } catch (err) {
      const message = err instanceof Error ? err.message : "";
      setError(/database error saving new user/i.test(message)
        ? "Could not create the account. That username may be unavailable. Try another."
        : message || "Could not create account.");
    } finally {
      setBusy(false);
    }
  }

  async function handleVerifySignup(e: React.FormEvent) {
    e.preventDefault();
    if (!account) return;
    setError("");
    setNotice("");
    setBusy(true);
    try {
      await account.verifySignUpOtp(email, otp);
      setOtp("");
      setStep("form");
      onClose();
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Confirmation code invalid or expired. Request a new code.",
      );
    } finally {
      setBusy(false);
    }
  }

  async function handleResendSignup() {
    if (!account) return;
    setError("");
    setNotice("");
    setBusy(true);
    try {
      await account.resendSignUpOtp(email);
      setResendCooldown(30);
      setNotice("Sent a fresh 6-digit confirmation code.");
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Could not resend confirmation code.",
      );
    } finally {
      setBusy(false);
    }
  }

  async function handleSendReset(e: React.FormEvent) {
    e.preventDefault();
    if (!account) return;
    setError("");
    setNotice("");
    account.clearOAuthFeedback();
    setBusy(true);
    try {
      await account.sendPasswordReset(email);
      setStep("confirm");
      setResendCooldown(30);
      setNotice(
        "If an account exists for this email, a 6-digit reset code has been sent.",
      );
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Could not send reset code.",
      );
    } finally {
      setBusy(false);
    }
  }

  async function handleResetSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!account) return;
    setError("");
    setNotice("");

    if (password.length < MIN_PASSWORD_LENGTH) {
      setError(`Password must be at least ${MIN_PASSWORD_LENGTH} characters.`);
      return;
    }
    if (password !== confirmPassword) {
      setError("Passwords do not match.");
      return;
    }

    setBusy(true);
    try {
      await account.verifyRecoveryAndSetPassword(email, otp, password);
      setPassword("");
      setConfirmPassword("");
      setOtp("");
      setMode("login");
      setStep("form");
      setNotice("Password updated. Log in with your email and new password.");
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Reset code invalid or expired. Request a new code.",
      );
    } finally {
      setBusy(false);
    }
  }

  const showUnconfiguredOAuth = isOAuthDemoPreviewEnabled();
  const providerList: Array<{
    id: OAuthProviderId;
    label: string;
    icon: React.ReactNode;
  }> = [
    { id: "google", label: "Continue with Google", icon: <GoogleColorIcon /> },
    { id: "github", label: "Continue with GitHub", icon: <GitHubMark /> },
  ];
  const visibleProviders = reconnect ? [] : showUnconfiguredOAuth
    ? providerList
    : providerList.filter((p) => account.oauthProviders[p.id]);
  const anyOAuthDisabled = visibleProviders.some(
    (p) => !account.oauthProviders[p.id],
  );

  const headingText =
    mode === "signup"
      ? step === "confirm"
        ? "Confirm your email"
        : "Create account"
      : mode === "forgot"
        ? "Reset password"
        : reconnect ? "Sign in again" : "Log in";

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
        data-auth-mode={mode}
        role="dialog"
        aria-modal="true"
        aria-labelledby="v3-account-dialog-title"
        tabIndex={-1}
        data-testid="v3-account-dialog"
      >
        <div className="v3-account-dialog-head v3-auth-head-centered">
          <span className="v3-auth-head-spacer" aria-hidden="true" />
          <h2 id="v3-account-dialog-title">{headingText}</h2>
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

        <div className="v3-auth-feedback" data-filled={Boolean(activeError || activeNotice)}>
          <div className="v3-auth-feedback-body">
            <div role="alert" aria-atomic="true">
              {activeError && <p className="v3-account-alert is-error">{activeError}</p>}
            </div>
            <div role="status" aria-atomic="true">
              {activeNotice && <p className="v3-account-alert is-notice">{activeNotice}</p>}
            </div>
          </div>
        </div>

        <div className="v3-account-section">
          {!account.configured ? (
            <p className="v3-muted-note" data-testid="v3-account-unconfigured">
              Account sync is not configured in this preview.
            </p>
          ) : (
            <div key={`${mode}-${step}`} className="v3-auth-panel">
              {mode === "login" && (
                <>
                  <form
                    onSubmit={(e) => void handleLoginSubmit(e)}
                    className="v3-account-form"
                  >
                    <div className="v3-auth-field">
                      <label htmlFor="v3-account-email" className="v3-sr-only">
                        Email or username
                      </label>
                      <input
                        id="v3-account-email"
                        data-testid="v3-account-email-input"
                        type="text"
                        autoCapitalize="none"
                        spellCheck={false}
                        required
                        value={loginIdentifier}
                        readOnly={Boolean(reconnect)}
                        onChange={(e) => setIdentifier(e.target.value)}
                        placeholder="Email or username"
                        autoComplete="username"
                      />
                    </div>
                    <div className="v3-auth-field">
                      <label
                        htmlFor="v3-account-password"
                        className="v3-sr-only"
                      >
                        Password
                      </label>
                      <PasswordField
                        id="v3-account-password"
                        data-testid="v3-account-password-input"
                        required
                        value={password}
                        onChange={(e) => setPassword(e.target.value)}
                        placeholder="Password"
                        autoComplete="current-password"
                      />
                      <div className="v3-auth-forgot-row">
                        <button
                          type="button"
                          className="v3-link-btn v3-auth-inline-link"
                          data-testid="v3-auth-forgot-btn"
                          disabled={busy}
                          onClick={() => switchAuthMode("forgot")}
                        >
                          Forgot password?
                        </button>
                      </div>
                    </div>
                    <button
                      type="submit"
                      className="v3-btn-primary v3-auth-submit"
                      data-testid="v3-account-login-submit"
                      disabled={busy}
                    >
                      {busy ? "Logging in…" : "Log in"}
                    </button>
                  </form>

                  {!reconnect && (
                    <p className="v3-auth-cross-link">
                      <span>Don&apos;t have an account?</span>{" "}
                      <button
                        type="button"
                        className="v3-link-btn"
                        data-testid="v3-auth-switch-signup"
                        disabled={busy}
                        onClick={() => switchAuthMode("signup")}
                      >
                        Sign up
                      </button>
                    </p>
                  )}
                </>
              )}

              {mode === "signup" && step === "form" && (
                <>
                  <form
                    onSubmit={(e) => void handleSignupSubmit(e)}
                    className="v3-account-form"
                  >
                    <div className="v3-auth-field">
                      <label htmlFor="v3-signup-username" className="v3-sr-only">Username</label>
                      <input id="v3-signup-username" data-testid="v3-account-username-input"
                        type="text" required autoComplete="username" autoCapitalize="none" spellCheck={false}
                        maxLength={24} aria-describedby="v3-signup-username-disclosure" placeholder="Username" value={username} onChange={(e) => setUsername(e.target.value)} />
                      <p className="v3-muted-note" id="v3-signup-username-disclosure">Signed-in cubers can find your username and display name in search. Only people you follow who follow you back can see your synced weekly averages and solve counts.</p>
                    </div>
                    <div className="v3-auth-field">
                      <label htmlFor="v3-signup-display-name" className="v3-sr-only">Display name</label>
                      <input id="v3-signup-display-name" data-testid="v3-account-display-name-input"
                        type="text" required autoComplete="nickname" placeholder="Display name"
                        value={displayName} onChange={(e) => setDisplayName(e.target.value)} />
                    </div>
                    <div className="v3-auth-field">
                      <label htmlFor="v3-account-email" className="v3-sr-only">
                        Email
                      </label>
                      <input
                        id="v3-account-email"
                        data-testid="v3-account-email-input"
                        type="email"
                        required
                        value={email}
                        onChange={(e) => setEmail(e.target.value)}
                        placeholder="Email"
                        autoComplete="email"
                      />
                    </div>
                    <div className="v3-auth-field">
                      <label
                        htmlFor="v3-account-password"
                        className="v3-sr-only"
                      >
                        Password
                      </label>
                      <PasswordField
                        id="v3-account-password"
                        data-testid="v3-account-password-input"
                        required
                        minLength={MIN_PASSWORD_LENGTH}
                        value={password}
                        onChange={(e) => setPassword(e.target.value)}
                        placeholder="Password"
                        autoComplete="new-password"
                      />
                    </div>
                    <div className="v3-auth-field">
                      <label
                        htmlFor="v3-account-confirm-password"
                        className="v3-sr-only"
                      >
                        Confirm Password
                      </label>
                      <PasswordField
                        id="v3-account-confirm-password"
                        data-testid="v3-account-confirm-password-input"
                        required
                        minLength={MIN_PASSWORD_LENGTH}
                        value={confirmPassword}
                        onChange={(e) => setConfirmPassword(e.target.value)}
                        placeholder="Confirm Password"
                        autoComplete="new-password"
                      />
                    </div>
                    <button
                      type="submit"
                      className="v3-btn-primary v3-auth-submit"
                      data-testid="v3-account-signup-submit"
                      disabled={busy}
                    >
                      {busy ? "Creating account…" : "Sign up"}
                    </button>
                  </form>

                  <p className="v3-auth-cross-link">
                    <span>Already have an account?</span>{" "}
                    <button
                      type="button"
                      className="v3-link-btn"
                      data-testid="v3-auth-switch-login"
                      disabled={busy}
                      onClick={() => switchAuthMode("login")}
                    >
                      Log in
                    </button>
                  </p>
                </>
              )}

              {mode === "signup" && step === "confirm" && (
                <form
                  onSubmit={(e) => void handleVerifySignup(e)}
                  className="v3-account-form"
                >
                  <label htmlFor="v3-account-otp">6-digit confirmation code</label>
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
                  <button
                    type="submit"
                    className="v3-btn-primary v3-auth-submit"
                    data-testid="v3-account-verify-otp"
                    disabled={busy || otp.length !== 6}
                  >
                    {busy ? "Confirming…" : "Confirm & sign in"}
                  </button>
                  <div className="v3-account-actions-row">
                    <button
                      type="button"
                      className="v3-pill-btn"
                      disabled={busy || resendCooldown > 0}
                      onClick={() => void handleResendSignup()}
                    >
                      {resendCooldown > 0
                        ? `Resend (${resendCooldown}s)`
                        : "Resend code"}
                    </button>
                    <button
                      type="button"
                      className="v3-pill-btn"
                      disabled={busy}
                      onClick={() => {
                        setStep("form");
                        setOtp("");
                        setError("");
                      }}
                    >
                      Change email
                    </button>
                  </div>
                </form>
              )}

              {mode === "forgot" && step === "form" && (
                <>
                  <form
                    onSubmit={(e) => void handleSendReset(e)}
                    className="v3-account-form"
                  >
                    <div className="v3-auth-field">
                      <label
                        htmlFor="v3-account-reset-email"
                        className="v3-sr-only"
                      >
                        Email
                      </label>
                      <input
                        id="v3-account-reset-email"
                        data-testid="v3-account-reset-email-input"
                        type="email"
                        required
                        value={reconnect?.email ?? email}
                        readOnly={Boolean(reconnect)}
                        onChange={(e) => setEmail(e.target.value)}
                        placeholder="Email"
                        autoComplete="email"
                      />
                    </div>
                    <p className="v3-muted-note">
                      Works for password resets and existing email-code accounts.
                    </p>
                    <button
                      type="submit"
                      className="v3-btn-primary v3-auth-submit"
                      data-testid="v3-account-reset-send"
                      disabled={busy}
                    >
                      {busy ? "Sending reset code…" : "Send reset code"}
                    </button>
                  </form>

                  <p className="v3-auth-cross-link">
                    <button
                      type="button"
                      className="v3-pill-btn"
                      data-testid="v3-auth-back-login"
                      disabled={busy}
                      onClick={() => switchAuthMode("login")}
                    >
                      Back to log in
                    </button>
                  </p>
                </>
              )}

              {mode === "forgot" && step === "confirm" && (
                <>
                  <form
                    onSubmit={(e) => void handleResetSubmit(e)}
                    className="v3-account-form"
                  >
                    <div className="v3-auth-field">
                      <label
                        htmlFor="v3-account-reset-code"
                        className="v3-sr-only"
                      >
                        6-digit reset code
                      </label>
                      <input
                        id="v3-account-reset-code"
                        data-testid="v3-account-reset-code-input"
                        type="text"
                        inputMode="numeric"
                        pattern="[0-9]{6}"
                        maxLength={6}
                        required
                        value={otp}
                        onChange={(e) =>
                          setOtp(e.target.value.replace(/\D/g, "").slice(0, 6))
                        }
                        placeholder="6-digit reset code"
                        autoComplete="one-time-code"
                      />
                    </div>
                    <div className="v3-auth-field">
                      <label
                        htmlFor="v3-account-reset-password"
                        className="v3-sr-only"
                      >
                        Password
                      </label>
                      <PasswordField
                        id="v3-account-reset-password"
                        data-testid="v3-account-reset-password-input"
                        required
                        minLength={MIN_PASSWORD_LENGTH}
                        value={password}
                        onChange={(e) => setPassword(e.target.value)}
                        placeholder="Password"
                        autoComplete="new-password"
                      />
                    </div>
                    <div className="v3-auth-field">
                      <label
                        htmlFor="v3-account-reset-confirm"
                        className="v3-sr-only"
                      >
                        Confirm Password
                      </label>
                      <PasswordField
                        id="v3-account-reset-confirm"
                        data-testid="v3-account-reset-confirm-input"
                        required
                        minLength={MIN_PASSWORD_LENGTH}
                        value={confirmPassword}
                        onChange={(e) => setConfirmPassword(e.target.value)}
                        placeholder="Confirm Password"
                        autoComplete="new-password"
                      />
                    </div>
                    <button
                      type="submit"
                      className="v3-btn-primary v3-auth-submit"
                      data-testid="v3-account-reset-submit"
                      disabled={busy || otp.length !== 6}
                    >
                      {busy ? "Updating password…" : "Update password"}
                    </button>
                  </form>

                  <p className="v3-auth-cross-link">
                    <button
                      type="button"
                      className="v3-pill-btn"
                      data-testid="v3-auth-back-login"
                      disabled={busy}
                      onClick={() => switchAuthMode("login")}
                    >
                      Back to log in
                    </button>
                  </p>
                </>
              )}

              {visibleProviders.length > 0 && mode !== "forgot" && step === "form" && (
                <>
                  <div className="v3-auth-divider" aria-hidden="true">
                    <span>or</span>
                  </div>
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
                          aria-describedby={
                            !enabled ? "v3-oauth-preview-note" : undefined
                          }
                          title={
                            !enabled ? "Not configured in this preview" : undefined
                          }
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
                </>
              )}
            </div>
          )}

          <div className="v3-auth-guest-footer">
            <button
              type="button"
              className="v3-auth-guest-btn"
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
