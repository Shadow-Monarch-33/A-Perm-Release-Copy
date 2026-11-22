import { useCallback, useEffect, useRef, useState, type ReactNode } from "react";
import { createPortal } from "react-dom";
import {
  BookOpen,
  ChevronDown,
  ChevronRight,
  Menu,
  Moon,
  PanelLeftClose,
  PanelLeftOpen,
  Settings,
  Sun,
  Swords,
  Target,
  Timer,
  TrendingUp,
  X,
  type LucideIcon,
} from "lucide-react";
import { APermLogo } from "../components/APermLogo";
import { Dialog } from "../components/ui/Dialog";
import { Popover } from "../components/ui/Popover";
import { useOptionalInputCoordinator } from "../input/InputProvider";
import type { AppDestination } from "./routePaths";
import {
  NAV_TREE,
  findAncestorExpandKeys,
  isNavNodeAncestor,
  isNavPathExactActive,
  readStoredNavExpanded,
  writeStoredNavExpanded,
  type NavDestinationNode,
} from "./navTree";

export type { AppDestination };

const DEST_ICONS: Record<AppDestination, LucideIcon> = {
  timer: Timer,
  algorithms: BookOpen,
  practice: Target,
  compete: Swords,
  progress: TrendingUp,
};

function useIsDesktop(): boolean {
  const [desktop, setDesktop] = useState(() =>
    typeof window !== "undefined" && typeof window.matchMedia === "function"
      ? window.matchMedia("(min-width: 1024px)").matches
      : true,
  );

  useEffect(() => {
    if (typeof window === "undefined" || typeof window.matchMedia !== "function") {
      return;
    }
    const mq = window.matchMedia("(min-width: 1024px)");
    const update = () => setDesktop(mq.matches);
    update();
    mq.addEventListener("change", update);
    return () => mq.removeEventListener("change", update);
  }, []);

  return desktop;
}

export function AppLayout({
  collapsed,
  setCollapsed,
  scramble,
  timerSidebar,
  theme,
  destination,
  currentPath = "/timer",
  navigate,
  navigatePath,
  toggle,
  locked,
  isSecondaryRoute = false,
  openSettings,
  children,
}: {
  collapsed: boolean;
  setCollapsed: (v: boolean) => void;
  scramble: ReactNode;
  timerSidebar?: ReactNode;
  theme: "light" | "dark";
  destination: AppDestination;
  currentPath?: string;
  navigate: (next: AppDestination) => void;
  navigatePath?: (path: string) => void;
  toggle: () => void;
  locked: boolean;
  isSecondaryRoute?: boolean;
  openSettings: () => void;
  children: ReactNode;
}) {
  const [motion, setMotion] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [flyoutDestId, setFlyoutDestId] = useState<AppDestination | null>(null);
  const [flyoutMode, setFlyoutMode] = useState<"hover" | "explicit">("hover");
  const [flyoutRestoreFocus, setFlyoutRestoreFocus] = useState(false);
  const [tooltip, setTooltip] = useState<{
    label: string;
    top: number;
    left: number;
  } | null>(null);
  const flyoutTriggerRef = useRef<HTMLButtonElement | null>(null);
  const openTimerRef = useRef<number | null>(null);
  const closeTimerRef = useRef<number | null>(null);
  const lastPointerTypeRef = useRef<string>("mouse");
  const isDesktop = useIsDesktop();
  const coordinator = useOptionalInputCoordinator();

  const cancelTimers = useCallback(() => {
    if (openTimerRef.current !== null) {
      window.clearTimeout(openTimerRef.current);
      openTimerRef.current = null;
    }
    if (closeTimerRef.current !== null) {
      window.clearTimeout(closeTimerRef.current);
      closeTimerRef.current = null;
    }
  }, []);

  const closeFlyout = useCallback(
    (restoreFocus: boolean) => {
      cancelTimers();
      setFlyoutRestoreFocus(restoreFocus);
      setFlyoutDestId(null);
    },
    [cancelTimers],
  );

  const scheduleCloseFlyout = useCallback((delay = 180) => {
    if (closeTimerRef.current !== null) {
      window.clearTimeout(closeTimerRef.current);
    }
    closeTimerRef.current = window.setTimeout(() => {
      closeTimerRef.current = null;
      setFlyoutRestoreFocus(false);
      setFlyoutDestId(null);
    }, delay);
  }, []);

  const showRailTooltip = useCallback(
    (label: string, el: HTMLElement) => {
      if (!collapsed || flyoutDestId) return;
      const r = el.getBoundingClientRect();
      setTooltip({
        label,
        top: Math.round(r.top + r.height / 2),
        left: Math.round(r.right + 10),
      });
    },
    [collapsed, flyoutDestId],
  );

  useEffect(() => () => cancelTimers(), [cancelTimers]);

  useEffect(() => {
    if (!collapsed || locked) {
      cancelTimers();
      setFlyoutRestoreFocus(false);
      setFlyoutDestId(null);
      setTooltip(null);
    }
  }, [collapsed, locked, cancelTimers]);

  const [expandedKeys, setExpandedKeys] = useState<string[]>(() => {
    const stored = readStoredNavExpanded(
      typeof window !== "undefined" ? window.localStorage : null,
    );
    const ancestors = findAncestorExpandKeys(currentPath);
    return Array.from(new Set([...stored, ...ancestors]));
  });

  // On Timer desktop, start with subtrees folded so statistics & history get priority;
  // clicking a chevron on Timer still lets the user expand that group cleanly.
  const [timerExpandedKeys, setTimerExpandedKeys] = useState<string[]>([]);

  useEffect(() => {
    cancelTimers();
    setTimerExpandedKeys([]);
    setFlyoutRestoreFocus(false);
    setFlyoutDestId(null);
    setTooltip(null);
    const ancestors = findAncestorExpandKeys(currentPath);
    if (ancestors.length > 0) {
      setExpandedKeys((prev) => {
        const missing = ancestors.filter((k) => !prev.includes(k));
        if (missing.length === 0) return prev;
        const next = [...prev, ...missing];
        writeStoredNavExpanded(
          next,
          typeof window !== "undefined" ? window.localStorage : null,
        );
        return next;
      });
    }
  }, [currentPath, destination, cancelTimers]);

  const activeExpanded =
    destination === "timer" ? timerExpandedKeys : expandedKeys;

  const isKeyExpanded = (key: string) => activeExpanded.includes(key);

  const togglePersistentExpandKey = useCallback((key: string) => {
    setExpandedKeys((prev) => {
      const next = prev.includes(key)
        ? prev.filter((k) => k !== key)
        : [...prev, key];
      writeStoredNavExpanded(
        next,
        typeof window !== "undefined" ? window.localStorage : null,
      );
      return next;
    });
  }, []);

  const toggleExpandKey = (key: string) => {
    if (destination === "timer") {
      setTimerExpandedKeys((prev) =>
        prev.includes(key) ? prev.filter((k) => k !== key) : [...prev, key],
      );
      return;
    }
    togglePersistentExpandKey(key);
  };

  const handleNavClick = (id: AppDestination, pointerDetail: number) => {
    cancelTimers();
    setFlyoutRestoreFocus(false);
    setFlyoutDestId(null);
    setTooltip(null);
    navigate(id);
    setMobileMenuOpen(false);
    if (id === "timer" && pointerDetail > 0) {
      queueMicrotask(() => coordinator?.focusActiveTimer("solo-timer"));
    }
  };

  const handlePathClick = (path: string, pointerDetail: number) => {
    cancelTimers();
    setFlyoutRestoreFocus(false);
    setFlyoutDestId(null);
    setTooltip(null);
    if (navigatePath) {
      navigatePath(path);
    } else {
      navigate(
        NAV_TREE.find((d) => isNavPathExactActive(d.path, path))?.id ?? "timer",
      );
    }
    setMobileMenuOpen(false);
    if ((path === "/" || path === "/timer") && pointerDetail > 0) {
      queueMicrotask(() => coordinator?.focusActiveTimer("solo-timer"));
    }
  };

  const renderMethodAndStageBranches = (
    dest: NavDestinationNode,
    expandedCheck: (k: string) => boolean,
    onToggleKey: (k: string) => void,
  ) => (
    <div className="nav-sublist" role="group" aria-label={`${dest.label} navigation items`}>
      {dest.children?.map((leaf) => {
        const exact = isNavPathExactActive(leaf.path, currentPath);
        return (
          <button
            key={leaf.id}
            type="button"
            className={`nav-subitem ${exact ? "active" : ""}`}
            aria-current={exact ? "page" : undefined}
            disabled={locked}
            onClick={(e) => handlePathClick(leaf.path, e.detail)}
          >
            <span className="nav-sublabel">{leaf.label}</span>
          </button>
        );
      })}

      {dest.methods?.map((method) => {
        const mKey = `algorithms:${method.id}`;
        const mExpanded = expandedCheck(mKey);
        const exactMethod =
          method.id !== "other-methods" &&
          isNavPathExactActive(method.path, currentPath);
        const ancestorMethod =
          method.id === "other-methods"
            ? Boolean(
                method.stages?.some(
                  (s) =>
                    isNavPathExactActive(s.path, currentPath) ||
                    isNavNodeAncestor(s.path, currentPath),
                ),
              )
            : isNavNodeAncestor(method.path, currentPath);

        return (
          <div key={method.id} className="nav-branch">
            <div className="nav-item-row">
              <button
                type="button"
                className={`nav-subitem nav-method-item ${exactMethod ? "active" : ""} ${ancestorMethod ? "is-ancestor" : ""}`}
                aria-current={exactMethod ? "page" : undefined}
                disabled={locked}
                onClick={(e) => {
                  if (method.id === "other-methods") {
                    onToggleKey(mKey);
                  } else {
                    handlePathClick(method.path, e.detail);
                  }
                }}
              >
                <span className="nav-sublabel">{method.label}</span>
              </button>
              {method.stages && method.stages.length > 0 && (
                <button
                  type="button"
                  className="nav-chevron-btn"
                  aria-expanded={mExpanded}
                  aria-label={`${mExpanded ? "Collapse" : "Expand"} ${method.label}`}
                  disabled={locked}
                  onClick={() => onToggleKey(mKey)}
                >
                  {mExpanded ? (
                    <ChevronDown size={13} />
                  ) : (
                    <ChevronRight size={13} />
                  )}
                </button>
              )}
            </div>

            {method.stages && mExpanded && (
              <div
                className="nav-stage-list"
                role="group"
                aria-label={`${method.label} stages`}
              >
                {method.stages.map((st) => {
                  const stActive = isNavPathExactActive(st.path, currentPath);
                  return (
                    <button
                      key={st.id}
                      type="button"
                      className={`nav-stage-item ${stActive ? "active" : ""}`}
                      aria-current={stActive ? "page" : undefined}
                      disabled={locked}
                      onClick={(e) => handlePathClick(st.path, e.detail)}
                    >
                      <span>{st.label}</span>
                    </button>
                  );
                })}
              </div>
            )}
          </div>
        );
      })}
    </div>
  );

  const flyoutDest = flyoutDestId
    ? NAV_TREE.find((d) => d.id === flyoutDestId) ?? null
    : null;

  return (
    <div
      className={`app-shell ${collapsed ? "sidebar-collapsed" : ""}`}
      data-sidebar-motion={motion}
      data-destination={destination}
    >
      <aside className="sidebar" aria-label="Application sidebar">
        <div className="sidebar-header">
          {collapsed ? (
            <button
              type="button"
              className="rail-logo-expand-btn sidebar-toggle"
              aria-label="Expand sidebar"
              aria-expanded={false}
              onClick={(e) => {
                setMotion(e.detail > 0);
                closeFlyout(false);
                setTooltip(null);
                setCollapsed(false);
              }}
              onPointerEnter={(e) =>
                showRailTooltip("Expand sidebar", e.currentTarget)
              }
              onPointerLeave={() => setTooltip(null)}
              onFocus={(e) => showRailTooltip("Expand sidebar", e.currentTarget)}
              onBlur={() => setTooltip(null)}
            >
              <span className="rail-logo-layer" aria-hidden="true">
                <span className="brand-logo-frame">
                  <APermLogo size={20} />
                </span>
              </span>
              <span className="rail-expand-layer" aria-hidden="true">
                <PanelLeftOpen size={18} strokeWidth={1.85} />
              </span>
            </button>
          ) : (
            <>
              <button
                type="button"
                className="brand"
                disabled={locked}
                onClick={(e) => handleNavClick("timer", e.detail)}
                aria-label="A Perm home"
                title="A Perm home"
              >
                <div className="brand-logo-frame">
                  <APermLogo size={20} />
                </div>
                <div className="brand-text">
                  <span className="brand-name">
                    A Perm<span className="brand-dot">.</span>
                  </span>
                  <span className="brand-caption">SPEEDCUBING</span>
                </div>
              </button>
              <button
                type="button"
                className="icon-button sidebar-toggle"
                aria-label="Collapse sidebar"
                aria-expanded={true}
                onClick={(e) => {
                  setMotion(e.detail > 0);
                  closeFlyout(false);
                  setTooltip(null);
                  setCollapsed(true);
                }}
                title="Collapse sidebar"
              >
                <PanelLeftClose size={17} strokeWidth={1.85} />
              </button>
            </>
          )}
        </div>

        <div
          className={`sidebar-nav-scroll ${!collapsed && !isSecondaryRoute && destination === "timer" && timerExpandedKeys.length > 0 ? "is-timer-peeking" : ""}`}
        >
          <nav className="sidebar-nav" aria-label="Main navigation">
            {NAV_TREE.map((item) => {
              const Icon = DEST_ICONS[item.id];
              const isDestActive = !isSecondaryRoute && destination === item.id;
              const isExact =
                !isSecondaryRoute && isNavPathExactActive(item.path, currentPath);
              const isAncestor = isDestActive && !isExact;
              const hasSubnav = Boolean(
                item.expandKey && (item.children?.length || item.methods?.length),
              );
              const expanded = Boolean(
                item.expandKey && isKeyExpanded(item.expandKey),
              );

              if (collapsed) {
                const isFlyoutOpen = flyoutDestId === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    className={`nav-item rail-nav-item ${isDestActive ? "active" : ""} ${isFlyoutOpen ? "flyout-open" : ""}`}
                    aria-current={isExact ? "page" : undefined}
                    aria-label={item.label}
                    aria-haspopup={hasSubnav ? "dialog" : undefined}
                    aria-expanded={hasSubnav ? isFlyoutOpen : undefined}
                    aria-keyshortcuts={hasSubnav ? "ArrowRight" : undefined}
                    disabled={locked}
                    onPointerDown={(e) => {
                      lastPointerTypeRef.current = e.pointerType;
                    }}
                    onPointerEnter={(e) => {
                      if (e.pointerType !== "mouse" || locked) return;
                      cancelTimers();
                      if (hasSubnav) {
                        setTooltip(null);
                        const triggerEl = e.currentTarget;
                        if (flyoutDestId !== null) {
                          flyoutTriggerRef.current = triggerEl;
                          setFlyoutMode("hover");
                          setFlyoutRestoreFocus(false);
                          setFlyoutDestId(item.id);
                        } else {
                          openTimerRef.current = window.setTimeout(() => {
                            openTimerRef.current = null;
                            flyoutTriggerRef.current = triggerEl;
                            setFlyoutMode("hover");
                            setFlyoutRestoreFocus(false);
                            setFlyoutDestId(item.id);
                          }, 90);
                        }
                      } else {
                        if (flyoutDestId !== null && flyoutMode === "hover") {
                          scheduleCloseFlyout(120);
                        }
                        showRailTooltip(item.label, e.currentTarget);
                      }
                    }}
                    onPointerLeave={(e) => {
                      if (openTimerRef.current !== null) {
                        window.clearTimeout(openTimerRef.current);
                        openTimerRef.current = null;
                      }
                      setTooltip((curr) =>
                        curr?.label === item.label ? null : curr,
                      );
                      if (
                        e.pointerType === "mouse" &&
                        flyoutDestId !== null &&
                        flyoutMode === "hover"
                      ) {
                        scheduleCloseFlyout(180);
                      }
                    }}
                    onFocus={(e) => {
                      if (!flyoutDestId) {
                        showRailTooltip(item.label, e.currentTarget);
                      }
                    }}
                    onBlur={() => setTooltip(null)}
                    onKeyDown={(e) => {
                      if (hasSubnav && !locked && e.key === "ArrowRight") {
                        e.preventDefault();
                        cancelTimers();
                        setTooltip(null);
                        flyoutTriggerRef.current = e.currentTarget;
                        setFlyoutMode("explicit");
                        setFlyoutRestoreFocus(true);
                        setFlyoutDestId(item.id);
                      }
                    }}
                    onClick={(e) => {
                      cancelTimers();
                      setTooltip(null);
                      if (hasSubnav && lastPointerTypeRef.current === "touch") {
                        lastPointerTypeRef.current = "mouse";
                        if (flyoutDestId !== item.id) {
                          flyoutTriggerRef.current = e.currentTarget;
                          setFlyoutMode("explicit");
                          setFlyoutRestoreFocus(true);
                          setFlyoutDestId(item.id);
                          return;
                        }
                      }
                      lastPointerTypeRef.current = "mouse";
                      handleNavClick(item.id, e.detail);
                    }}
                  >
                    <Icon size={19} strokeWidth={1.85} className="nav-icon" />
                    {isDestActive && (
                      <span className="rail-active-dot" aria-hidden="true" />
                    )}
                  </button>
                );
              }

              return (
                <div key={item.id} className="nav-group">
                  <div className="nav-item-row">
                    <button
                      type="button"
                      className={`nav-item ${isExact || (isDestActive && !hasSubnav) ? "active" : ""} ${isAncestor ? "is-ancestor" : ""}`}
                      aria-current={isExact ? "page" : undefined}
                      disabled={locked}
                      onClick={(e) => handleNavClick(item.id, e.detail)}
                      title={item.label}
                    >
                      <Icon size={17} className="nav-icon" />
                      <span className="nav-label">{item.label}</span>
                      {(isExact || isAncestor) && (
                        <span className="nav-indicator" aria-hidden="true" />
                      )}
                    </button>
                    {hasSubnav && item.expandKey && (
                      <button
                        type="button"
                        className="nav-chevron-btn"
                        aria-expanded={expanded}
                        aria-label={`${expanded ? "Collapse" : "Expand"} ${item.label}`}
                        disabled={locked}
                        onClick={() => toggleExpandKey(item.expandKey!)}
                      >
                        {expanded ? (
                          <ChevronDown size={14} />
                        ) : (
                          <ChevronRight size={14} />
                        )}
                      </button>
                    )}
                  </div>

                  {hasSubnav &&
                    expanded &&
                    renderMethodAndStageBranches(
                      item,
                      isKeyExpanded,
                      toggleExpandKey,
                    )}
                </div>
              );
            })}
          </nav>
        </div>

        {destination === "timer" && !collapsed && !isSecondaryRoute && (
          <div className="sidebar-timer-workbench timer-history">
            {timerSidebar}
          </div>
        )}

        {(destination !== "timer" || isSecondaryRoute) && (
          <div className="sidebar-spacer" aria-hidden="true" />
        )}

        <div className="sidebar-footer">
          <button
            type="button"
            className="utility-settings"
            disabled={locked}
            onClick={() => {
              closeFlyout(false);
              setTooltip(null);
              openSettings();
            }}
            aria-label="Settings"
            title={collapsed ? undefined : "Settings"}
            onPointerEnter={(e) => {
              if (collapsed && e.pointerType === "mouse") {
                showRailTooltip("Settings", e.currentTarget);
              }
            }}
            onPointerLeave={() => setTooltip(null)}
            onFocus={(e) => {
              if (collapsed && !flyoutDestId) {
                showRailTooltip("Settings", e.currentTarget);
              }
            }}
            onBlur={() => setTooltip(null)}
          >
            <Settings size={collapsed ? 19 : 17} strokeWidth={1.85} />
            <span className="utility-settings-label">Settings</span>
          </button>
          <button
            type="button"
            className={`icon-button sidebar-theme-btn ${isDesktop ? "theme-toggle" : ""}`}
            onClick={toggle}
            disabled={locked}
            aria-label={`Switch to ${theme === "light" ? "dark" : "light"} theme`}
            title={
              collapsed
                ? undefined
                : `Switch to ${theme === "light" ? "dark" : "light"} theme`
            }
            onPointerEnter={(e) => {
              if (collapsed && e.pointerType === "mouse") {
                showRailTooltip(
                  theme === "light" ? "Dark theme" : "Light theme",
                  e.currentTarget,
                );
              }
            }}
            onPointerLeave={() => setTooltip(null)}
            onFocus={(e) => {
              if (collapsed && !flyoutDestId) {
                showRailTooltip(
                  theme === "light" ? "Dark theme" : "Light theme",
                  e.currentTarget,
                );
              }
            }}
            onBlur={() => setTooltip(null)}
          >
            {theme === "light" ? (
              <Moon size={collapsed ? 19 : 16} strokeWidth={1.85} />
            ) : (
              <Sun size={collapsed ? 19 : 16} strokeWidth={1.85} />
            )}
          </button>
        </div>
        {!collapsed && (
          <div className="sidebar-legal-footer">
            <button
              type="button"
              className="sidebar-legal-link"
              disabled={locked}
              onClick={(e) => handlePathClick("/legal/privacy", e.detail)}
            >
              Privacy · Terms · Licenses
            </button>
          </div>
        )}
      </aside>

      {collapsed &&
        !locked &&
        !flyoutDestId &&
        tooltip &&
        typeof document !== "undefined" &&
        createPortal(
          <div
            className="rail-tooltip"
            role="tooltip"
            style={{ top: `${tooltip.top}px`, left: `${tooltip.left}px` }}
          >
            {tooltip.label}
          </div>,
          document.body,
        )}

      {/* Collapsed sidebar subnavigation flyout */}
      <Popover
        open={Boolean(collapsed && !locked && flyoutDest)}
        onClose={() => {
          cancelTimers();
          const flyoutHadFocus = Boolean(
            document
              .querySelector(".nav-flyout-popover")
              ?.contains(document.activeElement),
          );
          setFlyoutRestoreFocus(flyoutMode === "explicit" || flyoutHadFocus);
          setFlyoutDestId(null);
        }}
        triggerRef={flyoutTriggerRef}
        ariaLabel={flyoutDest ? `${flyoutDest.label} subnavigation` : "Subnavigation"}
        className="puzzle-popover nav-flyout-popover"
        backdropClassName="puzzle-backdrop nav-flyout-backdrop"
        placement="right"
        showBackdrop={false}
        autoFocusOnOpen={flyoutMode === "explicit"}
        restoreFocusOnClose={flyoutRestoreFocus}
        onPointerEnter={() => {
          cancelTimers();
          setTooltip(null);
        }}
        onPointerLeave={() => {
          if (flyoutMode === "hover") {
            scheduleCloseFlyout(180);
          }
        }}
        onKeyDownExtra={(e) => {
          if (
            e.key === "ArrowLeft" &&
            !(
              e.target instanceof HTMLInputElement ||
              e.target instanceof HTMLTextAreaElement ||
              e.target instanceof HTMLSelectElement
            )
          ) {
            e.preventDefault();
            closeFlyout(true);
          }
        }}
      >
        {flyoutDest && (
          <div className="nav-flyout-content">
            <div className="puzzle-popover-header">
              <button
                type="button"
                className="nav-flyout-title-btn"
                disabled={locked}
                onClick={(e) => handleNavClick(flyoutDest.id, e.detail)}
              >
                {flyoutDest.label}
              </button>
              <button
                type="button"
                className="icon-button puzzle-close-btn"
                onClick={() => closeFlyout(true)}
                aria-label="Close subnavigation"
              >
                <X size={15} />
              </button>
            </div>
            <div className="nav-flyout-tree">
              {renderMethodAndStageBranches(
                flyoutDest,
                (k) => expandedKeys.includes(k),
                togglePersistentExpandKey,
              )}
            </div>
          </div>
        )}
      </Popover>

      <div className="workspace">
        <header className="topbar">
          <div className="mobile-brand">
            <button
              type="button"
              className="icon-button mobile-menu-btn"
              disabled={locked}
              aria-label="Open navigation menu"
              onClick={() => setMobileMenuOpen(true)}
            >
              <Menu size={18} />
            </button>
            <APermLogo size={20} />
            <span className="mobile-brand-name">
              A Perm<span className="brand-dot">.</span>
            </span>
          </div>

          <nav className="tablet-nav" aria-label="Tablet navigation">
            {NAV_TREE.map((item) => {
              const Icon = DEST_ICONS[item.id];
              const active = !isSecondaryRoute && destination === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  className={`nav-item ${active ? "active" : ""}`}
                  aria-current={active ? "page" : undefined}
                  disabled={locked}
                  onClick={(e) => handleNavClick(item.id, e.detail)}
                >
                  <Icon size={16} className="nav-icon" />
                  <span className="nav-label">{item.label}</span>
                </button>
              );
            })}
          </nav>

          <div className="topbar-utilities">
            <button
              type="button"
              className="utility-settings utility-settings-mobile"
              onClick={openSettings}
              disabled={locked}
              aria-label="Settings"
              title="Settings"
            >
              <Settings size={18} />
            </button>
            <button
              type="button"
              className={`icon-button ${!isDesktop ? "theme-toggle" : ""}`}
              onClick={toggle}
              disabled={locked}
              aria-label={`Switch to ${theme === "light" ? "dark" : "light"} theme`}
              title={`Switch to ${theme === "light" ? "dark" : "light"} theme`}
            >
              {theme === "light" ? <Moon size={18} /> : <Sun size={18} />}
            </button>
          </div>
        </header>

        <nav className="mobile-navigation" aria-label="Mobile navigation">
          {NAV_TREE.map((item) => {
            const Icon = DEST_ICONS[item.id];
            const active = !isSecondaryRoute && destination === item.id;
            return (
              <button
                key={item.id}
                type="button"
                className={`mobile-nav-item ${active ? "active" : ""}`}
                aria-label={item.label}
                aria-current={active ? "page" : undefined}
                disabled={locked}
                onClick={(e) => handleNavClick(item.id, e.detail)}
              >
                <Icon size={18} />
                <span className="mobile-nav-label">{item.label}</span>
              </button>
            );
          })}
        </nav>

        <div className="workspace-scramble" hidden={destination !== "timer" || isSecondaryRoute}>
          {scramble}
        </div>

        <main>
          {locked && (
            <p className="navigation-lock" role="status">
              Finish or cancel the attempt to switch sections.
            </p>
          )}
          {children}
        </main>
      </div>

      {/* Responsive navigation drawer for mobile/tablet expandable tree */}
      <Dialog
        open={mobileMenuOpen}
        onClose={() => setMobileMenuOpen(false)}
        ariaLabelledBy="mobile-nav-drawer-title"
        className="mobile-nav-drawer"
      >
        <header className="mobile-nav-drawer-header">
          <div className="brand">
            <div className="brand-logo-frame">
              <APermLogo size={18} />
            </div>
            <h2 id="mobile-nav-drawer-title">Navigation</h2>
          </div>
          <button
            type="button"
            autoFocus
            className="icon-button"
            aria-label="Close navigation menu"
            onClick={() => setMobileMenuOpen(false)}
          >
            <X size={18} />
          </button>
        </header>
        <div className="mobile-nav-drawer-body">
          {mobileMenuOpen && (
            <nav className="sidebar-nav" aria-label="Drawer navigation">
              {NAV_TREE.map((item) => {
                const Icon = DEST_ICONS[item.id];
                const isDestActive = !isSecondaryRoute && destination === item.id;
                const isExact =
                  !isSecondaryRoute && isNavPathExactActive(item.path, currentPath);
                const isAncestor = isDestActive && !isExact;
                const hasSubnav = Boolean(
                  item.expandKey && (item.children?.length || item.methods?.length),
                );
                const expanded = Boolean(
                  item.expandKey && expandedKeys.includes(item.expandKey),
                );

                return (
                  <div key={item.id} className="nav-group">
                    <div className="nav-item-row">
                      <button
                        type="button"
                        className={`nav-item ${isExact || (isDestActive && !hasSubnav) ? "active" : ""} ${isAncestor ? "is-ancestor" : ""}`}
                        aria-current={isExact ? "page" : undefined}
                        disabled={locked}
                        onClick={(e) => handleNavClick(item.id, e.detail)}
                      >
                        <Icon size={17} className="nav-icon" />
                        <span className="nav-label">{item.label}</span>
                      </button>
                      {hasSubnav && item.expandKey && (
                        <button
                          type="button"
                          className="nav-chevron-btn"
                          aria-expanded={expanded}
                          aria-label={`${expanded ? "Collapse" : "Expand"} ${item.label}`}
                          disabled={locked}
                          onClick={() =>
                            setExpandedKeys((prev) => {
                              const next = prev.includes(item.expandKey!)
                                ? prev.filter((k) => k !== item.expandKey)
                                : [...prev, item.expandKey!];
                              writeStoredNavExpanded(
                                next,
                                typeof window !== "undefined" ? window.localStorage : null,
                              );
                              return next;
                            })
                          }
                        >
                          {expanded ? (
                            <ChevronDown size={14} />
                          ) : (
                            <ChevronRight size={14} />
                          )}
                        </button>
                      )}
                    </div>
                    {hasSubnav &&
                      expanded &&
                      renderMethodAndStageBranches(
                        item,
                        (k) => expandedKeys.includes(k),
                        (k) =>
                          setExpandedKeys((prev) => {
                            const next = prev.includes(k)
                              ? prev.filter((x) => x !== k)
                              : [...prev, k];
                            writeStoredNavExpanded(
                              next,
                              typeof window !== "undefined" ? window.localStorage : null,
                            );
                            return next;
                          }),
                      )}
                  </div>
                );
              })}
            </nav>
          )}
        </div>
        <div className="mobile-nav-drawer-footer">
          <button
            type="button"
            className="utility-settings"
            disabled={locked}
            onClick={() => {
              setMobileMenuOpen(false);
              openSettings();
            }}
          >
            <Settings size={17} />
            <span>Settings</span>
          </button>
          <button
            type="button"
            className="sidebar-legal-link"
            disabled={locked}
            onClick={(e) => handlePathClick("/legal/privacy", e.detail)}
          >
            Privacy · Terms · Licenses
          </button>
        </div>
      </Dialog>
    </div>
  );
}
