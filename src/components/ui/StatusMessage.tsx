import { AlertCircle, AlertTriangle, CheckCircle2, Info } from "lucide-react";
import type { ReactNode } from "react";

export type StatusTone = "info" | "success" | "warning" | "danger";

export interface StatusMessageProps {
  tone?: StatusTone;
  role?: "status" | "alert";
  actions?: ReactNode;
  className?: string;
  children: ReactNode;
}

const ICONS = {
  info: Info,
  success: CheckCircle2,
  warning: AlertTriangle,
  danger: AlertCircle,
} as const;

export function StatusMessage({
  tone = "info",
  role,
  actions,
  className = "",
  children,
}: StatusMessageProps) {
  const Icon = ICONS[tone];
  const resolvedRole = role ?? (tone === "danger" ? "alert" : "status");
  return (
    <div
      className={`ui-status-message ui-status-${tone} ${className}`.trim()}
      role={resolvedRole}
    >
      <div className="ui-status-main">
        <Icon size={17} className="ui-status-icon" aria-hidden="true" />
        <div>{children}</div>
      </div>
      {actions && <div className="ui-screen-actions">{actions}</div>}
    </div>
  );
}
