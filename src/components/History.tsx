import { Trash2 } from "lucide-react";
import { createPortal } from "react-dom";
import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { type Solve } from "../data/solves";
import { formatTime } from "../core/timer";
import { effectiveResult, type Penalty } from "../core/penalties";
import { PenaltyControl } from "./PenaltyControl";
import { useOptionalInputCoordinator } from "../input/InputProvider";
import { focusTimerSurface, isPointerActivation } from "../input/focus";
import { Dialog } from "./ui/Dialog";

export function History({
  host,
  solves,
  loading,
  locked,
  remove,
  clear,
  onDialog,
  setPenalty,
  activeSessionName,
  animateDeletion = false,
}: {
  host?: HTMLDivElement | null;
  setPenalty: (id: string, penalty: Penalty) => Promise<unknown>;
  solves: Solve[];
  loading: boolean;
  locked: boolean;
  remove: (id: string) => Promise<void>;
  clear: () => Promise<void>;
  onDialog: (open: boolean) => void;
  activeSessionName?: string;
  animateDeletion?: boolean;
}) {
  const [target, setTarget] = useState<Solve | "all" | null>(null);
  const [expanded, setExpanded] = useState<string[]>([]);
  const pointerCloseRef = useRef(false);
  const coordinator = useOptionalInputCoordinator();

  const historyRef = useRef<HTMLElement>(null);
  const positions = useRef(new Map<string, number>());
  const previousCount = useRef(solves.length);

  useLayoutEffect(() => {
    if (!animateDeletion) return;
    const panel = historyRef.current;
    if (!panel) return;
    const removed = solves.length < previousCount.current;
    previousCount.current = solves.length;
    const rows = [...panel.querySelectorAll<HTMLElement>("[data-history-solve-id]")];
    const next = new Map(rows.map((row) => [row.dataset.historySolveId!, row.offsetTop]));
    const motion = !window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (removed && motion && panel.getClientRects().length) {
      for (const row of rows) {
        const id = row.dataset.historySolveId!;
        const old = positions.current.get(id);
        if (old === undefined) continue;
        const animation = row.getAnimations().find((animation) => animation.id === "solve-history-shift");
        const existing = animation ? parseFloat(getComputedStyle(row).translate.split(" ")[1] ?? "0") || 0 : 0;
        animation?.cancel();
        const distance = old - next.get(id)! + existing;
        if (Math.abs(distance) >= 1) {
          row.animate([{ translate: `0 ${distance}px` }, { translate: "0 0" }],
            { duration: 150, easing: "ease-out", id: "solve-history-shift" });
        }
      }
      if (!rows.length) panel.querySelector(".history-status")?.animate(
        [{ opacity: 0, translate: "0 -4px" }, { opacity: 1, translate: "0 0" }],
        { duration: 150, easing: "ease-out" },
      );
    }
    positions.current = next;
  }, [animateDeletion, solves]);

  useEffect(() => {
    onDialog(Boolean(target));
  }, [target, onDialog, host]);

  useEffect(() => {
    const valid = new Set(solves.map((s) => s.id));
    setExpanded((ids) =>
      ids.every((id) => valid.has(id)) ? ids : ids.filter((id) => valid.has(id)),
    );
  }, [solves]);

  const close = () => {
    onDialog(false);
    setTarget(null);
  };

  if (host === null) return null;

  const content = (
    <section ref={historyRef} className="history" aria-labelledby="history-title">
      <div className="section-line">
        <div className="history-heading">
          <h2 id="history-title" tabIndex={-1}>
            Recent solves
          </h2>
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
          <span className="empty-subtext">
            Completed solve times will be recorded here
          </span>
        </div>
      ) : (
        <ol className="solve-list">
          {solves.slice(0, 20).map((s) => {
            const res = effectiveResult(s);
            const penaltyType =
              res.label === "DNF" ? "dnf" : res.added > 0 ? "plus2" : "none";
            return (
              <li key={s.id} className="solve-card" data-history-solve-id={s.id}>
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
                    <summary
                      className="solve-summary"
                      onClick={(e) => {
                        if (isPointerActivation(e)) {
                          queueMicrotask(() =>
                            focusTimerSurface(coordinator, "solo-timer"),
                          );
                        }
                      }}
                    >
                      View scramble
                    </summary>
                    <div className="solve-drawer">
                      <p className="solve-scramble-code">{s.scramble}</p>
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

      <Dialog
        open={Boolean(target)}
        onClose={close}
        ariaLabelledBy="confirm-title"
        returnFocusTo={() =>
          document.getElementById("history-title") ??
          document.getElementById("timer")
        }
        onRestoreFocus={(_origin, pointerBackdrop) => {
          const pointer = pointerCloseRef.current || pointerBackdrop;
          pointerCloseRef.current = false;
          if (pointer && !animateDeletion) {
            return focusTimerSurface(coordinator, "solo-timer");
          }
          return false;
        }}
      >
        <h2 id="confirm-title">
          {target === "all" ? "Clear session solves?" : "Delete solve?"}
        </h2>
        <p>
          {target === "all"
            ? `Delete all solves in ‘${activeSessionName ?? "Main Session"}’? This cannot be undone.`
            : "Delete this solve? This cannot be undone."}
        </p>
        <div className="dialog-actions">
          <button
            autoFocus
            onClick={(e) => {
              pointerCloseRef.current = isPointerActivation(e);
              close();
            }}
          >
            Cancel
          </button>
          <button
            className="danger-button"
            onClick={async (e) => {
              pointerCloseRef.current = isPointerActivation(e);
              const selected = target;
              // Take the first visible snapshot even if the drawer was closed
              // when the last solve was recorded.
              if (animateDeletion && historyRef.current) {
                positions.current = new Map(
                  [...historyRef.current.querySelectorAll<HTMLElement>("[data-history-solve-id]")]
                    .map((row) => [row.dataset.historySolveId!, row.offsetTop]),
                );
              }
              close();
              if (selected === "all") await clear();
              else if (selected) await remove(selected.id);
            }}
          >
            {target === "all" ? "Clear solves" : "Delete solve"}
          </button>
        </div>
      </Dialog>
    </section>
  );

  return host ? createPortal(content, host) : content;
}
