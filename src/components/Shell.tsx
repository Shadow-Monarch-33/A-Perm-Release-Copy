import { Box, Timer, Moon, Sun, HardDrive, Settings2 } from "lucide-react";
import type { ReactNode } from "react";
export function Shell({
  children,
  theme,
  toggle,
  locked,
  openSettings,
}: {
  openSettings: () => void;
  children: ReactNode;
  theme: string;
  toggle: () => void;
  locked: boolean;
}) {
  return (
    <div className="app-shell">
      <aside className="sidebar">
        <a className="brand" href="./" aria-label="CubeLab home">
          <Box size={28} />
          <span>
            CubeLab<span className="brand-dot">.</span>
          </span>
        </a>
        <nav aria-label="Main navigation">
          <a className="nav-item" href="#timer" aria-current="page">
            <Timer size={19} />
            Timer
          </a>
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
            Workspace <span>/</span> Timer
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
        <main>{children}</main>
      </div>
    </div>
  );
}
