import { createContext, type ReactNode } from "react";
import "./timerReadout.css";

// V2 keeps its existing fullscreen behavior; V3 mini timers stay in their workspaces.
export const V3TimerAppearance = createContext(false);

export function TimerDigits({ value, immersive, label, as = "div" }: {
  value: string;
  immersive?: boolean;
  label?: string;
  as?: "div" | "strong" | "span";
}) {
  const Element = as;
  return (
    <Element
      className={`timer-digits${immersive ? " immersive-digits" : ""}${value.includes(":") ? " minutes" : ""}${value === "Solving" ? " hidden-time" : ""}`}
      aria-label={label}
      data-testid={label ? undefined : "timer-digits"}
    >
      {value}
    </Element>
  );
}

export function TimerStatus({ children, live = false, hidden = false, as = 'span', announce = false }: {
  children: ReactNode; live?: boolean; hidden?: boolean; as?: 'span' | 'div'; announce?: boolean;
}) {
  const Element = as;
  return <Element role={announce ? 'status' : undefined} className={`timer-status${hidden ? " sr-only" : ""}`} aria-live={live ? "polite" : undefined}>
    <span className="status-dot" aria-hidden="true" />{children}
  </Element>;
}

export function PassiveMiniTimer({ value, label, phase = "running" }: {
  value: string; label: string; phase?: "running" | "stopped" | "late";
}) {
  return <div className="aperm-mini-timer aperm-passive-clock" data-mini-phase={phase}>
    <TimerStatus>{label}</TimerStatus>
    <div role="timer" aria-label={label}><TimerDigits value={value} label={label} /></div>
  </div>;
}
