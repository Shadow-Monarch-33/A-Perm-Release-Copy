import type { ReactNode } from "react";
import {
  Compass,
  Moon,
  Settings,
  Sun,
  Swords,
  Target,
  Timer as TimerIcon,
  User,
} from "lucide-react";
import type { V3Mode } from "../../app/routePaths";
import { useOptionalAccount } from "../../accounts/AccountProvider";
import { APermLogo } from "../../components/APermLogo";

const V3_DESTINATIONS: readonly {
  id: V3Mode;
  label: string;
  ariaLabel: string;
  Icon: typeof TimerIcon;
}[] = [
  { id: "solve", label: "Solve", ariaLabel: "Solve timer", Icon: TimerIcon },
  { id: "learn", label: "Learn", ariaLabel: "Learn methods and cases", Icon: Compass },
  { id: "train", label: "Train", ariaLabel: "Train recognition, recall, and execution", Icon: Target },
  { id: "race", label: "Race", ariaLabel: "Race battles, ghosts, challenges, and community", Icon: Swords },
  { id: "me", label: "Me", ariaLabel: "Me — progress and preferences", Icon: User },
];

export function V3Shell({
  mode,
  receded = false,
  isSecondaryRoute = false,
  locked = false,
  theme,
  onNavigateMode,
  onToggleTheme,
  onOpenSettings,
  onOpenAuth,
  onOpenAccountDrawer,
  children,
}: {
  mode: V3Mode;
  receded?: boolean;
  isSecondaryRoute?: boolean;
  locked?: boolean;
  theme: "light" | "dark";
  onNavigateMode: (mode: V3Mode) => void;
  onToggleTheme: () => void;
  onOpenSettings: () => void;
  onOpenAuth: (mode: "signup" | "login") => void;
  onOpenAccountDrawer: () => void;
  children: ReactNode;
}) {
  const account = useOptionalAccount();
  const isSignedIn = account?.scope.kind === "account";
  const authConfigured = Boolean(account?.configured);
  return (
    <div
      className="v3-shell"
      data-v3-mode={mode}
      data-receded={receded ? "true" : "false"}
      data-v3-secondary={isSecondaryRoute ? "true" : "false"}
    >
      <header className="v3-topbar">
        <button
          type="button"
          className="v3-brand-btn"
          disabled={locked}
          onClick={() => onNavigateMode("solve")}
          aria-label="A Perm Solve"
        >
          <APermLogo size={20} />
          <span className="v3-brand-wordmark">A Perm</span>
        </button>

        <nav className="v3-dock" aria-label="Primary modes">
          {V3_DESTINATIONS.map(({ id, label, ariaLabel, Icon }) => {
            const active = !isSecondaryRoute && mode === id;
            return (
              <button
                key={id}
                type="button"
                className={`v3-dock-item ${active ? "is-active" : ""}`}
                data-mode={id}
                aria-label={ariaLabel}
                aria-current={active ? "page" : undefined}
                disabled={locked}
                onClick={() => onNavigateMode(id)}
              >
                <Icon size={15} strokeWidth={2.2} aria-hidden="true" />
                <span>{label}</span>
              </button>
            );
          })}
        </nav>

        <div className="v3-top-actions">
          {isSignedIn ? (
            <button
              type="button"
              className="v3-topbar-account-btn"
              disabled={locked}
              onClick={onOpenAccountDrawer}
              data-testid="v3-topbar-account-btn"
              aria-label="Open account drawer"
            >
              <span
                className={`v3-sync-dot is-${account?.syncStatus.state ?? "pending"}`}
                aria-hidden="true"
              />
              <User size={15} strokeWidth={2.1} aria-hidden="true" />
              <span>Account</span>
            </button>
          ) : (
            <>
              {authConfigured && (
                <div className="v3-topbar-auth" data-testid="v3-topbar-auth">
                  <button
                    type="button"
                    className="v3-topbar-login-btn"
                    disabled={locked}
                    onClick={() => onOpenAuth("login")}
                    data-testid="v3-topbar-login-btn"
                  >
                    Log in
                  </button>
                  <button
                    type="button"
                    className="v3-topbar-signup-btn"
                    disabled={locked}
                    onClick={() => onOpenAuth("signup")}
                    data-testid="v3-topbar-signup-btn"
                  >
                    Sign up
                  </button>
                </div>
              )}
              <button
                type="button"
                className="v3-icon-btn"
                disabled={locked}
                onClick={onToggleTheme}
                aria-label={
                  theme === "light"
                    ? "Switch to dark theme"
                    : "Switch to light theme"
                }
                data-testid="v3-theme-toggle"
              >
                {theme === "light" ? <Moon size={17} /> : <Sun size={17} />}
              </button>
              <button
                type="button"
                className="v3-icon-btn"
                disabled={locked}
                onClick={onOpenSettings}
                aria-label="Settings"
              >
                <Settings size={17} />
              </button>
            </>
          )}
        </div>
      </header>

      <main className="v3-main">{children}</main>

      <nav className="v3-mobile-nav" aria-label="Mobile modes">
        {V3_DESTINATIONS.map(({ id, label, ariaLabel, Icon }) => {
          const active = !isSecondaryRoute && mode === id;
          return (
            <button
              key={id}
              type="button"
              className={`v3-mobile-nav-item ${active ? "is-active" : ""}`}
              data-mode={id}
              aria-label={ariaLabel}
              aria-current={active ? "page" : undefined}
              disabled={locked}
              onClick={() => onNavigateMode(id)}
            >
              <Icon size={18} strokeWidth={2.1} aria-hidden="true" />
              <span>{label}</span>
            </button>
          );
        })}
      </nav>
    </div>
  );
}
