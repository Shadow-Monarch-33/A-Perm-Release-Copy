import {
  useEffect,
  useId,
  useLayoutEffect,
  useRef,
  useState,
  type KeyboardEvent as ReactKeyboardEvent,
  type ReactNode,
} from "react";
import {
  ChevronDown,
  Cloud,
  Compass,
  LogOut,
  Moon,
  Settings,
  Sun,
  Swords,
  Target,
  Timer as TimerIcon,
  User,
  UserCircle,
  UsersRound,
} from "lucide-react";
import { useLocation, useViewTransitionState } from "react-router";
import { NotificationBell } from "./NotificationBell";
import { APermWordmark } from "./APermWordmark";
import type { V3Mode } from "../../app/routePaths";
import { useOptionalAccount } from "../../accounts/AccountProvider";
import { accountProfileName, getAccountInitials } from "../me/profileIdentity";
import { ACTIVITY_LABEL, type CuberActivity } from "../me/publicCuberCards";
import {
  profileScopeKey,
  readCachedAvatarDataUrl,
  subscribeProfileChanges,
  syncPrivateProfileFromServer,
} from "../me/profileStorage";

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
  { id: "me", label: "Social", ariaLabel: "Social", Icon: UsersRound },
];

export function V3Shell({
  mode,
  receded = false,
  battleControlsOnly = false,
  isSecondaryRoute = false,
  isSocialRoute = false,
  locked = false,
  theme,
  profileActivity,
  onNavigateMode,
  onNavigateProfile,
  onToggleTheme,
  onOpenSettings,
  onOpenAuth,
  onSignInForNotifications,
  onOpenAccountDrawer,
  onOpenLogout,
  authenticationOverlay,
  children,
}: {
  mode: V3Mode;
  receded?: boolean;
  battleControlsOnly?: boolean;
  isSecondaryRoute?: boolean;
  isSocialRoute?: boolean;
  locked?: boolean;
  theme: "light" | "dark";
  profileActivity: CuberActivity;
  onNavigateMode: (mode: V3Mode) => void;
  onNavigateProfile: () => void;
  onToggleTheme: () => void;
  onOpenSettings: () => void;
  onOpenAuth: (mode: "signup" | "login") => void;
  onSignInForNotifications: () => void;
  onOpenAccountDrawer: () => void;
  onOpenLogout: () => void;
  authenticationOverlay?: ReactNode;
  children: ReactNode;
}) {
  const location = useLocation();
  const main = useRef<HTMLElement>(null);
  const routeKey = location.pathname + (location.pathname === "/profile/social" ? location.search : "");
  const lastScreen = useRef(routeKey);
  const transitionInProgress = useViewTransitionState(location.pathname);
  useLayoutEffect(() => {
    if (lastScreen.current === routeKey) return;
    lastScreen.current = routeKey;
    const page = main.current;
    if (!page) return;
    page.scrollTop = 0;
    if (transitionInProgress || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    // Also soften browser-history entries with no native transition and older browsers.
    const reveal = page.animate(
      [{ opacity: 0.75, transform: "translateY(3px)" }, { opacity: 1, transform: "none" }],
      { duration: 170, easing: "cubic-bezier(.2,.7,.25,1)" },
    );
    return () => reveal.cancel();
  }, [routeKey, transitionInProgress]);
  const navigationDisabled = locked || battleControlsOnly;
  const account = useOptionalAccount();
  const activeScope = account?.scope.kind === "account" ? account.scope : null;
  const isSignedIn = Boolean(activeScope);
  const authConfigured = Boolean(account?.configured);
  const scopeKey = profileScopeKey(account?.scope);
  const signedInId = activeScope?.accountId;
  const scopeKeyRef = useRef(scopeKey);
  scopeKeyRef.current = scopeKey;
  const [avatar, setAvatar] = useState(() => ({
    scopeKey,
    dataUrl: readCachedAvatarDataUrl(scopeKey),
  }));

  useEffect(() => {
    let active = true;
    const isCurrent = () => active && scopeKeyRef.current === scopeKey;
    const readCache = () => setAvatar({ scopeKey, dataUrl: readCachedAvatarDataUrl(scopeKey) });
    readCache();
    const unsubscribe = subscribeProfileChanges((refresh) => {
      if (!isCurrent()) return;
      if (refresh?.scopeKey === scopeKey) {
        setAvatar({ scopeKey, dataUrl: refresh.avatarDataUrl });
      } else if (!refresh) {
        readCache();
      }
    });
    // The photo should already be there on Solve, even on a new browser.
    if (signedInId) void syncPrivateProfileFromServer(signedInId, isCurrent).catch(() => {});
    return () => {
      active = false;
      unsubscribe();
    };
  }, [scopeKey, signedInId]);

  const avatarDataUrl = avatar.scopeKey === scopeKey ? avatar.dataUrl : null;
  const triggerLabel = activeScope ? accountProfileName(activeScope) : "Account";
  const initials = activeScope ? getAccountInitials(triggerLabel) : "";

  const [menuOpen, setMenuOpen] = useState(false);
  const menuWrapRef = useRef<HTMLDivElement>(null);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const menuRef = useRef<HTMLDivElement>(null);
  const menuId = useId();

  useEffect(() => {
    if (navigationDisabled && menuOpen) {
      setMenuOpen(false);
    }
  }, [navigationDisabled, menuOpen]);

  useEffect(() => {
    if (!menuOpen) return;
    const onPointerDown = (e: PointerEvent) => {
      if (
        menuWrapRef.current &&
        e.target instanceof Node &&
        !menuWrapRef.current.contains(e.target)
      ) {
        setMenuOpen(false);
      }
    };
    const onKeyDown = (e: globalThis.KeyboardEvent) => {
      if (e.key === "Escape") {
        e.preventDefault();
        e.stopPropagation();
        setMenuOpen(false);
        triggerRef.current?.focus();
      }
    };
    document.addEventListener("pointerdown", onPointerDown);
    window.addEventListener("keydown", onKeyDown, true);
    return () => {
      document.removeEventListener("pointerdown", onPointerDown);
      window.removeEventListener("keydown", onKeyDown, true);
    };
  }, [menuOpen]);

  function focusMenuItem(index: number) {
    const items = menuRef.current?.querySelectorAll<HTMLElement>('[role="menuitem"]');
    if (!items || items.length === 0) return;
    const clamped = ((index % items.length) + items.length) % items.length;
    items[clamped]?.focus();
  }

  function handleMenuKeyDown(e: ReactKeyboardEvent<HTMLDivElement>) {
    const items = Array.from(
      menuRef.current?.querySelectorAll<HTMLElement>('[role="menuitem"]') ?? [],
    );
    if (items.length === 0) return;
    const currentIdx = items.indexOf(document.activeElement as HTMLElement);
    if (e.key === "ArrowDown") {
      e.preventDefault();
      focusMenuItem(currentIdx + 1);
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      focusMenuItem(currentIdx <= 0 ? items.length - 1 : currentIdx - 1);
    } else if (e.key === "Home") {
      e.preventDefault();
      focusMenuItem(0);
    } else if (e.key === "End") {
      e.preventDefault();
      focusMenuItem(items.length - 1);
    } else if (e.key === "Tab") {
      setMenuOpen(false);
    }
  }

  function handleTriggerKeyDown(e: ReactKeyboardEvent<HTMLButtonElement>) {
    if (e.key === "ArrowDown" || e.key === "ArrowUp") {
      e.preventDefault();
      if (!menuOpen) {
        setMenuOpen(true);
        requestAnimationFrame(() => {
          focusMenuItem(e.key === "ArrowUp" ? -1 : 0);
        });
      }
    }
  }

  function closeAndRestoreTrigger() {
    setMenuOpen(false);
    triggerRef.current?.focus();
  }
  return (
    <div
      className="v3-shell"
      data-v3-mode={mode}
      data-receded={receded ? "true" : "false"}
      data-battle-room={battleControlsOnly || undefined}
      data-v3-secondary={isSecondaryRoute ? "true" : "false"}
    >
      <header className="v3-topbar">
        <button
          type="button"
          className="v3-brand-btn"
          disabled={navigationDisabled}
          onClick={() => onNavigateMode("solve")}
          aria-label="A Perm Solve"
          aria-description="Public beta"
        >
          <APermWordmark />
          <span className="v3-brand-beta" aria-hidden="true">Beta</span>
        </button>

        <nav className="v3-dock" aria-label="Primary modes">
          {V3_DESTINATIONS.map(({ id, label, ariaLabel, Icon }) => {
            const active = !isSecondaryRoute && mode === id && (id !== "me" || isSocialRoute);
            return (
              <button
                key={id}
                type="button"
                className={`v3-dock-item ${active ? "is-active" : ""}`}
                data-mode={id}
                aria-label={ariaLabel}
                aria-current={active ? "page" : undefined}
                disabled={navigationDisabled}
                onClick={() => onNavigateMode(id)}
              >
                <Icon size={15} strokeWidth={2.2} aria-hidden="true" />
                <span>{label}</span>
              </button>
            );
          })}
        </nav>

        <div className="v3-top-actions">
          {battleControlsOnly && (
            <button type="button" className="v3-icon-btn v3-battle-settings"
              aria-label="Settings" title="Settings" disabled={locked || receded}
              data-testid="v3-battle-settings" onClick={onOpenSettings}>
              <Settings size={17} aria-hidden="true" />
            </button>
          )}
          {!isSignedIn && authConfigured && (
            <div className="v3-topbar-auth" data-testid="v3-topbar-auth">
              <button
                type="button"
                className="v3-topbar-login-btn"
                disabled={navigationDisabled}
                onClick={() => onOpenAuth("login")}
                aria-haspopup="dialog" data-testid="v3-topbar-login-btn"
              >
                Log in
              </button>
              <button
                type="button"
                className="v3-topbar-signup-btn"
                disabled={navigationDisabled}
                onClick={() => onOpenAuth("signup")}
                aria-haspopup="dialog" data-testid="v3-topbar-signup-btn"
              >
                Sign up
              </button>
            </div>
          )}

          {signedInId && (
            <NotificationBell key={signedInId + location.pathname} viewer={signedInId}
              disabled={navigationDisabled || receded} onSignIn={onSignInForNotifications} />
          )}

          <div className="v3-account-menu-wrap" ref={menuWrapRef}>
            <button
              ref={triggerRef}
              type="button"
              className="v3-topbar-account-btn"
              disabled={navigationDisabled}
              onClick={() => setMenuOpen((prev) => !prev)}
              onKeyDown={handleTriggerKeyDown}
              data-testid="v3-topbar-account-btn"
              aria-haspopup="menu"
              aria-expanded={menuOpen}
              aria-controls={menuOpen ? menuId : undefined}
              aria-label={
                isSignedIn
                  ? `Account menu (${triggerLabel})`
                  : "Account menu"
              }
              title={triggerLabel}
              aria-description={isSignedIn ? `Activity: ${ACTIVITY_LABEL[profileActivity]}` : undefined}
            >
              {isSignedIn && (
                <span className="v3-topbar-activity-mark" data-activity={profileActivity}
                  data-testid="v3-topbar-activity-dot" aria-hidden="true">
                  {(["online", "idle", "away", "dnd", "offline"] as const).map((activity) => (
                    <span key={activity} className="v3-topbar-activity-dot"
                      data-activity={activity} data-current={activity === profileActivity} />
                  ))}
                </span>
              )}
              {avatarDataUrl ? (
                <span className="v3-topbar-avatar" aria-hidden="true">
                  <img
                    src={avatarDataUrl}
                    alt=""
                    className="v3-topbar-avatar-img"
                    data-testid="v3-topbar-avatar-img"
                  />
                </span>
              ) : initials ? (
                <span className="v3-topbar-avatar" aria-hidden="true">
                  {initials}
                </span>
              ) : (
                <User size={15} strokeWidth={2.1} aria-hidden="true" />
              )}
              <span className="v3-topbar-account-label">{triggerLabel}</span>
              <ChevronDown
                size={14}
                strokeWidth={2.1}
                className={`v3-topbar-chevron ${menuOpen ? "is-open" : ""}`}
                aria-hidden="true"
              />
            </button>

            {menuOpen && !navigationDisabled && (
              <div
                ref={menuRef}
                id={menuId}
                role="menu"
                aria-label="Account menu"
                className="v3-account-menu"
                data-testid="v3-account-menu"
                onKeyDown={handleMenuKeyDown}
              >
                <button
                  type="button"
                  role="menuitem"
                  className="v3-account-menu-item"
                  data-testid="v3-account-menu-profile"
                  onClick={() => {
                    setMenuOpen(false);
                    onNavigateProfile();
                  }}
                >
                  <UserCircle size={15} aria-hidden="true" />
                  <span>Profile</span>
                </button>

                <button
                  type="button"
                  role="menuitem"
                  className="v3-account-menu-item"
                  data-testid="v3-account-menu-settings"
                  onClick={() => {
                    closeAndRestoreTrigger();
                    onOpenSettings();
                  }}
                >
                  <Settings size={15} aria-hidden="true" />
                  <span>Settings</span>
                </button>

                <button
                  type="button"
                  role="menuitem"
                  className="v3-account-menu-item"
                  data-testid="v3-theme-toggle"
                  onClick={onToggleTheme}
                >
                  {theme === "light" ? <Moon size={15} aria-hidden="true" /> : <Sun size={15} aria-hidden="true" />}
                  <span>{theme === "light" ? "Switch to dark theme" : "Switch to light theme"}</span>
                </button>

                {isSignedIn && (
                  <button
                    type="button"
                    role="menuitem"
                    className="v3-account-menu-item"
                    data-testid="v3-account-menu-manage"
                    onClick={() => {
                      closeAndRestoreTrigger();
                      onOpenAccountDrawer();
                    }}
                  >
                    <Cloud size={15} aria-hidden="true" />
                    <span>Account &amp; sync</span>
                  </button>
                )}
                {isSignedIn && (
                  <>
                    <div className="v3-account-menu-separator" role="separator" />
                    <button
                      type="button"
                      role="menuitem"
                      className="v3-account-menu-item"
                      data-intent="logout"
                      data-testid="v3-account-menu-logout"
                      onClick={() => {
                        closeAndRestoreTrigger();
                        onOpenLogout();
                      }}
                    >
                      <LogOut size={15} aria-hidden="true" />
                      <span>Log out</span>
                    </button>
                  </>
                )}
              </div>
            )}
          </div>
        </div>
      </header>

      <main className="v3-main" ref={main}>{children}</main>

      <nav className="v3-mobile-nav" aria-label="Mobile modes">
        {V3_DESTINATIONS.map(({ id, label, ariaLabel, Icon }) => {
          const active = !isSecondaryRoute && mode === id && (id !== "me" || isSocialRoute);
          return (
            <button
              key={id}
              type="button"
              className={`v3-mobile-nav-item ${active ? "is-active" : ""}`}
              data-mode={id}
              aria-label={ariaLabel}
              aria-current={active ? "page" : undefined}
              disabled={navigationDisabled}
              onClick={() => onNavigateMode(id)}
            >
              <Icon size={18} strokeWidth={2.1} aria-hidden="true" />
              <span>{label}</span>
            </button>
          );
        })}
      </nav>
      {authenticationOverlay}
    </div>
  );
}
