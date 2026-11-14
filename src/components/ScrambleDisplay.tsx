import type { ReactNode } from "react";
import { getPuzzle, type EventId } from "../core/events";

export function ScrambleDisplay({
  value,
  eventId = "333",
  loading = false,
  error = false,
  variant = "solo",
  headerLeft,
  actions,
  footer,
  headingId,
  textTestId,
}: {
  value: string;
  eventId?: EventId;
  loading?: boolean;
  error?: boolean;
  variant?: "solo" | "battle";
  headerLeft?: ReactNode;
  actions?: ReactNode;
  footer?: ReactNode;
  headingId?: string;
  textTestId?: string;
}) {
  const puzzle = getPuzzle(eventId);
  const isLong = value.length > 90 || value.includes("\n");
  const isVeryLong = value.length > 180;

  return (
    <section
      className={`scramble-panel scramble-variant-${variant}`}
      aria-labelledby={headingId}
    >
      {(headerLeft || actions) && (
        <div className="section-line">
          <div className="scramble-title-area">{headerLeft}</div>
          {actions && <div className="actions">{actions}</div>}
        </div>
      )}
      <div className="scramble-surface">
        <p
          className={`scramble-text ${isLong ? "long-scramble" : ""} ${isVeryLong ? "very-long-scramble" : ""}`}
          aria-busy={loading}
          data-testid={textTestId}
        >
          {loading
            ? `Generating your next ${puzzle.name} scramble…`
            : error
              ? `Scramble unavailable. Retry to generate a valid ${puzzle.name} scramble.`
              : value}
        </p>
      </div>
      {footer}
    </section>
  );
}
