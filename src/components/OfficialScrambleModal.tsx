import { useEffect, useState } from "react";
import { AlertCircle, CheckCircle2, Trash2, Upload, X } from "lucide-react";
import { getPuzzle, type EventId } from "../core/events";
import {
  clearOfficialScrambleQueue,
  getOfficialScrambleQueue,
  parseOfficialScrambles,
  setOfficialScrambleQueue,
  subscribeToOfficialScrambleQueue,
  type ImportedScrambleSet,
} from "../core/officialScrambleImport";
import { Dialog } from "./ui/Dialog";
import { getScrambleOrientation } from "../core/scrambleOrientation";

export function OfficialScrambleModal({
  currentEvent,
  isOpen,
  onClose,
  onQueueUpdated,
}: {
  currentEvent: EventId;
  isOpen: boolean;
  onClose: () => void;
  onQueueUpdated?: () => void;
}) {
  const [inputText, setInputText] = useState("");
  const [importStatus, setImportStatus] = useState<{
    success?: boolean;
    message?: string;
  } | null>(null);
  const [queueState, setQueueState] = useState<ImportedScrambleSet | null>(
    () => getOfficialScrambleQueue(currentEvent),
  );

  useEffect(() => {
    setQueueState(getOfficialScrambleQueue(currentEvent));
    return subscribeToOfficialScrambleQueue((eid, state) => {
      if (eid === currentEvent) {
        setQueueState(state);
      }
    });
  }, [currentEvent]);

  const puzzle = getPuzzle(currentEvent);
  const orientation = getScrambleOrientation(currentEvent);

  const handleImport = () => {
    setImportStatus(null);
    const result = parseOfficialScrambles(inputText, currentEvent);
    if (!result.success) {
      setImportStatus({
        success: false,
        message: result.error || "Failed to parse scrambles.",
      });
      return;
    }

    setOfficialScrambleQueue(result.eventId, result.scrambles, result.provenance);
    setImportStatus({
      success: true,
      message: `Loaded ${result.scrambles.length} scrambles for ${getPuzzle(result.eventId).name}.`,
    });
    setInputText("");
    onQueueUpdated?.();
  };

  const handleClear = () => {
    clearOfficialScrambleQueue(currentEvent);
    setImportStatus({
      success: true,
      message: "Cleared imported queue.",
    });
    onQueueUpdated?.();
  };

  return (
    <Dialog
      open={isOpen}
      onClose={onClose}
      ariaLabelledBy="import-scrambles-title"
      className="aperm-dialog modal-card official-scramble-modal"
    >
      <header className="modal-header">
        <div className="modal-header-title">
          <Upload size={18} className="modal-header-icon" />
          <div>
            <h2 id="import-scrambles-title">Import Scrambles</h2>
            <span className="modal-subtitle">{puzzle.name}</span>
          </div>
        </div>
        <button
          type="button"
          autoFocus
          className="icon-button close-button"
          onClick={onClose}
          aria-label="Close modal"
        >
          <X size={18} />
        </button>
      </header>

      <div className="modal-body">
        <div className="import-content">
          <div className="scramble-starting-position" data-testid="scramble-starting-position">
            <strong>Before the first move</strong>
            <span>{orientation.text}</span>
            {orientation.rule && (
              <a href={orientation.draft
                ? "https://github.com/thewca/wca-regulations-january-2027/blob/january-2027-drafts/wca-regulations.md"
                : `https://www.worldcubeassociation.org/regulations/#${orientation.rule}`}
                target="_blank" rel="noreferrer">{orientation.draft ? "January WCA draft" : `WCA ${orientation.rule}`}</a>
            )}
          </div>
          {queueState ? (
            <div className="active-queue-card">
              <div className="active-queue-header">
                <div>
                  <span className="queue-status-tag">Imported Queue</span>
                  <h4>{queueState.provenance.competitionName || "Imported Scrambles"}</h4>
                  <p className="muted">
                    Scramble{" "}
                    {(queueState.currentIndex > 0
                      ? Math.min(queueState.currentIndex - 1, queueState.scrambles.length - 1)
                      : 0) + 1}{" "}
                    of {queueState.scrambles.length}
                  </p>
                </div>
                <button
                  type="button"
                  className="text-button danger"
                  onClick={handleClear}
                  aria-label="Clear official queue"
                >
                  <Trash2 size={15} /> Clear Queue
                </button>
              </div>
              <div className="queue-preview-list">
                {queueState.scrambles.map((s, idx) => {
                  const hasStarted = queueState.currentIndex > 0;
                  const activeIdx = hasStarted ? queueState.currentIndex - 1 : -1;
                  const nextIdx = hasStarted ? queueState.currentIndex : 0;
                  const isActive = idx === activeIdx;
                  const isNext = idx === nextIdx;
                  const isSolved = hasStarted && idx < activeIdx;
                  return (
                    <div
                      key={idx}
                      className={`queue-item ${isActive || (!hasStarted && isNext) ? "current" : isSolved ? "completed" : ""}`}
                    >
                      <span className="queue-idx">{idx + 1}.</span>
                      <code className="queue-scramble">{s}</code>
                      {isActive && (
                        <span className="queue-badge current">Active</span>
                      )}
                      {isNext && (
                        <span className="queue-badge next">Next</span>
                      )}
                      {isSolved && (
                        <span className="queue-badge done">Solved</span>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>
          ) : (
            <div className="import-prompt">
              <p>
                Paste a TNoodle JSON export or plain-text scramble list for{" "}
                <strong>{puzzle.name}</strong>.
              </p>
              <textarea
                className="scramble-import-textarea"
                rows={6}
                placeholder={`1. R U R' U'\n2. F2 D' B2 ...`}
                value={inputText}
                onChange={(e) => setInputText(e.target.value)}
              />
              <div className="import-actions">
                <button
                  type="button"
                  className="primary-button"
                  disabled={!inputText.trim()}
                  onClick={handleImport}
                >
                  <Upload size={16} /> Import Scrambles
                </button>
              </div>
            </div>
          )}

          {importStatus && (
            <div
              className={`import-status-banner ${importStatus.success ? "success" : "error"}`}
              role="status"
            >
              {importStatus.success ? (
                <CheckCircle2 size={16} />
              ) : (
                <AlertCircle size={16} />
              )}
              <span>{importStatus.message}</span>
            </div>
          )}
        </div>
      </div>
    </Dialog>
  );
}
