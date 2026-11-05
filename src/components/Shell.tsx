import {
  Box,
  Timer,
  BookOpen,
  Moon,
  Sun,
  HardDrive,
  Settings2,
} from "lucide-react";
import type { ReactNode } from "react";
type Destination = "timer" | "algorithms";
export function Shell({
  children,
  theme,
  toggle,
  locked,
  openSettings,
  destination,
  navigate,
}: {
  openSettings: () => void;
  children: ReactNode;
  theme: string;
  toggle: () => void;
  locked: boolean;
  destination: Destination;
  navigate: (next: Destination) => void;
}) {
  const navigation = (
    <>
      {(
        [
          ["timer", "Timer", Timer],
          ["algorithms", "Algorithms", BookOpen],
        ] as const
      ).map(([id, label, Icon]) => (
        <button
          key={id}
          className="nav-item"
          aria-current={destination === id ? "page" : undefined}
          disabled={locked && destination !== id}
          title={
            locked ? "Finish or cancel the attempt to navigate." : undefined
          }
          onClick={() => navigate(id)}
        >
          <Icon size={18} />
          {label}
        </button>
      ))}
    </>
  );
  return (
    <div className="app-shell">
      <aside className="sidebar">
        <button
          className="brand"
          onClick={() => navigate("timer")}
          aria-label="CubeLab home"
        >
          <Box size={28} />
          <span>
            CubeLab<span className="brand-dot">.</span>
          </span>
        </button>
        <nav aria-label="Main navigation">
          {navigation}
          <button
            className="nav-secondary"
            disabled={locked}
            onClick={openSettings}
          >
            <Settings2 size={18} />
            Settings
          </button>
        </nav>
        <div className="sidebar-note">
          <HardDrive size={17} />
          <span>
            Your cube. Your pace.
            <br />
            <span>Stored on this device.</span>
          </span>
        </div>
      </aside>
      <div className="workspace">
        <header className="topbar">
          <span className="mobile-brand">
            <Box size={23} />
            CubeLab.
          </span>
          <span className="desktop-breadcrumb">
            Workspace <span>/</span>{" "}
            {destination === "timer" ? "Timer" : "Algorithms"}
          </span>
          <button
            className="icon-button"
            onClick={toggle}
            disabled={locked}
            aria-label={`Switch to ${theme === "light" ? "dark" : "light"} theme`}
          >
            {theme === "light" ? <Moon size={19} /> : <Sun size={19} />}
          </button>
        </header>
        <nav className="mobile-navigation" aria-label="Mobile navigation">
          {navigation}
          <button
            className="icon-button"
            aria-label="Settings"
            disabled={locked}
            onClick={openSettings}
          >
            <Settings2 size={18} />
          </button>
        </nav>
        <main>
          {locked && (
            <p className="navigation-lock" role="status">
              Finish or cancel the attempt to switch sections.
            </p>
          )}
          {children}
        </main>
      </div>
    </div>
  );
}
