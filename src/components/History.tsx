import { Trash2 } from "lucide-react";
import { createPortal } from "react-dom";
import { useEffect, useRef, useState } from "react";
import { type Solve } from "../data/solves";
import { formatTime } from "../core/timer";
import { effectiveResult, type Penalty } from "../core/penalties";
import { PenaltyControl } from "./PenaltyControl";
import { getPuzzle, type EventId } from "../core/events";

export function History({
  host,
  solves,
  loading,
  locked,
  remove,
  clear,
  onDialog,
  setPenalty,
  activeEvent = "333",
  activeSessionName,
}: {
  host: HTMLDivElement | null;
  setPenalty: (id: string, penalty: Penalty) => Promise<unknown>;
  solves: Solve[];
  loading: boolean;
  locked: boolean;
  remove: (id: string) => Promise<void>;
  clear: () => Promise<void>;
  onDialog: (open: boolean) => void;
  activeEvent?: EventId;
  activeSessionName?: string;
}) {
  const [target, setTarget] = useState<Solve | "all" | null>(null);
  const [expanded, setExpanded] = useState<string[]>([]);
  const dialog = useRef<HTMLDialogElement>(null);

  useEffect(() => {
    if (target) dialog.current?.showModal();
    else dialog.current?.close();
    onDialog(!!target);
  }, [target, onDialog, host]);

  useEffect(() => {
    const valid = new Set(solves.map((s) => s.id));
    setExpanded((ids) =>
      ids.every((id) => valid.has(id)) ? ids : ids.filter((id) => valid.has(id)),
    );
  }, [solves]);

  const close = () => {
    dialog.current?.close();
    onDialog(false);
    setTarget(null);
  };

  if (!host) return null;

  return createPortal(
    <section className="history" aria-labelledby="history-title">
      <div className="section-line">
        <div className="history-heading">
          <h2 id="history-title">Recent solves</h2>
          <span className="count">{solves.length}</span>
        </div>
        <button
          className="text-button"
          disabled={!solves.length || locked}
          onClick={() => setTarget("all")}
        >
          Clear history
        </button>
      </div>

      {loading ? (
        <div className="history-status">
          <p className="empty">Loading local history…</p>
        </div>
      ) : solves.length === 0 ? (
        <div className="history-status">
          <p className="empty">No solves yet</p>
          <span className="empty-subtext">Completed solve times will be recorded here</span>
        </div>
      ) : (
        <ol className="solve-list">
          {solves.slice(0, 20).map((s) => {
            const res = effectiveResult(s);
            const penaltyType =
              res.label === "DNF" ? "dnf" : res.added > 0 ? "plus2" : "none";
            return (
              <li key={s.id} className="solve-card">
                <div className="solve-card-content">
                  <div className="solve-primary-row">
                    <strong className={`solve-time-text penalty-${penaltyType}`}>
                      {res.label}
                    </strong>
                    <time
                      dateTime={new Date(s.completedAt).toISOString()}
                      className="solve-time-stamp"
                    >
                      {new Date(s.completedAt).toLocaleTimeString([], {
                        hour: "2-digit",
                        minute: "2-digit",
                      })}{" "}
                      ·{" "}
                      {new Date(s.completedAt).toLocaleDateString([], {
                        month: "short",
                        day: "numeric",
                      })}
                    </time>
                    <button
                      className="icon-button delete"
                      disabled={locked}
                      aria-label={`Delete solve ${formatTime(s.duration)}`}
                      onClick={() => setTarget(s)}
                      title="Delete solve"
                    >
                      <Trash2 size={14} />
                    </button>
                  </div>
                  <details
                    open={expanded.includes(s.id)}
                    className="solve-disclosure"
                    onToggle={(event) => {
                      const open = event.currentTarget.open;
                      setExpanded((ids) =>
                        open === ids.includes(s.id)
                          ? ids
                          : open
                            ? [...ids, s.id]
                            : ids.filter((id) => id !== s.id),
                      );
                    }}
                  >
                    <summary className="solve-summary">View scramble</summary>
                    <div className="solve-drawer">
                      <p className="solve-scramble-code">{s.scramble}</p>
                      <span className="solve-detail">
                        Measured {formatTime(s.duration)}
                        {s.inspectionDuration !== undefined
                          ? ` · Inspection ${(Math.floor(s.inspectionDuration) / 1000).toFixed(3)}s`
                          : ""}
                      </span>
                      <PenaltyControl solve={s} locked={locked} change={setPenalty} />
                    </div>
                  </details>
                </div>
              </li>
            );
          })}
        </ol>
      )}

      {solves.length > 20 && (
        <p className="muted history-limit">
          Showing the latest 20 of {solves.length} saved solves.
        </p>
      )}

      <dialog
        ref={dialog}
        onCancel={close}
        onClose={close}
        aria-labelledby="confirm-title"
      >
        <h2 id="confirm-title">
          {target === "all"
            ? activeSessionName
              ? `Clear ${getPuzzle(activeEvent).name} (${activeSessionName}) history?`
              : `Clear ${getPuzzle(activeEvent).name} history?`
            : "Delete this solve?"}
        </h2>
        <p>
          {target === "all"
            ? activeSessionName
              ? `All saved solves in "${activeSessionName}" for ${getPuzzle(activeEvent).name} on this device will be permanently removed. Other sessions and puzzles will not be affected.`
              : `All saved solves for ${getPuzzle(activeEvent).name} on this device will be permanently removed. Solves for other puzzles will not be affected.`
            : "This solve and its scramble will be permanently removed."}
        </p>
        <div className="dialog-actions">
          <button autoFocus onClick={close}>
            Keep {target === "all" ? "history" : "solve"}
          </button>
          <button
            className="danger-button"
            onClick={async () => {
              const selected = target;
              close();
              if (selected === "all") await clear();
              else if (selected) await remove(selected.id);
            }}
          >
            {target === "all" ? "Clear history" : "Delete solve"}
          </button>
        </div>
      </dialog>
    </section>,
    host,
  );
}
