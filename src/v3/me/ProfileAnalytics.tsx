import { lazy, Suspense, useEffect, useId, useMemo, useState } from "react";
import { ChevronDown, ChevronUp } from "lucide-react";
import type { ComponentProps } from "react";
import type { LegalSection, ProgressRouteSubview } from "../../app/routePaths";

import { getPuzzle } from "../../core/events";
import { effectiveResult } from "../../core/penalties";
import { formatStatistic } from "../../core/statistics";
import { computeMeInsights } from "./meInsights";

const Analytics = lazy(() =>
  import("../../analytics/Analytics").catch(() => ({
    default: () => <p role="alert">Analytics could not load. Reload to try again.</p>,
  })),
);

type Props = Omit<ComponentProps<typeof Analytics>, "onGoToTimer" | "onDialog" | "routeSubview" | "onRouteSubviewChange" | "profile"> & {
  onGoToSolve: () => void;
  onAnalyticsDialog: (open: boolean) => void;
  onOpenLegal: (section: LegalSection) => void;
  subview: ProgressRouteSubview;
  onSubviewChange: (subview: ProgressRouteSubview) => void;
};

export function ProfileAnalytics({ onGoToSolve, onAnalyticsDialog, onOpenLegal, subview, onSubviewChange, ...analytics }: Props) {
  const [open, setOpen] = useState(() => subview !== "summary");
  const expanded = open || subview !== "summary";
  const panelId = useId();
  useEffect(() => () => onAnalyticsDialog(false), [expanded, onAnalyticsDialog]);
  const { currentEvent, solves, sessions } = analytics;
  const recap = useMemo(() => {
    if (!expanded || subview !== "summary") return null;
    const recent = solves.filter((solve) => (solve.eventId ?? "333") === currentEvent)
      .sort((a, b) => b.completedAt - a.completedAt).slice(0, 5);
    const { bestSession } = computeMeInsights({
      eventId: currentEvent, solves, sessions, practiceSessions: [],
      executionAttempts: [], battles: [],
    });
    return { recent, bestSession };
  }, [currentEvent, expanded, sessions, solves, subview]);

  const recapContent = recap && (recap.bestSession || recap.recent.length > 0) ? (
    <section className="v3-analytics-recap" aria-label="Across puzzle sessions">
      <p className="profile-analytics-recap-label">Across {getPuzzle(currentEvent).name} sessions</p>
      {recap.bestSession && (
        <section aria-label="Best session">
          <h4>Best session</h4>
          <strong>{recap.bestSession.name}</strong>
          <p className="v3-mono">
            PB {formatStatistic(recap.bestSession.pb)} · Ao5{" "}
            {formatStatistic(recap.bestSession.ao5)} · {recap.bestSession.solveCount} solves
          </p>
        </section>
      )}
      {recap.recent.length > 0 && (
        <section aria-label="Recent solves">
          <h4>Recent solves</h4>
          <ul className="v3-me-recent-list">
            {recap.recent.map((solve) => (
              <li key={solve.id} className="v3-me-recent-item">
                <span className="v3-mono v3-me-recent-time">{effectiveResult(solve).label}</span>
                <span className="v3-me-recent-scramble">{solve.scramble}</span>
              </li>
            ))}
          </ul>
        </section>
      )}
    </section>
  ) : undefined;

  return (
    <>
      <section className="v3-surface-card v3-profile-card v3-profile-analytics" aria-label="Analytics">
        <div className="v3-profile-card-head">
          <h3>Analytics</h3>
          <button
            type="button"
            className="v3-disclosure-btn"
            aria-expanded={expanded}
            aria-controls={expanded ? panelId : undefined}
            data-testid="v3-profile-analytics-toggle"
            onClick={() => {
              setOpen(!expanded);
              if (expanded && subview !== "summary") onSubviewChange("summary");
            }}
          >
            <span>{expanded ? "Hide analytics" : "Show analytics"}</span>
            {expanded ? <ChevronUp size={15} aria-hidden="true" /> : <ChevronDown size={15} aria-hidden="true" />}
          </button>
        </div>
        {expanded && (
          <div id={panelId} className="v3-me-analytics-panel" data-testid="v3-profile-analytics-panel">
            <Suspense fallback={<p role="status">Loading analytics…</p>}>
              <Analytics
                {...analytics}
                profile={{ recap: recapContent }}
                onGoToTimer={onGoToSolve}
                onDialog={onAnalyticsDialog}
                routeSubview={subview}
                onRouteSubviewChange={(next) => {
                  setOpen(true);
                  onSubviewChange(next);
                }}
              />
            </Suspense>
          </div>
        )}
      </section>
      <footer className="v3-me-footer">
        <nav className="v3-me-legal-links" aria-label="Legal and support">
          <button type="button" className="v3-link-btn" onClick={() => onOpenLegal("privacy")}>Privacy &amp; Data</button>
          <button type="button" className="v3-link-btn" onClick={() => onOpenLegal("terms")}>Terms of use</button>
          <button type="button" className="v3-link-btn" onClick={() => onOpenLegal("community")}>Community rules</button>
          <button type="button" className="v3-link-btn" onClick={() => onOpenLegal("licenses")}>Licenses</button>
          <button type="button" className="v3-link-btn" onClick={() => onOpenLegal("contact")}>Contact</button>
        </nav>
      </footer>
    </>
  );
}
