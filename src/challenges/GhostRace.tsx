import { ChoiceOption, ChoiceSelect } from "../components/ui/ChoiceSelect";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  Globe,
  History,
  Link2,
  Settings2,
  Trophy,
} from "lucide-react";
import { getPuzzle, PUZZLES, type EventId } from "../core/events";
import { isValidCubingHandle } from "../core/pseudonym";
import { effectiveResult } from "../core/penalties";
import { formatStatistic } from "../core/statistics";
import type { Preferences } from "../data/preferences";
import type { SolvingSession } from "../data/sessions";
import type { Solve } from "../data/solves";
import { Arena } from "./Arena";
import { CommunityFeed } from "./CommunityFeed";
import type { PublicSolve } from "./communityApi";
import {
  compare,
  eligible,
  fresh,
  ghostFromSolve,
  personalBest,
  reserve,
  score,
  type Ghost,
} from "./engine";
import { createDefinition } from "./generation";
import { parseShare } from "./sharing";
import { useChallenges } from "./useChallenges";
import "./challenges.css";

type GhostSourceTab = "community" | "pb" | "history" | "shared";

export default function GhostRace({
  preferences,
  solves,
  sessions = [],
  visible,
  onActive,
  onOpenSettings,
  incomingShareHash,
  onConsumeShareHash,
  routeSection,
  externalGhostRequest,
}: {
  preferences: Preferences;
  solves: Solve[];
  sessions?: SolvingSession[];
  visible: boolean;
  onActive: (active: boolean) => void;
  onOpenSettings?: () => void;
  incomingShareHash?: string | null;
  onConsumeShareHash?: () => void;
  routeSection?: "ghost" | "community" | null;
  externalGhostRequest?: { solve: PublicSolve; serial: number } | null;
}) {
  const store = useChallenges();
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [tab, setTab] = useState<GhostSourceTab>("community");
  const [trackedRouteSection, setTrackedRouteSection] = useState(routeSection);
  if (routeSection !== trackedRouteSection) {
    setTrackedRouteSection(routeSection);
    if (routeSection === "community") {
      setTab("community");
    }
  }
  const [eventId, setEventId] = useState<EventId>(preferences.currentEvent ?? "333");
  const [sessionId, setSessionId] = useState<string>("all");
  const [sharedLinkInput, setSharedLinkInput] = useState("");
  const [deepLinkGhost, setDeepLinkGhost] = useState<Ghost | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const handledExternalSerialRef = useRef<number | null>(null);

  const selectedEntry =
    store.rows.find((e) => e.definition.id === selectedId) ?? null;

  const ghostHistory = useMemo(
    () => store.rows.filter((e) => e.definition.kind === "ghost"),
    [store.rows],
  );

  const pbSolve = useMemo(() => personalBest(solves, eventId), [solves, eventId]);
  const eligibleSolves = useMemo(
    () =>
      solves
        .filter((s) => eligible(s, eventId, sessionId))
        .slice()
        .sort((a, b) => b.completedAt - a.completedAt),
    [solves, eventId, sessionId],
  );
  const eventSessionIds = useMemo(
    () => [
      ...new Set(
        solves
          .filter((s) => (s.eventId ?? "333") === eventId)
          .map((s) => s.sessionId ?? `default-${eventId}`),
      ),
    ],
    [solves, eventId],
  );

  // Support opening a shared ghost URL or routed share token automatically
  useEffect(() => {
    const raw =
      incomingShareHash ??
      (typeof location !== "undefined" && location.hash.startsWith("#aperm-share=")
        ? location.href
        : null);
    if (!raw) return;
    let cancelled = false;
    void parseShare(raw)
      .then((parsed) => {
        if (!cancelled && parsed.type === "ghost") {
          setDeepLinkGhost(parsed.ghost);
          setTab("shared");
          onConsumeShareHash?.();
        }
      })
      .catch(() => {
        // Ignore malformed or non-ghost hashes
      });
    return () => {
      cancelled = true;
    };
  }, [incomingShareHash, onConsumeShareHash]);

  const launchGhostRace = useCallback(async (ghost: Ghost) => {
    setBusy(true);
    setError("");
    try {
      const def = await createDefinition("ghost", ghost.eventId, ghost);
      const displayName = isValidCubingHandle(preferences.publicDisplayName)
        ? preferences.publicDisplayName
        : "Guest";
      const entry = reserve(fresh(def, displayName));
      const saved = await store.save(entry);
      if (saved) {
        setSelectedId(saved.definition.id);
        setDeepLinkGhost(null);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err));
    } finally {
      setBusy(false);
    }
  }, [preferences.publicDisplayName, store]);

  const launchFromPublicSolve = useCallback(async (solve: PublicSolve) => {
    const ghost: Ghost = {
      version: 1,
      eventId: solve.eventId,
      scramble: solve.scramble,
      duration: solve.durationMs,
      manualPenalty: solve.manualPenalty,
      inspectionPenalty: solve.inspectionPenalty,
      effective: solve.effectiveMs,
      nickname: solve.displayName,
      date: solve.publishedAt,
    };
    await launchGhostRace(ghost);
  }, [launchGhostRace]);

  useEffect(() => {
    if (
      externalGhostRequest &&
      externalGhostRequest.serial !== handledExternalSerialRef.current
    ) {
      handledExternalSerialRef.current = externalGhostRequest.serial;
      void launchFromPublicSolve(externalGhostRequest.solve);
    }
  }, [externalGhostRequest, launchFromPublicSolve]);

  async function handleOpenSharedGhostLink() {
    if (!sharedLinkInput.trim()) return;
    setBusy(true);
    setError("");
    try {
      const parsed = await parseShare(sharedLinkInput);
      if (parsed.type !== "ghost") {
        throw new Error("That link is for Challenges. Open Compete -> Challenges to open it.");
      }
      setDeepLinkGhost(parsed.ghost);
      setSharedLinkInput("");
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err));
    } finally {
      setBusy(false);
    }
  }

  if (store.loading) {
    return (
      <section className="challenges-page">
        <p role="status" className="challenges-status-msg">
          Loading Ghost Race…
        </p>
      </section>
    );
  }

  if (selectedEntry) {
    return (
      <section className="challenges-page">
        {(error || store.error) && (
          <p role="alert" className="challenges-alert">
            {error || store.error}
          </p>
        )}
        <Arena
          entry={selectedEntry}
          save={store.save}
          busy={store.pending || !!store.draft}
          visible={visible}
          preferences={preferences}
          onActive={onActive}
          back={() => setSelectedId(null)}
          backLabel="All ghosts"
          rematch={
            selectedEntry.definition.ghost
              ? () => void launchGhostRace(selectedEntry.definition.ghost!)
              : undefined
          }
        />
      </section>
    );
  }

  return (
    <section className="challenges-page ghost-page" data-timer-shortcuts="off">
      <header className="challenges-header">
        <div>
          <h1>Ghost Race</h1>
          <p className="challenges-subtitle">
            Pick a target solve, get its exact scramble, and race the clock.
          </p>
        </div>

        {onOpenSettings && (
          <button
            type="button"
            className="challenges-link-toggle"
            onClick={onOpenSettings}
          >
            <Settings2 size={15} />
            <span>
              {preferences.sharePublicSolves
                ? `Sharing as ${isValidCubingHandle(preferences.publicDisplayName) ? preferences.publicDisplayName : "Generated handle"}`
                : "Public sharing: Off"}
            </span>
          </button>
        )}
      </header>

      {(error || store.error) && (
        <p role="alert" className="challenges-alert">
          {error || store.error}
        </p>
      )}

      {deepLinkGhost && (
        <div className="incoming-share-banner" data-testid="incoming-ghost-banner">
          <div>
            <strong>Shared ghost from {deepLinkGhost.nickname}</strong>
            <p>
              {getPuzzle(deepLinkGhost.eventId).name} ·{" "}
              {effectiveResult(deepLinkGhost).label}
            </p>
          </div>
          <div className="incoming-share-actions">
            <button
              type="button"
              className="arena-primary-btn"
              disabled={busy}
              onClick={() => void launchGhostRace(deepLinkGhost)}
            >
              Race Ghost
            </button>
            <button
              type="button"
              className="arena-secondary-btn"
              onClick={() => setDeepLinkGhost(null)}
            >
              Dismiss
            </button>
          </div>
        </div>
      )}

      <div className="ghost-tabs" role="tablist" aria-label="Ghost source">
        <button
          type="button"
          role="tab"
          aria-selected={tab === "community"}
          className={`ghost-tab ${tab === "community" ? "is-active" : ""}`}
          onClick={() => setTab("community")}
        >
          <Globe size={16} />
          <span>Community</span>
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={tab === "pb"}
          className={`ghost-tab ${tab === "pb" ? "is-active" : ""}`}
          onClick={() => setTab("pb")}
        >
          <Trophy size={16} />
          <span>My PB</span>
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={tab === "history"}
          className={`ghost-tab ${tab === "history" ? "is-active" : ""}`}
          onClick={() => setTab("history")}
        >
          <History size={16} />
          <span>History</span>
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={tab === "shared"}
          className={`ghost-tab ${tab === "shared" ? "is-active" : ""}`}
          onClick={() => setTab("shared")}
        >
          <Link2 size={16} />
          <span>Shared Record</span>
        </button>
      </div>

      {tab === "community" && (
        <CommunityFeed
          visible={visible && tab === "community"}
          busy={busy}
          onRaceSolve={(s) => void launchFromPublicSolve(s)}
          onError={setError}
          ariaLabel="Community"
        />
      )}

      {tab === "shared" && (
        <div className="ghost-panel ghost-shared-panel" role="tabpanel" aria-label="Shared Record">
          <p className="challenges-subtitle">
            Open a friend’s shared ghost link (`#aperm-share=`) to race their exact scramble and target time.
          </p>
          <div className="ghost-shared-form">
            <label htmlFor="ghost-shared-link-input">
              <span>Paste shared ghost link</span>
              <input
                id="ghost-shared-link-input"
                type="url"
                placeholder="https://…/#aperm-share=…"
                value={sharedLinkInput}
                onChange={(e) => setSharedLinkInput(e.target.value)}
              />
            </label>
            <button
              type="button"
              className="arena-primary-btn"
              disabled={busy || !sharedLinkInput.trim()}
              onClick={() => void handleOpenSharedGhostLink()}
            >
              Load Ghost Link
            </button>
          </div>
        </div>
      )}

      {tab === "pb" && (
        <div className="ghost-panel" role="tabpanel" aria-label="My Personal Best">
          <div className="ghost-toolbar">
            <label className="ghost-filter-label">
              <span>Puzzle</span>
              <ChoiceSelect
                aria-label="PB puzzle"
                value={eventId}
                onValueChange={(value) => {
                  setEventId(value as EventId);
                  setSessionId("all");
                }}
              >
                {PUZZLES.map((p) => (
                  <ChoiceOption key={p.id} value={p.id}>
                    {p.name}
                  </ChoiceOption>
                ))}
              </ChoiceSelect>
            </label>
          </div>

          {pbSolve ? (
            <div className="pb-ghost-card" data-testid="pb-ghost-card">
              <div className="pb-ghost-info">
                <span className="arena-pill">{getPuzzle(eventId).name} PB</span>
                <strong className="pb-ghost-time">
                  {effectiveResult(pbSolve).label}
                </strong>
                <span className="pb-ghost-date">
                  Recorded {new Date(pbSolve.completedAt).toLocaleDateString()}
                </span>
                <code className="detail-scramble">{pbSolve.scramble}</code>
              </div>
              <button
                type="button"
                className="arena-primary-btn"
                disabled={busy}
                onClick={() =>
                  void launchGhostRace(ghostFromSolve(pbSolve, "My PB"))
                }
              >
                Race My PB
              </button>
            </div>
          ) : (
            <div className="ghost-empty-state">
              <p>No eligible {getPuzzle(eventId).name} PB with a scramble yet.</p>
              <span>Complete a valid solo solve on the Timer to race your PB.</span>
            </div>
          )}
        </div>
      )}

      {tab === "history" && (
        <div className="ghost-panel" role="tabpanel" aria-label="My Previous Solves">
          <div className="ghost-toolbar">
            <label className="ghost-filter-label">
              <span>Puzzle</span>
              <ChoiceSelect
                aria-label="Previous solves puzzle"
                value={eventId}
                onValueChange={(value) => {
                  setEventId(value as EventId);
                  setSessionId("all");
                }}
              >
                {PUZZLES.map((p) => (
                  <ChoiceOption key={p.id} value={p.id}>
                    {p.name}
                  </ChoiceOption>
                ))}
              </ChoiceSelect>
            </label>

            <label className="ghost-filter-label">
              <span>Session</span>
              <ChoiceSelect
                aria-label="Previous solves session"
                value={sessionId}
                onValueChange={(value) => setSessionId(value)}
              >
                <ChoiceOption value="all">All sessions</ChoiceOption>
                {eventSessionIds.map((id) => (
                  <ChoiceOption key={id} value={id}>
                    {sessions.find((s) => s.id === id)?.name ?? id}
                  </ChoiceOption>
                ))}
              </ChoiceSelect>
            </label>
          </div>

          {eligibleSolves.length === 0 ? (
            <div className="ghost-empty-state">
              <p>No recorded solves match this filter.</p>
              <span>Complete a solo solve on the Timer first.</span>
            </div>
          ) : (
            <ul className="previous-solves-list" data-testid="previous-solves-list">
              {eligibleSolves.slice(0, 40).map((s) => (
                <li key={s.id} className="previous-solve-row">
                  <div className="previous-solve-main">
                    <strong>{effectiveResult(s).label}</strong>
                    <span className="previous-solve-date">
                      {new Date(s.completedAt).toLocaleString()}
                    </span>
                    <code className="previous-solve-scramble">{s.scramble}</code>
                  </div>
                  <button
                    type="button"
                    className="arena-primary-btn"
                    disabled={busy}
                    onClick={() =>
                      void launchGhostRace(ghostFromSolve(s, "Previous solve"))
                    }
                  >
                    Race Ghost
                  </button>
                </li>
              ))}
            </ul>
          )}
        </div>
      )}

      {/* Ghost Race History */}
      <section className="ghost-history-section" aria-label="Ghost race history">
        <div className="panel-head">
          <h2>Ghost History</h2>
          <span className="panel-count">{ghostHistory.length}</span>
        </div>

        {ghostHistory.length === 0 ? (
          <div className="challenges-empty">
            <p>No ghost races completed yet.</p>
          </div>
        ) : (
          <ol className="challenge-history-list">
            {ghostHistory.map((entry) => {
              const ghost = entry.definition.ghost;
              const yourStat = entry.completedAt
                ? formatStatistic(
                    score(
                      "ghost",
                      entry.attempts.map((a) => a.result!),
                    ),
                  )
                : "In progress";
              const outcome =
                entry.completedAt && ghost
                  ? compare(
                      score(
                        "ghost",
                        entry.attempts.map((a) => a.result!),
                      ),
                      ghost.effective ?? "DNF",
                    )
                  : null;
              return (
                <li key={entry.definition.id} className="history-row">
                  <button
                    type="button"
                    className="history-row-main"
                    onClick={() => setSelectedId(entry.definition.id)}
                  >
                    <div className="history-row-top">
                      <span className="history-kind">
                        vs {ghost?.nickname ?? "Ghost"}
                      </span>
                      <span className="history-event">
                        {getPuzzle(entry.definition.eventId).name}
                      </span>
                      <span className="history-date">
                        {new Date(entry.definition.createdAt).toLocaleDateString()}
                      </span>
                    </div>
                    <div className="history-row-bottom">
                      <strong className="history-score">{yourStat}</strong>
                      {outcome && <span className="history-peer">{outcome}</span>}
                    </div>
                  </button>
                </li>
              );
            })}
          </ol>
        )}
      </section>
    </section>
  );
}
