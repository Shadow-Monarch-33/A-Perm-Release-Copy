import { Copy, RefreshCw, Check } from "lucide-react";
import { ScramblePreview } from "./ScramblePreview";
import { memo, useState } from "react";
import { PuzzleSelector } from "./PuzzleSelector";
import { getPuzzle, type EventId } from "../core/events";

export const Scramble = memo(function Scramble({
  value,
  loading,
  error,
  locked,
  refresh,
  currentEvent = "333",
  onEventChange,
}: {
  value: string;
  loading: boolean;
  error: boolean;
  locked: boolean;
  refresh: () => void;
  currentEvent?: EventId;
  onEventChange?: (id: EventId) => void;
}) {
  const [copied, setCopied] = useState(false);
  const [copyError, setCopyError] = useState(false);
  const puzzle = getPuzzle(currentEvent);
  const isLong = value.length > 90 || value.includes("\n");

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
    <section className="scramble-panel" aria-labelledby="scramble-title">
      <div className="section-line">
        <div className="scramble-title-area">
          <h2 id="scramble-title">Scramble</h2>
          {onEventChange && (
            <PuzzleSelector
              currentEvent={currentEvent}
              onSelect={onEventChange}
              disabled={locked}
            />
          )}
        </div>
        <div className="actions">
          <button
            className="icon-button"
            aria-label={copied ? "Scramble copied" : "Copy scramble"}
            disabled={!value || loading || locked}
            onClick={() => void copy()}
          >
            {copied ? <Check size={17} /> : <Copy size={17} />}
          </button>
          <button
            className="text-button"
            disabled={locked || loading}
            onClick={refresh}
          >
            <RefreshCw size={15} />{" "}
            <span>{error ? "Retry" : "New scramble"}</span>
          </button>
        </div>
      </div>
      <p
        className={`scramble-text ${isLong ? "long-scramble" : ""}`}
        aria-busy={loading}
      >
        {loading
          ? `Generating your next ${puzzle.name} scramble…`
          : error
            ? `Scramble unavailable. Retry to generate a valid ${puzzle.name} scramble.`
            : value}
      </p>
      {copyError && (
        <p role="status" className="muted">
          Copy unavailable. You can select and copy the notation.
        </p>
      )}
    </section>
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
  const [open, setOpen] = useState(false);
  const puzzle = getPuzzle(eventId);
  return (
    <details
      className="scramble-preview-disclosure"
      onToggle={(e) => setOpen(e.currentTarget.open)}
    >
      <summary>
        {eventId === "333" ? "Cube preview" : `${puzzle.name} preview`}
      </summary>
      {open &&
        (loading ? (
          <p role="status">Generating scramble…</p>
        ) : error ? (
          <p role="status">Scramble unavailable.</p>
        ) : (
          value && (
            <ScramblePreview
              key={`${eventId}-${value}`}
              scramble={value}
              eventId={eventId}
              whiteTop
            />
          )
        ))}
    </details>
  );
}
