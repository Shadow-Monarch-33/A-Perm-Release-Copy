import { useState, useEffect } from "react";
import { X, ShieldCheck, Upload, Trash2, Info, CheckCircle2, AlertCircle } from "lucide-react";
import { getPuzzle, type EventId } from "../core/events";
import { getWcaScrambleAudit } from "../core/wcaScrambleAudit";
import {
  parseOfficialScrambles,
  setOfficialScrambleQueue,
  clearOfficialScrambleQueue,
  getOfficialScrambleQueue,
  subscribeToOfficialScrambleQueue,
  type ImportedScrambleSet,
} from "../core/officialScrambleImport";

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
  const [activeTab, setActiveTab] = useState<"audit" | "import">("audit");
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

  if (!isOpen) return null;

  const puzzle = getPuzzle(currentEvent);
  const audit = getWcaScrambleAudit(currentEvent);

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
      message: `Successfully loaded ${result.scrambles.length} official scrambles for ${getPuzzle(result.eventId).name}${result.provenance.competitionName ? ` from "${result.provenance.competitionName}"` : ""}.`,
    });
    setInputText("");
    onQueueUpdated?.();
  };

  const handleClear = () => {
    clearOfficialScrambleQueue(currentEvent);
    setImportStatus({
      success: true,
      message: "Cleared imported scrambles. Restored live generator.",
    });
    onQueueUpdated?.();
  };

  return (
    <div
      className="modal-backdrop"
      role="dialog"
      aria-modal="true"
      aria-labelledby="wca-modal-title"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="modal-card official-scramble-modal">
        <header className="modal-header">
          <div className="modal-header-title">
            <ShieldCheck size={20} className="modal-header-icon" />
            <div>
              <h2 id="wca-modal-title">WCA Scramble Compliance & Import</h2>
              <span className="modal-subtitle">{puzzle.name} ({currentEvent})</span>
            </div>
          </div>
          <button
            className="icon-button close-button"
            onClick={onClose}
            aria-label="Close modal"
          >
            <X size={18} />
          </button>
        </header>

        <div className="modal-tabs" role="tablist">
          <button
            role="tab"
            aria-selected={activeTab === "audit"}
            className={`modal-tab ${activeTab === "audit" ? "active" : ""}`}
            onClick={() => setActiveTab("audit")}
          >
            WCA Audit & Provenance
          </button>
          <button
            role="tab"
            aria-selected={activeTab === "import"}
            className={`modal-tab ${activeTab === "import" ? "active" : ""}`}
            onClick={() => setActiveTab("import")}
          >
            Import Official Scrambles
            {queueState && (
              <span className="tab-pill">
                {queueState.currentIndex}/{queueState.scrambles.length}
              </span>
            )}
          </button>
        </div>

        <div className="modal-body">
          {activeTab === "audit" ? (
            <div className="audit-content">
              <div className="audit-banner">
                <Info size={18} />
                <div>
                  <strong>Official vs. Practice Scramble Provenance</strong>
                  <p>
                    By default, A Perm generates live scrambles using the client-side{" "}
                    <code>cubing.js</code> engine. These are mathematically valid random-state or
                    random-move scrambles conforming to WCA notation, but are distinct from official
                    WCA competition sheets generated with TNoodle seeds and digital signatures.
                  </p>
                </div>
              </div>

              <div className="audit-specs-grid">
                <div className="audit-row">
                  <span className="audit-label">Event:</span>
                  <span className="audit-value">{audit.name} ({audit.eventId})</span>
                </div>
                <div className="audit-row">
                  <span className="audit-label">WCA Regulation:</span>
                  <span className="audit-value">{audit.wcaRegulation}</span>
                </div>
                <div className="audit-row">
                  <span className="audit-label">Scramble Type:</span>
                  <span className="audit-value">
                    {audit.scrambleType === "random-state"
                      ? "Random-State (Solver / Filtered)"
                      : `Random-Moves (${audit.moveCount} moves)`}
                  </span>
                </div>
                {audit.minSolutionLength !== undefined && (
                  <div className="audit-row">
                    <span className="audit-label">Min Solution Depth:</span>
                    <span className="audit-value">&ge; {audit.minSolutionLength} moves</span>
                  </div>
                )}
                <div className="audit-row">
                  <span className="audit-label">Notation Format:</span>
                  <span className="audit-value">{audit.notation}</span>
                </div>
                <div className="audit-row">
                  <span className="audit-label">Specification:</span>
                  <span className="audit-value">{audit.specification}</span>
                </div>
                <div className="audit-row">
                  <span className="audit-label">Practice Engine:</span>
                  <span className="audit-value">{audit.clientGenerator}</span>
                </div>
                <div className="audit-row">
                  <span className="audit-label">WCA Official Engine:</span>
                  <span className="audit-value">{audit.officialGenerator}</span>
                </div>
                <div className="audit-row full">
                  <span className="audit-label">Compliance Status:</span>
                  <span className="audit-value">{audit.complianceNotes}</span>
                </div>
              </div>
            </div>
          ) : (
            <div className="import-content">
              {queueState ? (
                <div className="active-queue-card">
                  <div className="active-queue-header">
                    <div>
                      <span className="queue-status-tag">Active Official Queue</span>
                      <h4>{queueState.provenance.competitionName || "Imported TNoodle Scrambles"}</h4>
                      <p className="muted">
                        Progress: Scramble {queueState.currentIndex + 1} of {queueState.scrambles.length} ·{" "}
                        {queueState.provenance.program}
                      </p>
                    </div>
                    <button
                      className="text-button danger"
                      onClick={handleClear}
                      aria-label="Clear official queue"
                    >
                      <Trash2 size={15} /> Clear Queue
                    </button>
                  </div>
                  <div className="queue-preview-list">
                    {queueState.scrambles.map((s, idx) => (
                      <div
                        key={idx}
                        className={`queue-item ${idx === queueState.currentIndex ? "current" : idx < queueState.currentIndex ? "completed" : ""}`}
                      >
                        <span className="queue-idx">{idx + 1}.</span>
                        <code className="queue-scramble">{s}</code>
                        {idx === queueState.currentIndex && (
                          <span className="queue-badge current">Next</span>
                        )}
                        {idx < queueState.currentIndex && (
                          <span className="queue-badge done">Solved</span>
                        )}
                      </div>
                    ))}
                  </div>
                </div>
              ) : (
                <div className="import-prompt">
                  <p>
                    Paste a <strong>TNoodle JSON export</strong> (from official WCA competitions) or a
                    plain-text scramble sheet below. A Perm will queue and serve them sequentially for{" "}
                    <strong>{puzzle.name}</strong>.
                  </p>
                  <textarea
                    className="scramble-import-textarea"
                    rows={6}
                    placeholder={`Paste TNoodle JSON export or text sheet here...\nExample:\n1. R U R' U' ...\n2. F2 D' B2 ...`}
                    value={inputText}
                    onChange={(e) => setInputText(e.target.value)}
                  />
                  <div className="import-actions">
                    <button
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
                  {importStatus.success ? <CheckCircle2 size={16} /> : <AlertCircle size={16} />}
                  <span>{importStatus.message}</span>
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
