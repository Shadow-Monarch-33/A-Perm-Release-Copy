import { ChoiceOption, ChoiceSelect } from "../components/ui/ChoiceSelect";
import { useCallback, useEffect, useRef, useState } from "react";
import { Clock, RefreshCw, Trash2, User, WifiOff } from "lucide-react";
import { ScramblePreview } from "../components/ScramblePreview";
import { getPuzzle, isEventId, PUZZLES, type EventId } from "../core/events";
import { formatTime } from "../core/timer";
import {
  deleteCommunitySolve,
  fetchCommunitySolves,
  getOwnedPublicSolveIds,
  type PublicSolve,
} from "./communityApi";

function formatRelativeTime(timestampMs: number): string {
  const diffSec = Math.max(0, Math.floor((Date.now() - timestampMs) / 1000));
  if (diffSec < 45) return "Just now";
  const diffMin = Math.floor(diffSec / 60);
  if (diffMin < 60) return `${diffMin}m ago`;
  const diffHr = Math.floor(diffMin / 60);
  if (diffHr < 24) return `${diffHr}h ago`;
  const diffDay = Math.floor(diffHr / 24);
  if (diffDay < 30) return `${diffDay}d ago`;
  return new Date(timestampMs).toLocaleDateString();
}

function formatHighlightBadge(s: PublicSolve): string {
  if (s.highlightType === "pb") return "New PB";
  if (s.highlightType === "near_pb") return "Near PB";
  return "Fast Solve";
}

export function CommunityFeed({
  visible,
  busy = false,
  onRaceSolve,
  onError,
  ariaLabel = "Community Highlights",
}: {
  visible: boolean;
  busy?: boolean;
  onRaceSolve: (solve: PublicSolve) => void;
  onError?: (message: string) => void;
  ariaLabel?: string;
}) {
  const [communityEvent, setCommunityEvent] = useState<EventId | "all">("all");
  const [highlightFilter, setHighlightFilter] = useState<"all" | "pb" | "fast">("all");
  const [communitySolves, setCommunitySolves] = useState<PublicSolve[]>([]);
  const [nextCursor, setNextCursor] = useState<string | null>(null);
  const [communityLoading, setCommunityLoading] = useState(true);
  const [communityLoadingMore, setCommunityLoadingMore] = useState(false);
  const [communityError, setCommunityError] = useState<string | null>(null);
  const [communityUnavailable, setCommunityUnavailable] = useState(false);
  const [ownedIds, setOwnedIds] = useState<Set<string>>(() =>
    getOwnedPublicSolveIds(),
  );
  const [expandedSolveId, setExpandedSolveId] = useState<string | null>(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [deletingId, setDeletingId] = useState<string | null>(null);

  const requestSeqRef = useRef(0);
  const abortRef = useRef<AbortController | null>(null);

  useEffect(() => {
    return () => {
      abortRef.current?.abort();
    };
  }, []);

  const loadCommunity = useCallback(
    async (
      filterEvent: EventId | "all",
      filterHighlight: "all" | "pb" | "fast",
      cursor?: string | null,
    ) => {
      const seq = ++requestSeqRef.current;
      abortRef.current?.abort();
      const controller = new AbortController();
      abortRef.current = controller;

      if (cursor) {
        setCommunityLoadingMore(true);
      } else {
        setCommunityLoading(true);
        setCommunityError(null);
        setCommunityUnavailable(false);
      }

      const res = await fetchCommunitySolves({
        eventId: filterEvent,
        highlight: filterHighlight,
        limit: 20,
        before: cursor ?? undefined,
        signal: controller.signal,
      });

      // Latest-request sequence + abort guard: ignore stale/cancelled responses
      if (seq !== requestSeqRef.current || controller.signal.aborted) {
        return;
      }
      if (!res.ok && res.aborted) {
        return;
      }

      setOwnedIds(getOwnedPublicSolveIds());
      if (res.ok) {
        setCommunitySolves((prev) =>
          cursor ? [...prev, ...res.solves] : res.solves,
        );
        setNextCursor(res.nextCursor);
        setCommunityError(null);
        setCommunityUnavailable(false);
      } else {
        setCommunityUnavailable(res.unavailable);
        setCommunityError(res.message);
        if (!cursor) {
          setCommunitySolves([]);
          setNextCursor(null);
        }
      }
      setCommunityLoading(false);
      setCommunityLoadingMore(false);
    },
    [],
  );

  useEffect(() => {
    if (visible) {
      void loadCommunity(communityEvent, highlightFilter);
    }
  }, [visible, communityEvent, highlightFilter, loadCommunity]);

  async function handleDeletePublicSolve(id: string) {
    setDeletingId(id);
    onError?.("");
    const res = await deleteCommunitySolve(id);
    if (res.ok) {
      setCommunitySolves((prev) => prev.filter((s) => s.id !== id));
      setOwnedIds(getOwnedPublicSolveIds());
      setConfirmDeleteId(null);
    } else {
      onError?.(res.message);
    }
    setDeletingId(null);
  }

  return (
    <div className="ghost-panel community-panel" role="tabpanel" aria-label={ariaLabel}>
      <div className="community-controls-bar">
        <div className="community-filter-pills" role="group" aria-label="Highlight filter">
          {(
            [
              ["all", "All Highlights"],
              ["pb", "Personal Bests"],
              ["fast", "Fast Solves"],
            ] as const
          ).map(([id, label]) => (
            <button
              key={id}
              type="button"
              aria-pressed={highlightFilter === id}
              className={`community-filter-pill ${highlightFilter === id ? "is-active" : ""}`}
              onClick={() => setHighlightFilter(id)}
            >
              {label}
            </button>
          ))}
        </div>

        <div className="ghost-toolbar">
          <label className="ghost-filter-label">
            <span>Event</span>
            <ChoiceSelect
              aria-label="Community event filter"
              value={communityEvent}
              onValueChange={(value) => setCommunityEvent(value as EventId | "all")}
            >
              <ChoiceOption value="all">All events</ChoiceOption>
              {PUZZLES.map((p) => (
                <ChoiceOption key={p.id} value={p.id}>
                  {p.name}
                </ChoiceOption>
              ))}
            </ChoiceSelect>
          </label>

          <button
            type="button"
            className="arena-secondary-btn"
            disabled={communityLoading}
            onClick={() => void loadCommunity(communityEvent, highlightFilter)}
          >
            <RefreshCw size={15} className={communityLoading ? "spin" : ""} />
            <span>Refresh</span>
          </button>
        </div>
      </div>

      <p className="community-honesty-note">
        Casual community highlights from guest users. Client-tracked PBs are not
        verified competition records.
      </p>

      {communityLoading ? (
        <div className="ghost-empty-state" role="status">
          <p>Loading community highlights…</p>
        </div>
      ) : communityError ? (
        <div className="ghost-unavailable-state" role="status" data-testid="community-unavailable">
          <WifiOff size={22} />
          <strong>
            {communityUnavailable
              ? "Community feed unavailable"
              : "Could not load highlights"}
          </strong>
          <p>{communityError}</p>
          <button
            type="button"
            className="arena-secondary-btn"
            onClick={() => void loadCommunity(communityEvent, highlightFilter)}
          >
            Try again
          </button>
        </div>
      ) : communitySolves.length === 0 ? (
        <div className="ghost-empty-state" data-testid="community-empty">
          <p>
            No qualifying highlights yet
            {communityEvent !== "all" ? ` for ${getPuzzle(communityEvent).name}` : ""}.
          </p>
          <span>
            Enable Share qualifying solves publicly in Settings to share new PBs and
            standout solves.
          </span>
        </div>
      ) : (
        <>
          <ul className="community-feed" data-testid="community-feed">
            {communitySolves.map((s) => {
              const isOwned = ownedIds.has(s.id);
              const isExpanded = expandedSolveId === s.id;
              const base = formatTime(s.effectiveMs);
              const timeLabel =
                s.manualPenalty === "+2" || s.inspectionPenalty === "+2"
                  ? `${base}+`
                  : base;
              const supportedEvent = isEventId(s.eventId);
              const puzzleLabel = supportedEvent
                ? getPuzzle(s.eventId).name
                : String(s.eventId);
              const badgeLabel = formatHighlightBadge(s);
              return (
                <li key={s.id} className="community-card" data-testid="community-solve-card">
                  <div className="community-card-main">
                    <div className="community-card-lead">
                      <div className="community-card-score">
                        <strong className="community-solve-time">
                          {timeLabel}
                        </strong>
                        {s.inspectionPenalty !== "none" && (
                          <span className="ghost-penalty-tag">
                            Insp {s.inspectionPenalty.toUpperCase()}
                          </span>
                        )}
                        {s.manualPenalty !== "none" && (
                          <span className="ghost-penalty-tag">
                            {s.manualPenalty.toUpperCase()}
                          </span>
                        )}
                        <span
                          className={`highlight-badge highlight-${s.highlightType}`}
                          data-testid="highlight-badge"
                        >
                          {badgeLabel}
                        </span>
                        <span className="arena-pill">{puzzleLabel}</span>
                      </div>

                      <div className="community-card-who">
                        <span className="community-avatar" aria-hidden="true">
                          <User size={13} />
                        </span>
                        <strong className="community-handle">{s.displayName}</strong>
                        <span className="community-time-ago">
                          <Clock size={12} aria-hidden="true" />
                          {formatRelativeTime(s.publishedAt)}
                        </span>
                      </div>
                    </div>

                    <div className="community-card-actions">
                      <button
                        type="button"
                        className="arena-secondary-btn"
                        aria-expanded={isExpanded}
                        onClick={() =>
                          setExpandedSolveId(isExpanded ? null : s.id)
                        }
                      >
                        {isExpanded ? "Hide details" : "Details"}
                      </button>

                      {isOwned &&
                        (confirmDeleteId === s.id ? (
                          <div className="community-delete-confirm">
                            <button
                              type="button"
                              className="community-delete-btn"
                              disabled={deletingId === s.id}
                              data-testid="community-confirm-delete-btn"
                              onClick={() => void handleDeletePublicSolve(s.id)}
                            >
                              {deletingId === s.id ? "Deleting…" : "Confirm delete"}
                            </button>
                            <button
                              type="button"
                              className="arena-secondary-btn"
                              disabled={deletingId === s.id}
                              onClick={() => setConfirmDeleteId(null)}
                            >
                              Cancel
                            </button>
                          </div>
                        ) : (
                          <button
                            type="button"
                            className="community-delete-btn"
                            disabled={deletingId === s.id}
                            aria-label={`Delete published solve by ${s.displayName}`}
                            onClick={() => setConfirmDeleteId(s.id)}
                          >
                            <Trash2 size={15} aria-hidden="true" />
                            <span>Delete</span>
                          </button>
                        ))}

                      {supportedEvent ? (
                        <button
                          type="button"
                          className="arena-primary-btn"
                          disabled={busy}
                          onClick={() => onRaceSolve(s)}
                        >
                          Race Ghost
                        </button>
                      ) : (
                        <span className="ghost-penalty-tag">
                          Unavailable for Ghost Race
                        </span>
                      )}
                    </div>
                  </div>

                  {isExpanded && (
                    <div className="community-card-detail">
                      <span className="detail-label">Scramble</span>
                      <code className="detail-scramble">{s.scramble}</code>
                      {supportedEvent && (
                        <ScramblePreview scramble={s.scramble} eventId={s.eventId} />
                      )}
                      <span className="detail-meta">
                        Raw {formatTime(s.durationMs)} · Published{" "}
                        {new Date(s.publishedAt).toLocaleString()}
                      </span>
                      <div className="community-detail-links">
                        <a
                          className="community-report-link"
                          href={`#/legal/contact?report=${encodeURIComponent(s.id)}`}
                        >
                          Report highlight
                        </a>
                      </div>
                    </div>
                  )}
                </li>
              );
            })}
          </ul>

          {nextCursor && (
            <div className="community-load-more">
              <button
                type="button"
                className="arena-secondary-btn"
                disabled={communityLoadingMore}
                onClick={() =>
                  void loadCommunity(communityEvent, highlightFilter, nextCursor)
                }
              >
                {communityLoadingMore ? "Loading…" : "Load more highlights"}
              </button>
            </div>
          )}
        </>
      )}
    </div>
  );
}
