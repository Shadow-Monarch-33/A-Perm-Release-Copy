import { Box, Timer, BookOpen, Moon, Sun, Settings2, PanelLeftClose, PanelLeftOpen, ScanLine } from "lucide-react";
import { useEffect, useState, type ReactNode } from "react";
type Destination = "timer" | "algorithms" | "practice";
export function Shell({ children, theme, toggle, locked, openSettings, destination, navigate, collapsed, setCollapsed, renderHistory, scramble }: {
  children: ReactNode; theme: string; toggle: () => void; locked: boolean; openSettings: () => void;
  destination: Destination; navigate: (next: Destination) => void;
  collapsed: boolean; setCollapsed: (collapsed: boolean) => void;
  renderHistory: (host: HTMLDivElement | null) => ReactNode; scramble: ReactNode;
}) {
  const [desktop, setDesktop] = useState(() => matchMedia('(min-width: 801px)').matches);
  const [desktopHost, setDesktopHost] = useState<HTMLDivElement | null>(null);
  const [mobileHost, setMobileHost] = useState<HTMLDivElement | null>(null);
  const [motion, setMotion] = useState(false);
  useEffect(() => {
    const media = matchMedia('(min-width: 801px)');
    const change = () => setDesktop(media.matches);
    media.addEventListener('change', change);
    return () => media.removeEventListener('change', change);
  }, []);
  const navigation = <>{([
    ['timer', 'Timer', Timer], ['algorithms', 'Algorithms', BookOpen], ['practice', 'Practice', ScanLine],
  ] as const).map(([id, label, Icon]) => <button key={id} className="nav-item" aria-label={label}
    aria-current={destination === id ? 'page' : undefined} disabled={locked && destination !== id}
    title={locked ? 'Finish or cancel the attempt to navigate.' : label} onClick={() => navigate(id)}>
    <Icon size={18}/><span className="nav-label">{label}</span>
  </button>)}</>;
  return <div className={`app-shell ${collapsed ? 'sidebar-collapsed' : ''}`} data-sidebar-motion={motion}>
    <aside className="sidebar">
      <div className="sidebar-header">
      <button className="brand" onClick={() => navigate('timer')} aria-label="CubeLab home" title="CubeLab home"><Box size={26}/><span className="nav-label">CubeLab<span className="brand-dot">.</span></span></button>
        <button className="icon-button sidebar-toggle" aria-label={collapsed ? 'Expand sidebar' : 'Collapse sidebar'} aria-expanded={!collapsed}
          onClick={e => {setMotion(e.detail > 0);setCollapsed(!collapsed);}} title={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}>
          {collapsed ? <PanelLeftOpen size={19}/> : <PanelLeftClose size={19}/>}
        </button>
      </div>
      <nav aria-label="Main navigation">{navigation}<button className="nav-secondary" aria-label="Settings" title="Settings" disabled={locked} onClick={openSettings}><Settings2 size={18}/><span className="nav-label">Settings</span></button></nav>
      <div className="sidebar-history" ref={setDesktopHost} hidden={collapsed}/>
    </aside>
    <div className="workspace">
      <header className="topbar">
        <span className="mobile-brand"><Box size={23}/>CubeLab.</span>
        <button className="icon-button theme-toggle" onClick={toggle} disabled={locked} aria-label={`Switch to ${theme === 'light' ? 'dark' : 'light'} theme`}>
          {theme === 'light' ? <Moon size={19}/> : <Sun size={19}/>}
        </button>
      </header>
      <nav className="mobile-navigation" aria-label="Mobile navigation">{navigation}<button className="icon-button" aria-label="Settings" disabled={locked} onClick={openSettings}><Settings2 size={18}/></button></nav>
      <div className="workspace-scramble" hidden={destination !== 'timer'}>{scramble}</div>
      <main>
        {locked && <p className="navigation-lock" role="status">Finish or cancel the attempt to switch sections.</p>}
        {children}
        <div className="mobile-history" ref={setMobileHost} hidden={destination !== 'timer'}/>
      </main>
    </div>
    {renderHistory(desktop ? desktopHost : mobileHost)}
  </div>;
}
