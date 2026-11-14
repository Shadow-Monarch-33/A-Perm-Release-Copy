import { Timer, BarChart3, BookOpen, Moon, Sun, Settings2, PanelLeftClose, PanelLeftOpen, ScanLine, Swords } from "lucide-react";
import { useEffect, useState, type ReactNode } from "react";
import { APermLogo } from "./APermLogo";

type Destination = "timer" | "analytics" | "algorithms" | "practice" | "multiplayer";

export function Shell({
  children,
  theme,
  toggle,
  locked,
  openSettings,
  destination,
  navigate,
  collapsed,
  setCollapsed,
  renderHistory,
  scramble,
}: {
  children: ReactNode;
  theme: string;
  toggle: () => void;
  locked: boolean;
  openSettings: () => void;
  destination: Destination;
  navigate: (next: Destination) => void;
  collapsed: boolean;
  setCollapsed: (collapsed: boolean) => void;
  renderHistory: (host: HTMLDivElement | null) => ReactNode;
  scramble: ReactNode;
}) {
  const [desktop, setDesktop] = useState(() => matchMedia("(min-width: 801px)").matches);
  const [desktopHost, setDesktopHost] = useState<HTMLDivElement | null>(null);
  const [mobileHost, setMobileHost] = useState<HTMLDivElement | null>(null);
  const [motion, setMotion] = useState(false);

  useEffect(() => {
    const media = matchMedia("(min-width: 801px)");
    const change = () => setDesktop(media.matches);
    media.addEventListener("change", change);
    return () => media.removeEventListener("change", change);
  }, []);

  const navItems = [
    {
      id: "timer" as const,
      label: "Timer",
      icon: Timer,
      action: () => navigate("timer"),
      active: destination === "timer",
      disabled: locked && destination !== "timer",
    },
    {
      id: "analytics" as const,
      label: "Analytics",
      icon: BarChart3,
      action: () => navigate("analytics"),
      active: destination === "analytics",
      disabled: locked && destination !== "analytics",
    },
    {
      id: "algorithms" as const,
      label: "Algorithms",
      icon: BookOpen,
      action: () => navigate("algorithms"),
      active: destination === "algorithms",
      disabled: locked && destination !== "algorithms",
    },
    {
      id: "practice" as const,
      label: "Practice",
      icon: ScanLine,
      action: () => navigate("practice"),
      active: destination === "practice",
      disabled: locked && destination !== "practice",
    },
    {
      id: "multiplayer" as const,
      label: "Battle",
      icon: Swords,
      action: () => navigate("multiplayer"),
      active: destination === "multiplayer",
      disabled: locked && destination !== "multiplayer",
    },
    {
      id: "settings" as const,
      label: "Settings",
      icon: Settings2,
      action: openSettings,
      active: false,
      disabled: locked,
    },
  ];

  return (
    <div
      className={`app-shell ${collapsed ? "sidebar-collapsed" : ""}`}
      data-sidebar-motion={motion}
    >
      <aside className="sidebar" aria-label="Application sidebar">
        <div className="sidebar-header">
          <button
            className="brand"
            onClick={() => navigate("timer")}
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
            className="icon-button sidebar-toggle"
            aria-label={collapsed ? "Expand sidebar" : "Collapse sidebar"}
            aria-expanded={!collapsed}
            onClick={(e) => {
              setMotion(e.detail > 0);
              setCollapsed(!collapsed);
            }}
            title={collapsed ? "Expand sidebar" : "Collapse sidebar"}
          >
            {collapsed ? <PanelLeftOpen size={18} /> : <PanelLeftClose size={18} />}
          </button>
        </div>

        <nav className="sidebar-nav" aria-label="Main navigation">
          {navItems.map((item) => (
            <button
              key={item.id}
              className={`nav-item ${item.active ? "active" : ""}`}
              aria-label={item.label}
              aria-current={item.active ? "page" : undefined}
              disabled={item.disabled}
              title={item.disabled ? "Finish or cancel the attempt to navigate." : item.label}
              onClick={item.action}
            >
              <item.icon size={18} className="nav-icon" />
              <span className="nav-label">{item.label}</span>
              {item.active && <span className="nav-indicator" aria-hidden="true" />}
            </button>
          ))}
        </nav>

        <div className="sidebar-divider" aria-hidden="true" />

        <div className="sidebar-history" ref={setDesktopHost} hidden={collapsed} />
      </aside>

      <div className="workspace">
        <header className="topbar">
          <div className="mobile-brand">
            <APermLogo size={20} />
            <span className="mobile-brand-name">
              A Perm<span className="brand-dot">.</span>
            </span>
          </div>
          <button
            className="icon-button theme-toggle"
            onClick={toggle}
            disabled={locked}
            aria-label={`Switch to ${theme === "light" ? "dark" : "light"} theme`}
            title={`Switch to ${theme === "light" ? "dark" : "light"} theme`}
          >
            {theme === "light" ? <Moon size={18} /> : <Sun size={18} />}
          </button>
        </header>

        <nav className="mobile-navigation" aria-label="Mobile navigation">
          {navItems.map((item) => (
            <button
              key={item.id}
              className={`mobile-nav-item ${item.active ? "active" : ""}`}
              aria-label={item.label}
              aria-current={item.active ? "page" : undefined}
              disabled={item.disabled}
              onClick={item.action}
            >
              <item.icon size={18} />
              <span className="mobile-nav-label">{item.label}</span>
            </button>
          ))}
        </nav>

        <div className="workspace-scramble" hidden={destination !== "timer"}>
          {scramble}
        </div>

        <main>
          {locked && (
            <p className="navigation-lock" role="status">
              Finish or cancel the attempt to switch sections.
            </p>
          )}
          {children}
          <div
            className="mobile-history"
            ref={setMobileHost}
            hidden={destination !== "timer"}
          />
        </main>
      </div>

      {renderHistory(desktop ? desktopHost : mobileHost)}
    </div>
  );
}
