import { useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { Trash2, X } from "lucide-react";
import type { Solve } from "../data/solves";
import { formatTime } from "../core/timer";
import { effectiveResult, type Penalty } from "../core/penalties";
import {
  computeTimerSidebarStats,
  formatStatistic,
  type TimerHistoryRow,
} from "../core/statistics";
import { PenaltyControl } from "./PenaltyControl";
import { Dialog } from "./ui/Dialog";
import { useOptionalInputCoordinator } from "../input/InputProvider";
import { focusTimerSurface, isPointerActivation } from "../input/focus";

const INITIAL_VISIBLE_ROWS = 100;
const ROWS_INCREMENT = 100;

export function TimerSidebarPanel({
  solves,
  loading,
  locked,
  remove,
  clear,
  onDialog,
  setPenalty,
  activeSessionName,
  sessionControl,
}: {
  solves: Solve[];
  loading: boolean;
  locked: boolean;
  remove: (id: string) => Promise<void>;
  clear: () => Promise<void>;
  onDialog: (open: boolean) => void;
  setPenalty: (id: string, penalty: Penalty) => Promise<unknown>;
  activeSessionName?: string;
  sessionControl?: ReactNode;
}) {
  const [selectedSolveId, setSelectedSolveId] = useState<string | null>(null);
  const [confirmClear, setConfirmClear] = useState(false);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [visibleLimit, setVisibleLimit] = useState(INITIAL_VISIBLE_ROWS);
  const pointerCloseRef = useRef(false);
  const coordinator = useOptionalInputCoordinator();

  const { metrics, rows } = useMemo(
    () => computeTimerSidebarStats(solves),
    [solves],
  );

  const selectedRow: TimerHistoryRow | null = useMemo(
    () =>
      selectedSolveId
        ? (rows.find((r) => r.solve.id === selectedSolveId) ?? null)
        : null,
    [rows, selectedSolveId],
  );

  const anyDialogOpen = Boolean(
    selectedRow || confirmClear || confirmDeleteId,
  );

  useEffect(() => {
    onDialog(anyDialogOpen);
  }, [anyDialogOpen, onDialog]);

  useEffect(() => {
    if (selectedSolveId && !rows.some((r) => r.solve.id === selectedSolveId)) {
      setSelectedSolveId(null);
    }
    if (confirmDeleteId && !rows.some((r) => r.solve.id === confirmDeleteId)) {
      setConfirmDeleteId(null);
    }
  }, [rows, selectedSolveId, confirmDeleteId]);

  const visibleRows = rows.slice(0, visibleLimit);
  const hasMoreRows = rows.length > visibleLimit;

  const closeAllDialogs = () => {
    setSelectedSolveId(null);
    setConfirmClear(false);
    setConfirmDeleteId(null);
    onDialog(false);
  };

  return (
    <div className="timer-sidebar-panel history" data-testid="timer-sidebar-panel">
      {/* B. Sessions — fixed */}
      <div className="timer-sidebar-session">
        <div className="timer-sidebar-session-control">{sessionControl}</div>
        <button
          type="button"
          className="icon-button timer-sidebar-clear-btn"
          disabled={!solves.length || locked}
          onClick={() => setConfirmClear(true)}
          aria-label="Clear session solves"
          title="Clear session solves"
        >
          <Trash2 size={15} />
        </button>
      </div>

      {/* C. Current / Best statistics — fixed */}
      <div className="timer-sidebar-stats" aria-label="Session statistics">
        <table className="timer-stats-matrix">
          <thead>
            <tr>
              <th scope="col" className="sr-only">
                Metric
              </th>
              <th scope="col">Current</th>
              <th scope="col">Best</th>
            </tr>
          </thead>
          <tbody>
            <tr>
              <th scope="row">Time</th>
              <td data-testid="stat-current-time">
                {formatStatistic(metrics.latestTime)}
              </td>
              <td className="is-best-cell" data-testid="stat-best-time">
                {formatStatistic(metrics.pb)}
              </td>
            </tr>
            <tr>
              <th scope="row">Mo3</th>
              <td data-testid="stat-current-mo3">
                {formatStatistic(metrics.latestMo3)}
              </td>
              <td className="is-best-cell" data-testid="stat-best-mo3">
                {formatStatistic(metrics.bestMo3)}
              </td>
            </tr>
            <tr>
              <th scope="row">Ao5</th>
              <td data-testid="stat-current-ao5">
                {formatStatistic(metrics.latestAo5)}
              </td>
              <td className="is-best-cell" data-testid="stat-best-ao5">
                {formatStatistic(metrics.bestAo5)}
              </td>
            </tr>
            <tr>
              <th scope="row">Ao12</th>
              <td data-testid="stat-current-ao12">
                {formatStatistic(metrics.latestAo12)}
              </td>
              <td className="is-best-cell" data-testid="stat-best-ao12">
                {formatStatistic(metrics.bestAo12)}
              </td>
            </tr>
          </tbody>
        </table>
      </div>

      {/* D. Session solve count and overall mean — fixed */}
      <div className="timer-sidebar-summary" data-testid="timer-session-summary">
        <div className="timer-summary-row">
          <span className="timer-summary-label">Solves</span>
          <strong className="timer-summary-val" data-testid="stat-solve-count">
            {metrics.validCount}/{metrics.totalCount}
          </strong>
        </div>
        <div className="timer-summary-row">
          <span className="timer-summary-label">Mean</span>
          <strong className="timer-summary-val" data-testid="stat-session-mean">
            {formatStatistic(metrics.mean)}
          </strong>
        </div>
      </div>

      {/* E. Solve-history table — ONLY SCROLLABLE SIDEBAR REGION */}
      <div
        className="timer-sidebar-table-wrap"
        aria-labelledby="history-title"
        data-testid="timer-history-scroll"
      >
        <h2 id="history-title" className="sr-only" tabIndex={-1}>
          Solve history
        </h2>

        <div className="timer-history-header" aria-hidden="true">
          <span>#</span>
          <span>Time</span>
          <span>Ao5</span>
          <span>Ao12</span>
        </div>

        {loading ? (
          <div className="history-status">
            <p className="empty">Loading local history…</p>
          </div>
        ) : rows.length === 0 ? (
          <div className="history-status">
            <p className="empty">No solves yet</p>
            <span className="empty-subtext">
              Hold Space or press timer to record
            </span>
          </div>
        ) : (
          <ol
            className="solve-list timer-history-rows"
            aria-label="Solve history list"
          >
            {visibleRows.map((row) => {
              const s = row.solve;
              const res = effectiveResult(s);
              const penaltyType =
                res.label === "DNF" ? "dnf" : res.added > 0 ? "plus2" : "none";
              return (
                <li
                  key={s.id}
                  className={`timer-history-row ${row.isBestSingle ? "is-pb-row" : ""}`}
                >
                  <button
                    type="button"
                    className="timer-history-row-btn"
                    disabled={locked}
                    onClick={() => setSelectedSolveId(s.id)}
                    aria-label={`Solve ${row.index}: ${res.label}, Ao5 ${formatStatistic(row.ao5)}, Ao12 ${formatStatistic(row.ao12)}. Open details`}
                  >
                    <span className="col-num">{row.index}</span>
                    <strong
                      className={`col-time solve-time-text penalty-${penaltyType} ${row.isBestSingle ? "is-pb" : ""}`}
                    >
                      {res.label}
                    </strong>
                    <span
                      className={`col-ao5 ${row.isBestAo5 ? "is-best-avg" : ""}`}
                    >
                      {formatStatistic(row.ao5)}
                    </span>
                    <span
                      className={`col-ao12 ${row.isBestAo12 ? "is-best-avg" : ""}`}
                    >
                      {formatStatistic(row.ao12)}
                    </span>
                  </button>
                </li>
              );
            })}
            {hasMoreRows && (
              <li className="timer-history-more">
                <button
                  type="button"
                  className="text-button"
                  onClick={() =>
                    setVisibleLimit((limit) => limit + ROWS_INCREMENT)
                  }
                >
                  Show older solves ({rows.length - visibleLimit} remaining)
                </button>
              </li>
            )}
          </ol>
        )}
      </div>

      {/* Solve detail & penalty editor dialog */}
      <Dialog
        open={Boolean(selectedRow && !confirmDeleteId)}
        onClose={() => setSelectedSolveId(null)}
        ariaLabelledBy="solve-detail-title"
        className="solve-detail-dialog"
        returnFocusTo={() =>
          document.getElementById("history-title") ??
          document.getElementById("timer")
        }
        onRestoreFocus={(_origin, pointerBackdrop) => {
          const pointer = pointerCloseRef.current || pointerBackdrop;
          pointerCloseRef.current = false;
          if (pointer) {
            return focusTimerSurface(coordinator, "solo-timer");
          }
          return false;
        }}
      >
        {selectedRow && (
          <>
            <header className="solve-detail-header">
              <div>
                <h2 id="solve-detail-title">Solve #{selectedRow.index}</h2>
                <time
                  dateTime={new Date(
                    selectedRow.solve.completedAt,
                  ).toISOString()}
                  className="solve-detail-time"
                >
                  {new Date(selectedRow.solve.completedAt).toLocaleString()}
                </time>
              </div>
              <button
                type="button"
                autoFocus
                className="icon-button"
                aria-label="Close solve details"
                onClick={(e) => {
                  pointerCloseRef.current = isPointerActivation(e);
                  setSelectedSolveId(null);
                }}
              >
                <X size={18} />
              </button>
            </header>

            <div className="solve-detail-body">
              <div className="solve-detail-result-row">
                <strong
                  className={`solve-detail-value penalty-${
                    effectiveResult(selectedRow.solve).label === "DNF"
                      ? "dnf"
                      : effectiveResult(selectedRow.solve).added > 0
                        ? "plus2"
                        : "none"
                  }`}
                >
                  {effectiveResult(selectedRow.solve).label}
                </strong>
                <span className="solve-detail-meta">
                  Measured {formatTime(selectedRow.solve.duration)}
                  {selectedRow.solve.inspectionDuration !== undefined
                    ? ` · Inspection ${(Math.floor(selectedRow.solve.inspectionDuration) / 1000).toFixed(3)}s`
                    : ""}
                </span>
              </div>

              <div className="solve-detail-avgs">
                <span>Mo3: {formatStatistic(selectedRow.mo3)}</span>
                <span>Ao5: {formatStatistic(selectedRow.ao5)}</span>
                <span>Ao12: {formatStatistic(selectedRow.ao12)}</span>
              </div>

              <div className="solve-detail-scramble-block">
                <span className="solve-detail-label">Scramble</span>
                <p className="solve-scramble-code" data-testid="solve-detail-scramble">
                  {selectedRow.solve.scramble}
                </p>
              </div>

              <PenaltyControl
                solve={selectedRow.solve}
                locked={locked}
                change={setPenalty}
              />
            </div>

            <div className="dialog-actions">
              <button
                type="button"
                className="danger-button"
                disabled={locked}
                onClick={() => setConfirmDeleteId(selectedRow.solve.id)}
              >
                Delete solve
              </button>
              <button
                type="button"
                onClick={(e) => {
                  pointerCloseRef.current = isPointerActivation(e);
                  setSelectedSolveId(null);
                }}
              >
                Done
              </button>
            </div>
          </>
        )}
      </Dialog>

      {/* Delete solve / Clear history confirmation dialog */}
      <Dialog
        open={confirmClear || Boolean(confirmDeleteId)}
        onClose={closeAllDialogs}
        ariaLabelledBy="confirm-title"
        returnFocusTo={() =>
          document.getElementById("history-title") ??
          document.getElementById("timer")
        }
        onRestoreFocus={(_origin, pointerBackdrop) => {
          const pointer = pointerCloseRef.current || pointerBackdrop;
          pointerCloseRef.current = false;
          if (pointer) {
            return focusTimerSurface(coordinator, "solo-timer");
          }
          return false;
        }}
      >
        <h2 id="confirm-title">
          {confirmClear ? "Clear session solves?" : "Delete solve?"}
        </h2>
        <p>
          {confirmClear
            ? `Delete all solves in ‘${activeSessionName ?? "Main Session"}’? This cannot be undone.`
            : "Delete this solve? This cannot be undone."}
        </p>
        <div className="dialog-actions">
          <button
            type="button"
            autoFocus
            onClick={(e) => {
              pointerCloseRef.current = isPointerActivation(e);
              closeAllDialogs();
            }}
          >
            Cancel
          </button>
          <button
            type="button"
            className="danger-button"
            onClick={async (e) => {
              pointerCloseRef.current = isPointerActivation(e);
              const isAll = confirmClear;
              const delId = confirmDeleteId;
              closeAllDialogs();
              if (isAll) await clear();
              else if (delId) await remove(delId);
            }}
          >
            {confirmClear ? "Clear solves" : "Delete solve"}
          </button>
        </div>
      </Dialog>
    </div>
  );
}
