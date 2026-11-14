import { Copy, RefreshCw, Check, ShieldCheck, FileText, Upload } from "lucide-react";
import { ScramblePreview } from "./ScramblePreview";
import { memo, useState, useEffect, type ReactNode } from "react";
import { PuzzleSelector } from "./PuzzleSelector";
import { getPuzzle, type EventId } from "../core/events";
import {
  getOfficialScrambleQueue,
  subscribeToOfficialScrambleQueue,
  type ImportedScrambleSet,
} from "../core/officialScrambleImport";
import { OfficialScrambleModal } from "./OfficialScrambleModal";

export const Scramble = memo(function Scramble({
  value,
  loading,
  error,
  locked,
  refresh,
  currentEvent = "333",
  onEventChange,
  sessionControl,
}: {
  value: string;
  loading: boolean;
  error: boolean;
  locked: boolean;
  refresh: () => void;
  currentEvent?: EventId;
  onEventChange?: (id: EventId) => void;
  sessionControl?: ReactNode;
}) {
  const [copied, setCopied] = useState(false);
  const [copyError, setCopyError] = useState(false);
  const [showModal, setShowModal] = useState(false);
  const [queue, setQueue] = useState<ImportedScrambleSet | null>(() =>
    getOfficialScrambleQueue(currentEvent),
  );

  useEffect(() => {
    setQueue(getOfficialScrambleQueue(currentEvent));
    return subscribeToOfficialScrambleQueue((eid, state) => {
      if (eid === currentEvent) {
        setQueue(state);
      }
    });
  }, [currentEvent]);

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
          {sessionControl}
          <button
            type="button"
            className={`scramble-provenance-pill ${queue ? "official" : "practice"}`}
            onClick={() => setShowModal(true)}
            title={
              queue
                ? `Official WCA scramble (${queue.currentIndex} of ${queue.scrambles.length})`
                : "Practice scramble via cubing.js · Click to inspect WCA audit or import official scrambles"
            }
          >
            {queue ? <ShieldCheck size={13} /> : <FileText size={13} />}
            <span>
              {queue
                ? `Official WCA · ${queue.currentIndex}/${queue.scrambles.length}`
                : "Practice scramble (cubing.js)"}
            </span>
          </button>
        </div>
        <div className="actions">
          <button
            className="icon-button"
            aria-label="Import official scrambles"
            title="Import official scrambles"
            disabled={locked}
            onClick={() => setShowModal(true)}
          >
            <Upload size={16} />
          </button>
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

      {showModal && (
        <OfficialScrambleModal
          currentEvent={currentEvent}
          isOpen={showModal}
          onClose={() => setShowModal(false)}
          onQueueUpdated={refresh}
        />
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
