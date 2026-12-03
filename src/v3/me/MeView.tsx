import { lazy, Suspense, useEffect, useMemo, useRef, useState } from "react";
import {
  ArrowRight,
  BarChart3,
  ChevronDown,
  ChevronUp,
  Cloud,
  Settings as SettingsIcon,
} from "lucide-react";
import { useOptionalAccount } from "../../accounts/AccountProvider";
import {
  createScopedExecutionRepository,
  createScopedPracticeRepository,
} from "../../accounts/scopedRepositories";
import type { AccountScope } from "../../accounts/types";
import { maskEmail } from "../../accounts/syncEngine";
import type { EventId } from "../../core/events";
import { effectiveResult } from "../../core/penalties";
import { formatStatistic } from "../../core/statistics";
import { formatTime } from "../../core/timer";
import { AccountDialog, type AuthModalMode } from "./AccountDialog";
import type { SolvingSession } from "../../data/sessions";
import type { Solve } from "../../data/solves";
import { listCompletedBattles, type CompletedBattleRecord } from "../../data/battles";
import type { Session as PracticeSession } from "../../practice/session";
import type { ExecutionAttempt } from "../../execution/records";
import {
  progressSubviewFromPathname,
  type LegalSection,
  type ProgressRouteSubview,
} from "../../app/routePaths";
import { PuzzleSelector } from "../../components/PuzzleSelector";
import {
  computeMeInsights,
  formatSignedDelta,
  type MeSparklinePoint,
} from "./meInsights";

const Analytics = lazy(() =>
  import("../../analytics/Analytics").catch(() => ({
    default: () => (
      <p role="alert">Analytics could not load. Reload to try again.</p>
    ),
  })),
);

function SparklineSvg({ points }: { points: readonly MeSparklinePoint[] }) {
  if (points.length < 2) return null;
  const width = 360;
  const height = 74;
  const padX = 6;
  const padY = 8;
  const values = points.map((p) => p.ms);
  const min = Math.min(...values);
  const max = Math.max(...values);
  const span = Math.max(max - min, 1);

  const coords = points.map((p, idx) => {
    const x =
      padX + (idx / Math.max(points.length - 1, 1)) * (width - padX * 2);
    const y =
      padY + (1 - (p.ms - min) / span) * (height - padY * 2);
    return `${x.toFixed(1)},${y.toFixed(1)}`;
  });

  return (
    <div className="v3-me-sparkline-wrap">
      <svg
        className="v3-me-sparkline"
        viewBox={`0 0 ${width} ${height}`}
        role="img"
        aria-label={`Recent ${points.length} solves trend from ${formatTime(min)} to ${formatTime(max)}`}
      >
        <polyline
          fill="none"
          stroke="var(--v3-green)"
          strokeWidth="2.2"
          strokeLinecap="round"
          strokeLinejoin="round"
          points={coords.join(" ")}
        />
      </svg>
      <div className="v3-me-sparkline-bounds v3-mono">
        <span>Last {points.length} solves</span>
        <span>
          Best {formatTime(min)} · High {formatTime(max)}
        </span>
      </div>
    </div>
  );
}

export function MeView({
  visible,
  currentEvent,
  onEventChange,
  solves,
  sessions,
  activeSessionId,
  onSelectSession,
  onCreateSession,
  onRenameSession,
  onArchiveSession,
  onRestoreSession,
  onDeleteSession,
  onGoToSolve,
  onOpenSettings,
  onOpenLegal,
  onAnalyticsDialog,
}: {
  visible: boolean;
  currentEvent: EventId;
  onEventChange: (eventId: EventId) => void;
  solves: Solve[];
  sessions: SolvingSession[];
  activeSessionId: string;
  onSelectSession: (eventId: EventId, id: string) => void;
  onCreateSession: (eventId: EventId, name: string) => void;
  onRenameSession: (id: string, name: string) => void;
  onArchiveSession: (id: string) => void;
  onRestoreSession: (id: string) => void;
  onDeleteSession: (eventId: EventId, id: string) => Promise<void>;
  onGoToSolve: () => void;
  onOpenSettings: () => void;
  onOpenLegal: (section: LegalSection) => void;
  onAnalyticsDialog: (open: boolean) => void;
}) {
  const account = useOptionalAccount();
  const scope: AccountScope = account?.scope ?? { kind: "guest" };
  const scopeKey =
    scope.kind === "account"
      ? `account:${scope.accountId}:${scope.generation}`
      : "guest";
  const scopeRef = useRef(scope);
  scopeRef.current = scope;
  const dataVersion = account?.dataVersion ?? 0;

  const scopedPracticeRepo = useMemo(
    () => createScopedPracticeRepository(() => scopeRef.current),
    [],
  );
  const scopedExecutionRepo = useMemo(
    () => createScopedExecutionRepository(() => scopeRef.current),
    [],
  );

  const [accountOpen, setAccountOpen] = useState(false);
  const [accountModalMode, setAccountModalMode] = useState<AuthModalMode>("login");

  useEffect(() => {
    if (account?.oauthError) {
      setAccountModalMode("login");
      setAccountOpen(true);
    }
  }, [account?.oauthError]);
  const [analyticsOpen, setAnalyticsOpen] = useState(false);
  const [subview, setSubview] = useState<ProgressRouteSubview>(() =>
    progressSubviewFromPathname(window.location.hash.replace(/^#/, "")),
  );
  const [practiceSessions, setPracticeSessions] = useState<PracticeSession[]>([]);
  const [executionAttempts, setExecutionAttempts] = useState<ExecutionAttempt[]>([]);
  const [battles, setBattles] = useState<CompletedBattleRecord[]>([]);
  const [extrasLoading, setExtrasLoading] = useState(true);

  useEffect(() => {
    if (!visible) return;
    let stale = false;

    const loadExtras = async () => {
      setExtrasLoading(true);
      const isAccountScope = scopeRef.current.kind === "account";
      const [practiceRes, execRes, battlesRes] = await Promise.allSettled([
        scopedPracticeRepo.listAll(),
        scopedExecutionRepo.list(),
        isAccountScope ? Promise.resolve([] as CompletedBattleRecord[]) : listCompletedBattles(),
      ]);
      if (stale) return;
      setPracticeSessions(
        practiceRes.status === "fulfilled" ? practiceRes.value.sessions : [],
      );
      setExecutionAttempts(
        execRes.status === "fulfilled" ? execRes.value : [],
      );
      setBattles(battlesRes.status === "fulfilled" ? battlesRes.value : []);
      setExtrasLoading(false);
    };

    void loadExtras();
    const onImported = () => void loadExtras();
    window.addEventListener("aperm:data-imported", onImported);
    return () => {
      stale = true;
      window.removeEventListener("aperm:data-imported", onImported);
    };
  }, [visible, scopeKey, dataVersion, scopedPracticeRepo, scopedExecutionRepo]);

  const insights = useMemo(
    () =>
      computeMeInsights({
        eventId: currentEvent,
        solves,
        sessions,
        practiceSessions,
        executionAttempts,
        battles,
      }),
    [currentEvent, solves, sessions, practiceSessions, executionAttempts, battles],
  );

  const deltaBadge =
    insights.trendDeltaMs !== null
      ? formatSignedDelta(insights.trendDeltaMs)
      : null;

  const recentSolves = useMemo(
    () =>
      solves
        .filter((s) => (s.eventId ?? "333") === currentEvent)
        .slice(0, 5),
    [solves, currentEvent],
  );

  if (account && !account.bootReady) {
    return (
      <section
        className="v3-stage-container v3-me-page"
        hidden={!visible}
        data-testid="v3-screen-me"
      >
        <p role="status">Completing account transition…</p>
      </section>
    );
  }

  return (
    <section
      className="v3-stage-container v3-me-page"
      hidden={!visible}
      data-testid="v3-screen-me"
    >
      <header className="v3-me-head">
        <div>
          <h1 data-v3-screen-heading>Me</h1>
          <p className="v3-section-sub">
            Your local-first solve records, training consistency, and competitive history.
          </p>
          {account && (
            <div className="v3-me-identity" data-testid="v3-me-identity">
              <span className="v3-me-identity-label">
                {account.scope.kind === "account"
                  ? `${maskEmail(account.scope.email)} · ${account.syncStatus.label}`
                  : "On this device"}
              </span>
              {account.scope.kind === "account" ? (
                <button
                  type="button"
                  className="v3-link-btn"
                  data-testid="v3-me-account-btn"
                  onClick={() => setAccountOpen(true)}
                >
                  <Cloud size={13} />
                  <span>Manage account</span>
                </button>
              ) : (
                account.configured && (
                  <span className="v3-me-auth-actions">
                    <button
                      type="button"
                      className="v3-pill-btn v3-me-auth-signup"
                      data-testid="v3-me-signup-btn"
                      onClick={() => {
                        setAccountModalMode("signup");
                        setAccountOpen(true);
                      }}
                    >
                      Sign up
                    </button>
                    <button
                      type="button"
                      className="v3-link-btn"
                      data-testid="v3-me-login-btn"
                      onClick={() => {
                        setAccountModalMode("login");
                        setAccountOpen(true);
                      }}
                    >
                      Log in
                    </button>
                  </span>
                )
              )}
            </div>
          )}
        </div>

        <div className="v3-me-head-controls">
          <PuzzleSelector
            currentEvent={currentEvent}
            onSelect={onEventChange}
          />
          <button
            type="button"
            className="v3-pill-btn"
            onClick={onOpenSettings}
            data-testid="v3-me-settings-btn"
          >
            <SettingsIcon size={14} />
            <span>Preferences & Backup</span>
          </button>
        </div>
      </header>

      {/* Hero Personal Overview */}
      <div className="v3-me-hero">
        <div className="v3-me-hero-top">
          <dl className="v3-me-hero-metrics" aria-label="Personal event records">
            <div>
              <dt>PB Single</dt>
              <dd className="v3-mono" data-testid="v3-me-pb">
                {formatStatistic(insights.pb)}
              </dd>
            </div>
            <div>
              <dt>Ao5</dt>
              <dd className="v3-mono">{formatStatistic(insights.ao5)}</dd>
            </div>
            <div>
              <dt>Ao12</dt>
              <dd className="v3-mono">{formatStatistic(insights.ao12)}</dd>
            </div>
            <div>
              <dt>Valid Solves</dt>
              <dd className="v3-mono" data-testid="v3-me-count">
                {insights.validSolves}
              </dd>
            </div>
          </dl>

          {deltaBadge ? (
            <span
              className={`v3-trend-badge v3-mono ${deltaBadge.improved ? "is-up" : "is-down"}`}
              data-testid="v3-me-trend-badge"
            >
              Last 10 vs prior 10 · {deltaBadge.label}
            </span>
          ) : (
            <p className="v3-me-trend-note">
              {insights.validSolves === 0
                ? "No solves logged in this event yet."
                : `${insights.validSolves}/20 valid solves logged for a 10-solve comparison trend.`}
            </p>
          )}
        </div>

        {insights.sparkline.length >= 2 ? (
          <SparklineSvg points={insights.sparkline} />
        ) : (
          insights.validSolves === 0 && (
            <div className="v3-me-empty-cta">
              <button
                type="button"
                className="v3-btn-primary"
                onClick={onGoToSolve}
              >
                <span>Record your first solve</span>
                <ArrowRight size={15} />
              </button>
            </div>
          )
        )}
      </div>

      {/* Three hairline-separated domain pillars */}
      <div className="v3-me-pillars">
        <section className="v3-me-pillar" aria-label="Best session">
          <h2>Best Session</h2>
          {insights.bestSession ? (
            <>
              <strong className="v3-me-pillar-lead">
                {insights.bestSession.name}
              </strong>
              <p className="v3-mono">
                PB {formatStatistic(insights.bestSession.pb)} · Ao5{" "}
                {formatStatistic(insights.bestSession.ao5)} ·{" "}
                {insights.bestSession.solveCount} solves
              </p>
            </>
          ) : (
            <p className="v3-muted-note">No session solves yet for this event.</p>
          )}
        </section>

        <section className="v3-me-pillar" aria-label="Training summary">
          <h2>Training</h2>
          {extrasLoading ? (
            <p className="v3-muted-note">Reading local training records…</p>
          ) : insights.training.practiceAttempts === 0 &&
            insights.training.executionAttempts === 0 ? (
            <p className="v3-muted-note">
              No recognition drills or execution attempts yet.
            </p>
          ) : (
            <>
              <strong className="v3-me-pillar-lead v3-mono">
                {insights.training.practiceAttempts} drills ·{" "}
                {insights.training.executionAttempts} executions
              </strong>
              <p>
                {insights.training.practiceAccuracyPercent !== null
                  ? `${insights.training.practiceAccuracyPercent}% recall/recognition accuracy`
                  : "Execution timing recorded"}{" "}
                · {insights.training.executionCasesCount} distinct cases
              </p>
            </>
          )}
        </section>

        <section className="v3-me-pillar" aria-label="Battle summary">
          <h2>Battles</h2>
          {extrasLoading ? (
            <p className="v3-muted-note">Reading battle history…</p>
          ) : insights.battles.total === 0 ? (
            <p className="v3-muted-note">No completed 1v1 rooms recorded yet.</p>
          ) : (
            <>
              <strong className="v3-me-pillar-lead v3-mono">
                {insights.battles.wins}W – {insights.battles.losses}L
                {insights.battles.ties > 0 ? ` – ${insights.battles.ties}T` : ""}
              </strong>
              <p>
                {insights.battles.winRate}% win rate · Best streak{" "}
                {insights.battles.bestWinStreak}
              </p>
            </>
          )}
        </section>
      </div>

      {/* Recent solves */}
      {recentSolves.length > 0 && (
        <section className="v3-me-recent" aria-label="Recent solves" data-testid="v3-me-recent">
          <h2>Recent solves</h2>
          <ul className="v3-me-recent-list">
            {recentSolves.map((s) => {
              const eff = effectiveResult(s);
              const label =
                eff.duration === null
                  ? "DNF"
                  : `${formatTime(eff.duration)}${eff.label ? ` ${eff.label}` : ""}`;
              return (
                <li key={s.id} className="v3-me-recent-item">
                  <span className="v3-mono v3-me-recent-time">{label}</span>
                  <span className="v3-me-recent-scramble">{s.scramble}</span>
                </li>
              );
            })}
          </ul>
        </section>
      )}

      {/* Progressive disclosure into deep Analytics */}
      <div className="v3-me-analytics-disclosure">
        <button
          type="button"
          className="v3-disclosure-btn"
          aria-expanded={analyticsOpen}
          onClick={() => setAnalyticsOpen((v) => !v)}
          data-testid="v3-me-analytics-toggle"
        >
          <BarChart3 size={15} />
          <span>{analyticsOpen ? "Hide Full Analytics" : "Open Full Analytics"}</span>
          {analyticsOpen ? <ChevronUp size={15} /> : <ChevronDown size={15} />}
        </button>

        {analyticsOpen && (
          <div className="v3-me-analytics-panel" data-testid="v3-me-analytics-panel">
            <Suspense fallback={<p role="status">Loading full analytics…</p>}>
              <Analytics
                currentEvent={currentEvent}
                onEventChange={onEventChange}
                solves={solves}
                sessions={sessions}
                activeSessionId={activeSessionId}
                onSelectSession={onSelectSession}
                onCreateSession={onCreateSession}
                onRenameSession={onRenameSession}
                onArchiveSession={onArchiveSession}
                onRestoreSession={onRestoreSession}
                onDeleteSession={onDeleteSession}
                onGoToTimer={onGoToSolve}
                onDialog={onAnalyticsDialog}
                routeSubview={subview}
                onRouteSubviewChange={setSubview}
              />
            </Suspense>
          </div>
        )}
      </div>

      {/* Footer utility */}
      <footer className="v3-me-footer">
        <div className="v3-me-legal-links">
          <button
            type="button"
            className="v3-link-btn"
            onClick={() => onOpenLegal("privacy")}
          >
            Privacy &amp; Data
          </button>
          <button
            type="button"
            className="v3-link-btn"
            onClick={() => onOpenLegal("terms")}
          >
            Terms &amp; Beta Notice
          </button>
          <button
            type="button"
            className="v3-link-btn"
            onClick={() => onOpenLegal("contact")}
          >
            Contact
          </button>
        </div>
      </footer>
      <AccountDialog
        open={accountOpen}
        initialMode={accountModalMode}
        onClose={() => setAccountOpen(false)}
      />
    </section>
  );
}
