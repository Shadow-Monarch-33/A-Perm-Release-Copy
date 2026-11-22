import type { ReactNode } from "react";

export interface ScreenHeaderProps {
  title: string;
  subtitle?: string;
  actions?: ReactNode;
  headingLevel?: 1 | 2;
  headingId?: string;
  className?: string;
}

export function ScreenHeader({
  title,
  subtitle,
  actions,
  headingLevel = 1,
  headingId,
  className = "",
}: ScreenHeaderProps) {
  const Heading = headingLevel === 2 ? "h2" : "h1";
  return (
    <header className={`ui-screen-header ${className}`.trim()}>
      <div className="ui-screen-header-copy">
        <Heading id={headingId} className="ui-screen-title" data-route-heading>
          {title}
        </Heading>
        {subtitle && <p className="ui-screen-subtitle">{subtitle}</p>}
      </div>
      {actions && <div className="ui-screen-actions">{actions}</div>}
    </header>
  );
}
