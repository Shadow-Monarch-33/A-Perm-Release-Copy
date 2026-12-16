import { ChoiceOption, ChoiceSelect } from "../components/ui/ChoiceSelect";
import { useEffect, useMemo, useState } from "react";
import {
  Calendar,
  Check,
  Copy,
  TrendingDown,
  Link2,
  Play,
  Target,
} from "lucide-react";
import { getPuzzle, PUZZLES, type EventId } from "../core/events";
import { formatStatistic } from "../core/statistics";
import type { Preferences } from "../data/preferences";
import type { Solve } from "../data/solves";
import { Arena } from "./Arena";
import {
  fresh,
  challengeTitle,
  isChallengeTarget,
  reserve,
  score,
  type Definition,
  type Entry,
  type Kind,
  type Result,
} from "./engine";
import { createDefinition, dailyDefinition, dailyEvents } from "./generation";
import { exportEntry, parseShare, shareLink } from "./sharing";
import { useChallenges } from "./useChallenges";
import "./challenges.css";

type NewChallengeKind = "negative-split" | "time-call";

const CHALLENGE_MODES: {
  id: NewChallengeKind;
  label: string;
  summary: string;
  icon: typeof Target;
}[] = [
  {
    id: "negative-split",
    label: challengeTitle["negative-split"],
    summary: "Three solves. Each must be faster than the last.",
    icon: TrendingDown,
  },
  {
    id: "time-call",
    label: challengeTitle["time-call"],
    summary: "Set a target and get as close as you can without a live clock.",
    icon: Target,
  },
];

function todayUtc(): string {
  return new Date().toISOString().slice(0, 10);
}

export default function Challenges({
  preferences,
  visible,
  onActive,
  embeddedInRace = false,
  onOpenWorkspace,
  incomingShareHash,
  onConsumeShareHash,
}: {
  preferences: Preferences;
  solves: Solve[];
  visible: boolean;
  onActive: (active: boolean) => void;
  onOpenSettings?: () => void;
  embeddedInRace?: boolean;
  onOpenWorkspace?: () => void;
  incomingShareHash?: string | null;
  onConsumeShareHash?: () => void;
}) {
  const store = useChallenges(embeddedInRace);
  const { activate } = store;
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [mode, setMode] = useState<NewChallengeKind>("negative-split");
  const [targetSeconds, setTargetSeconds] = useState("20");
  const targetMs = Math.round(Number(targetSeconds) * 1000);
  const [eventId, setEventId] = useState<EventId>(preferences.currentEvent ?? "333");
  const [dailyEvent, setDailyEvent] = useState<EventId>(
    dailyEvents.includes(preferences.currentEvent)
      ? preferences.currentEvent
      : "333",
  );
  const [nickname, setNickname] = useState(
    () => (preferences.publicDisplayName ?? "").trim().replace(/[^a-zA-Z0-9_-]/g, "") || "Guest",
  );
  const [linkInput, setLinkInput] = useState("");
  const [showLinkBox, setShowLinkBox] = useState(false);
  const [incomingShare, setIncomingShare] = useState<{
    definition: Definition;
    peer?: { nickname: string; results: Result[] };
  } | null>(null);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [copiedId, setCopiedId] = useState<string | null>(null);

  const selectedEntry = store.rows.find((e) => e.definition.id === selectedId) ?? null;
  const challengeRows = useMemo(
    () => store.rows.filter((e) => e.definition.kind !== "ghost"),
    [store.rows],
  );

  const utcDate = todayUtc();
  const todayDailyId = dailyDefinition(dailyEvent, utcDate).id;
  const todayDailyEntry = challengeRows.find((e) => e.definition.id === todayDailyId);

  useEffect(() => {
    if (visible && !embeddedInRace) void activate().catch(() => { /* Shown inline. */ });
  }, [activate, embeddedInRace, visible]);

  // Parse incoming challenge link from URL hash or routed share token automatically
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
        if (cancelled || parsed.type !== "challenge") return;
        setIncomingShare({
          definition: parsed.definition,
          peer: parsed.peer,
        });
        onConsumeShareHash?.();
      })
      .catch(() => {
        // Ignore non-challenge or malformed URL hashes
      });
    return () => {
      cancelled = true;
    };
  }, [incomingShareHash, onConsumeShareHash]);

  function openEntry(id: string) {
    setSelectedId(id);
    if (embeddedInRace) onOpenWorkspace?.();
  }

  async function openOrCreateEntry(
    targetKind: NewChallengeKind | Extract<Kind, 'daily'>,
    targetEvent: EventId,
  ) {
    setBusy(true);
    setError("");
    try {
      const rows = embeddedInRace ? await activate() : store.rows;
      const def = await createDefinition(targetKind, targetEvent, undefined, targetMs);
      const existing = rows.find((r) => r.definition.id === def.id);
      if (existing) {
        const ready =
          !existing.completedAt && existing.attempts.length === 0
            ? await store.save(reserve(existing))
            : existing;
        if (ready) openEntry(ready.definition.id);
        return;
      }
      const initial = reserve(fresh(def, nickname));
      const saved = await store.save(initial);
      if (saved) openEntry(saved.definition.id);
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err));
    } finally {
      setBusy(false);
    }
  }

  async function acceptShare(payload: {
    definition: Definition;
    peer?: { nickname: string; results: Result[] };
  }) {
    setBusy(true);
    setError("");
    try {
      const existing = store.rows.find(
        (r) => r.definition.id === payload.definition.id,
      );
      if (existing) {
        if (
          JSON.stringify(existing.definition) !==
          JSON.stringify(payload.definition)
        ) {
          throw new Error("This challenge ID conflicts with a different saved challenge.");
        }
        const updated = payload.peer
          ? await store.save({ ...existing, peer: payload.peer })
          : existing;
        if (updated) setSelectedId(updated.definition.id);
      } else {
        const entry = reserve(
          fresh(payload.definition, nickname, payload.peer),
        );
        const saved = await store.save(entry);
        if (saved) setSelectedId(saved.definition.id);
      }
      setIncomingShare(null);
      setLinkInput("");
      setShowLinkBox(false);
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err));
    } finally {
      setBusy(false);
    }
  }

  async function openLinkFromInput() {
    if (!linkInput.trim()) return;
    setBusy(true);
    setError("");
    try {
      const parsed = await parseShare(linkInput);
      if (parsed.type !== "challenge") {
        throw new Error("That is a Ghost Race link. Open Race → Ghost Race to use it.");
      }
      await acceptShare({ definition: parsed.definition, peer: parsed.peer });
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err));
    } finally {
      setBusy(false);
    }
  }

  async function copyShareLink(entry: Entry) {
    setError("");
    try {
      const url = shareLink(exportEntry(entry));
      await navigator.clipboard.writeText(url);
      setCopiedId(entry.definition.id);
      setTimeout(() => {
        setCopiedId((cur) => (cur === entry.definition.id ? null : cur));
      }, 2400);
    } catch {
      setError("Clipboard access was blocked by the browser.");
    }
  }

  if (store.loading) {
    return (
      <section className="challenges-page">
        <p role="status" className="challenges-status-msg">
          Loading Challenges…
        </p>
      </section>
    );
  }

  if (selectedEntry && !embeddedInRace) {
    return (
      <section className="challenges-page">
        {(error || store.error) && (
          <p role="alert" className="challenges-alert">
            {error || store.error}
            {store.draft && (
              <button
                type="button"
                disabled={store.pending}
                onClick={() => void store.save(store.draft!)}
              >
                Retry saving
              </button>
            )}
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
          backLabel="All challenges"
          share={() => void copyShareLink(selectedEntry)}
          copied={copiedId === selectedEntry.definition.id}
        />
      </section>
    );
  }

  const dailyDone = Boolean(todayDailyEntry?.completedAt);
  const dailyCount =
    todayDailyEntry?.attempts.filter((a) => a.status === "confirmed").length ?? 0;
  const dailyScore =
    todayDailyEntry?.completedAt
      ? formatStatistic(
          score(
            "daily",
            todayDailyEntry.attempts.map((a) => a.result!),
          ),
        )
      : null;

  return (
    <section className="challenges-page" data-timer-shortcuts="off">
      {!embeddedInRace && <header className="challenges-header">
        <div>
          <h1>Challenges</h1>
          <p className="challenges-subtitle">
            Try a different kind of solve, or take on today’s shared scrambles.
          </p>
        </div>
        <button
          type="button"
          className="challenges-link-toggle"
          onClick={() => setShowLinkBox((v) => !v)}
        >
          <Link2 size={16} />
          <span>Open friend’s link</span>
        </button>
      </header>}

      {(error || store.error) && (
        <p role="alert" className="challenges-alert">
          {error || store.error}
          {store.draft && (
            <button
              type="button"
              disabled={store.pending}
              onClick={() => void store.save(store.draft!)}
            >
              Retry saving
            </button>
          )}
        </p>
      )}

      {!embeddedInRace && incomingShare && (
        <div className="incoming-share-banner" data-testid="incoming-challenge-banner">
          <div>
            <strong>
              {incomingShare.peer
                ? `${incomingShare.peer.nickname} challenged you`
                : "Shared challenge ready"}
            </strong>
            <p>
              {challengeTitle[incomingShare.definition.kind]}{" "}
              · {getPuzzle(incomingShare.definition.eventId).name}
              {incomingShare.peer
                ? ` · Score to beat ${formatStatistic(
                    score(
                      incomingShare.definition.kind,
                      incomingShare.peer.results,
                      incomingShare.definition.targetMs,
                    ),
                  )}`
                : ""}
            </p>
          </div>
          <div className="incoming-share-actions">
            <button
              type="button"
              className="arena-primary-btn"
              disabled={busy}
              onClick={() => void acceptShare(incomingShare)}
            >
              Accept & start
            </button>
            <button
              type="button"
              className="arena-secondary-btn"
              onClick={() => setIncomingShare(null)}
            >
              Dismiss
            </button>
          </div>
        </div>
      )}

      {!embeddedInRace && showLinkBox && (
        <div className="challenge-link-drawer">
          <label htmlFor="challenge-friend-link">Paste challenge or result link</label>
          <div className="challenge-link-row">
            <input
              id="challenge-friend-link"
              type="url"
              placeholder="https://…#aperm-share=…"
              value={linkInput}
              onChange={(e) => setLinkInput(e.target.value)}
            />
            <button
              type="button"
              className="arena-primary-btn"
              disabled={busy || !linkInput.trim()}
              onClick={() => void openLinkFromInput()}
            >
              Open challenge
            </button>
          </div>
        </div>
      )}

      {/* Featured Daily Challenge Strip */}
      <section className="daily-hero" aria-label="Daily Challenge">
        <div className="daily-hero-info">
          <div className="daily-title-row">
            <Calendar size={18} className="daily-icon" />
            <h2>Daily Challenge</h2>
            <span className="arena-pill arena-pill-muted">{utcDate} UTC</span>
          </div>
          {!embeddedInRace && <p className="daily-desc">
            5 deterministic scrambles shared across every cuber today.
          </p>}
        </div>

        <div className="daily-hero-controls">
          <label className="daily-event-picker">
            <span className="sr-only">Daily puzzle</span>
            <ChoiceSelect
              aria-label="Daily puzzle"
              value={dailyEvent}
              onValueChange={(value) => setDailyEvent(value as EventId)}
            >
              {PUZZLES.filter((p) => dailyEvents.includes(p.id)).map((p) => (
                <ChoiceOption key={p.id} value={p.id}>
                  {p.name}
                </ChoiceOption>
              ))}
            </ChoiceSelect>
          </label>

          {dailyDone ? (
            <div className="daily-completed-group">
              <span className="daily-score-pill">Ao5 {dailyScore}</span>
              <button
                type="button"
                className="arena-secondary-btn"
                onClick={() => openEntry(todayDailyEntry!.definition.id)}
              >
                View result
              </button>
            </div>
          ) : (
            <button
              type="button"
              className="arena-primary-btn"
              disabled={busy || store.loading || store.pending || !!store.draft}
              onClick={() => void openOrCreateEntry("daily", dailyEvent)}
            >
              <Play size={15} />
              <span>
                {todayDailyEntry
                  ? dailyCount > 0
                    ? `Continue (${dailyCount}/5)`
                    : "Continue"
                  : "Start Daily"}
              </span>
            </button>
          )}
        </div>
      </section>

      <div className="challenges-grid">
        {/* Composer */}
        <section className="challenge-composer" aria-label="Create a challenge">
          <h2>{embeddedInRace ? "Custom challenge" : "Start a Challenge"}</h2>

          <div
            className="mode-selector"
            role="radiogroup"
            aria-label="Challenge mode"
            onKeyDown={(event) => {
              const offset = event.key === "ArrowRight" || event.key === "ArrowDown" ? 1
                : event.key === "ArrowLeft" || event.key === "ArrowUp" ? -1 : 0;
              if (!offset) return;
              event.preventDefault();
              const current = CHALLENGE_MODES.findIndex(({ id }) => id === mode);
              const next = (current + offset + CHALLENGE_MODES.length) % CHALLENGE_MODES.length;
              setMode(CHALLENGE_MODES[next].id);
              event.currentTarget.querySelectorAll<HTMLButtonElement>('[role="radio"]')[next]?.focus();
            }}
          >
            {CHALLENGE_MODES.map((m) => {
              const Icon = m.icon;
              const active = mode === m.id;
              return (
                <button
                  key={m.id}
                  type="button"
                  role="radio"
                  aria-checked={active}
                  tabIndex={active ? 0 : -1}
                  className={`mode-option ${active ? "is-selected" : ""}`}
                  onClick={() => setMode(m.id)}
                >
                  <Icon size={17} />
                  <div>
                    <strong>{m.label}</strong>
                    {!embeddedInRace && <span>{m.summary}</span>}
                  </div>
                </button>
              );
            })}
          </div>

          <div className="composer-fields">
            <label>
              <span>Puzzle</span>
              <ChoiceSelect
                aria-label="Challenge puzzle"
                value={eventId}
                onValueChange={(value) => setEventId(value as EventId)}
              >
                {PUZZLES.map((p) => (
                  <ChoiceOption key={p.id} value={p.id}>
                    {p.name}
                  </ChoiceOption>
                ))}
              </ChoiceSelect>
            </label>

            <label>
              <span>Display name</span>
              <input
                type="text"
                maxLength={40}
                placeholder="Guest"
                value={nickname}
                onChange={(e) => setNickname(e.target.value)}
              />
            </label>
          </div>

          {mode === "time-call" && (
            <div className="composer-fields">
              <label>
                <span>Target time (seconds)</span>
                <input type="number" min="0.1" max="3600" step="0.01" inputMode="decimal"
                  value={targetSeconds} onChange={(event) => setTargetSeconds(event.target.value)} />
              </label>
            </div>
          )}

          <button
            type="button"
            className="arena-primary-btn composer-start-btn"
            disabled={
              busy ||
              store.loading ||
              store.pending ||
              !!store.draft ||
              (mode === "time-call" && !isChallengeTarget(targetMs))
            }
            onClick={() => void openOrCreateEntry(mode, eventId)}
          >
            {busy ? "Preparing scrambles…" : "Start Challenge"}
          </button>
        </section>

        {/* Recent Challenge Activity */}
        {!embeddedInRace && <section className="challenge-history-panel" aria-label="Recent challenges">
          <div className="panel-head">
            <h2>Recent Activity</h2>
            <span className="panel-count">{challengeRows.length}</span>
          </div>

          {challengeRows.length === 0 ? (
            <div className="challenges-empty">
              <p>No challenges yet.</p>
              <span>Start a challenge to see your results here.</span>
            </div>
          ) : (
            <ol className="challenge-history-list">
              {challengeRows.map((entry) => {
                const doneCount = entry.attempts.filter(
                  (a) => a.status === "confirmed",
                ).length;
                const total = entry.definition.scrambles.length;
                const finalStat = entry.completedAt
                  ? formatStatistic(
                      score(
                        entry.definition.kind,
                        entry.attempts.map((a) => a.result!),
                        entry.definition.targetMs,
                      ),
                    )
                  : null;
                const isCopied = copiedId === entry.definition.id;

                return (
                  <li key={entry.definition.id} className="history-row">
                    <button
                      type="button"
                      className="history-row-main"
                      onClick={() => setSelectedId(entry.definition.id)}
                    >
                      <div className="history-row-top">
                        <span className="history-kind">
                          {challengeTitle[entry.definition.kind]}
                        </span>
                        <span className="history-event">
                          {getPuzzle(entry.definition.eventId).name}
                        </span>
                        <span className="history-date">
                          {new Date(entry.definition.createdAt).toLocaleDateString()}
                        </span>
                      </div>
                      <div className="history-row-bottom">
                        <strong className="history-score">
                          {finalStat ?? `${doneCount}/${total} solved`}
                        </strong>
                        {entry.peer && (
                          <span className="history-peer">
                            vs {entry.peer.nickname}
                          </span>
                        )}
                      </div>
                    </button>

                    <button
                      type="button"
                      className="history-copy-btn"
                      aria-label={`Copy ${entry.completedAt ? "result" : "challenge"} link`}
                      onClick={() => void copyShareLink(entry)}
                    >
                      {isCopied ? <Check size={15} /> : <Copy size={15} />}
                    </button>
                  </li>
                );
              })}
            </ol>
          )}
        </section>}
      </div>
    </section>
  );
}
