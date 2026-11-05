import { Trash2, Clock3 } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { type Solve } from "../data/solves";
import { formatTime } from "../core/timer";
import { effectiveResult, type Penalty } from "../core/penalties";
import { PenaltyControl } from "./PenaltyControl";
export function History({
  solves,
  loading,
  locked,
  remove,
  clear,
  onDialog,
  setPenalty,
}: {
  setPenalty: (id: string, penalty: Penalty) => Promise<void>;
  solves: Solve[];
  loading: boolean;
  locked: boolean;
  remove: (id: string) => Promise<void>;
  clear: () => Promise<void>;
  onDialog: (open: boolean) => void;
}) {
  const [target, setTarget] = useState<Solve | "all" | null>(null);
  const dialog = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    if (target) dialog.current?.showModal();
    else dialog.current?.close();
    onDialog(!!target);
  }, [target, onDialog]);
  const close = () => setTarget(null);
  return (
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
        <p className="empty">Loading local history…</p>
      ) : solves.length === 0 ? (
        <div className="empty">
          <Clock3 size={25} strokeWidth={1.4} />
          <h3>A fresh start.</h3>
          <p>
            Your first solve belongs here.
            <br />
            Pick up your cube and make it count.
          </p>
        </div>
      ) : (
        <ol className="solve-list">
          {solves.slice(0, 20).map((s) => (
            <li key={s.id}>
              <div>
                <strong>{effectiveResult(s).label}</strong>
                <time dateTime={new Date(s.completedAt).toISOString()}>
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
                <details>
                  <summary>View scramble</summary>
                  <p>{s.scramble}</p>
                  <span className="solve-detail">
                    Measured {formatTime(s.duration)}
                    {s.inspectionDuration !== undefined
                      ? ` · Inspection ${(Math.floor(s.inspectionDuration) / 1000).toFixed(3)}s`
                      : ""}
                  </span>
                  <PenaltyControl
                    solve={s}
                    locked={locked}
                    change={setPenalty}
                  />
                </details>
              </div>
              <button
                className="icon-button delete"
                disabled={locked}
                aria-label={`Delete solve ${formatTime(s.duration)}`}
                onClick={() => setTarget(s)}
              >
                <Trash2 size={16} />
              </button>
            </li>
          ))}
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
          {target === "all" ? "Clear all solve history?" : "Delete this solve?"}
        </h2>
        <p>
          {target === "all"
            ? "All saved solves on this device will be permanently removed."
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
    </section>
  );
}
