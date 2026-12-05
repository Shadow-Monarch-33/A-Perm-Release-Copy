import { Copy, RefreshCw, Check, SlidersHorizontal } from "lucide-react";
import { ScramblePreview } from "./ScramblePreview";
import { memo, useState, type ReactNode } from "react";
import { PuzzleSelector } from "./PuzzleSelector";
import { ScrambleDisplay } from "./ScrambleDisplay";
import { OfficialScrambleModal } from "./OfficialScrambleModal";
import { getPuzzle, type EventId } from "../core/events";
import { getActiveScrambleProvenance } from "../core/scramble";
import { useOptionalInputCoordinator } from "../input/InputProvider";
import { focusTimerSurface, isPointerActivation } from "../input/focus";

export const Scramble = memo(function Scramble({
  value,
  loading,
  error,
  locked,
  refresh,
  currentEvent = "333",
  onEventChange,
  sessionControl,
  onOptionsOpenChange,
}: {
  value: string;
  loading: boolean;
  error: boolean;
  locked: boolean;
  refresh: () => void;
  currentEvent?: EventId;
  onEventChange?: (id: EventId) => void;
  sessionControl?: ReactNode;
  onOptionsOpenChange?: (open: boolean) => void;
}) {
  const [copied, setCopied] = useState(false);
  const [copyError, setCopyError] = useState(false);
  const [optionsOpen, setOptionsOpen] = useState(false);
  const coordinator = useOptionalInputCoordinator();

  const puzzle = getPuzzle(currentEvent);
  const provenance = getActiveScrambleProvenance(currentEvent);
  const sourceLabel = provenance.isOfficial
    ? `Imported ${Math.min((provenance.currentIndex ?? 0) + 1, provenance.total ?? 1)}/${provenance.total ?? 1}`
    : puzzle.officialWca
      ? "WCA"
      : puzzle.wcaDebut ? "Practice" : "Unofficial";

  function setOptions(open: boolean) {
    setOptionsOpen(open);
    onOptionsOpenChange?.(open);
  }

  async function copy() {
    try {
      await navigator.clipboard.writeText(value);
      setCopied(true);
      setCopyError(false);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      setCopyError(true);
    }
  }

  return (
    <ScrambleDisplay
      value={value}
      eventId={currentEvent}
      loading={loading}
      error={error}
      variant="solo"
      headingId="scramble-title"
      headerLeft={
        <>
          <h2 id="scramble-title" className="sr-only" data-route-heading tabIndex={-1}>
            Scramble
          </h2>
          {onEventChange && (
            <PuzzleSelector
              currentEvent={currentEvent}
              onSelect={onEventChange}
              disabled={locked}
            />
          )}
          <span
            className={`scramble-source-pill ${provenance.isOfficial ? "is-imported" : puzzle.officialWca || puzzle.wcaDebut ? "" : "is-unofficial"}`}
            data-testid="scramble-source-pill"
            title={
              provenance.isOfficial
                ? "Imported scramble queue"
                : puzzle.officialWca
                  ? "WCA-style scramble notation (unofficial practice)"
                  : puzzle.wcaDebut
                    ? "App-generated practice scramble, not a WCA competition scramble"
                    : "Unofficial community event notation"
            }
          >
            {sourceLabel}
          </span>
          {sessionControl}
        </>
      }
      actions={
        <>
          <button
            type="button"
            className="icon-button"
            aria-label={copied ? "Scramble copied" : "Copy scramble"}
            title={copied ? "Scramble copied" : "Copy scramble"}
            disabled={!value || loading || locked}
            onClick={(e) => {
              void copy();
              if (isPointerActivation(e)) {
                focusTimerSurface(coordinator, "solo-timer");
              }
            }}
          >
            {copied ? <Check size={16} /> : <Copy size={16} />}
          </button>
          <button
            type="button"
            className="text-button"
            disabled={locked || loading}
            onClick={(e) => {
              refresh();
              if (isPointerActivation(e)) {
                queueMicrotask(() =>
                  focusTimerSurface(coordinator, "solo-timer"),
                );
              }
            }}
          >
            <RefreshCw size={14} />{" "}
            <span>{error ? "Retry" : "New scramble"}</span>
          </button>
          <button
            type="button"
            className="icon-button scramble-options-btn"
            aria-label="Scramble options"
            title="Import scrambles"
            disabled={locked}
            onClick={() => setOptions(true)}
          >
            <SlidersHorizontal size={16} />
          </button>
        </>
      }
      footer={
        <>
          {copyError && (
            <p role="status" className="muted">
              Copy unavailable. You can select and copy the notation.
            </p>
          )}
          <OfficialScrambleModal
            currentEvent={currentEvent}
            isOpen={optionsOpen}
            onClose={() => setOptions(false)}
            onQueueUpdated={refresh}
          />
        </>
      }
    />
  );
});

export function ScramblePreviewControl({
  value,
  loading,
  error,
  eventId = "333",
}: {
  value: string;
  loading: boolean;
  error: boolean;
  eventId?: EventId;
}) {
  const puzzle = getPuzzle(eventId);
  return (
    <div
      className="timer-preview-surface"
      aria-label={
        eventId === "333" ? "Cube preview" : `${puzzle.name} preview`
      }
      data-testid="timer-scramble-preview"
    >
      {loading ? (
        <p role="status" className="timer-preview-status">
          Generating scramble…
        </p>
      ) : error ? (
        <p role="status" className="timer-preview-status">
          Scramble unavailable.
        </p>
      ) : (
        value && (
          <ScramblePreview
            key={`${eventId}-${value}`}
            scramble={value}
            eventId={eventId}
            whiteTop
          />
        )
      )}
    </div>
  );
}
