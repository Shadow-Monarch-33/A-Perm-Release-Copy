import type { PendingEventId } from "../../core/events";
import { useMemo, useRef, useState } from "react";
import {
  Check,
  Copy,
  Eye,
  EyeOff,
  History as HistoryIcon,
  Keyboard,
  RefreshCw,
  SlidersHorizontal,
} from "lucide-react";
import { getPuzzle, type EventId } from "../../core/events";
import type { Penalty } from "../../core/penalties";
import { getActiveScrambleProvenance } from "../../core/scramble";
import { formatStatistic, statistics } from "../../core/statistics";
import type { Preferences } from "../../data/preferences";
import type { SolvingSession } from "../../data/sessions";
import type { Solve } from "../../data/solves";
import type { PublicationSyncStatus } from "../../community/usePublicationSync";
import { useOptionalInputCoordinator } from "../../input/InputProvider";
import { focusTimerSurface, isPointerActivation } from "../../input/focus";
import { PuzzleSelector } from "../../components/PuzzleSelector";
import { SessionSelector } from "../../components/SessionSelector";
import { OfficialScrambleModal } from "../../components/OfficialScrambleModal";
import { SolveStage } from "./SolveStage";
import { HistoryDrawer } from "./HistoryDrawer";
import "./square1Solve.css";
import "./mobileScramble.css";

// Short phrases keep the reading position easy to recover on a narrow screen.
function ScramblePhrases({ scramble }: { scramble: string }) {
  return scramble.split(/((?:\S+[ \t]+){3}\S+)/g).map((text, index) =>
    index % 2 ? <span className="v3-scramble-phrase" key={index}>{text}</span> : text,
  );
}

export function SolveView({
  visible,
  currentEvent,
  scramble,
  loading,
  error,
  locked,
  enabled,
  preferences,
  sessionSolves,
  allSolves,
  historyLoading,
  sessions,
  activeSessionId,
  activeSessionName,
  completedSolveId,
  penaltySolve,
  publicationStatus,
  onEventChange,
  onSpecialEventChange,
  onKeyboardMode,
  onRefreshScramble,
  onActiveChange,
  onComplete,
  onSelectPenalty,
  onSetHistoryPenalty,
  onRemoveSolve,
  onClearSession,
  onSelectSession,
  onCreateSession,
  onRenameSession,
  onArchiveSession,
  onRestoreSession,
  onDeleteSession,
  onRetryPublication,
  onDismissPublication,
  onSessionOpenChange,
  onOptionsOpenChange,
  onDrawerOpenChange,
  onNestedHistoryDialog,
  reloadRecovery,
  onDismissRecovery,
  errorBanner,
  unsavedSolve,
  onRetrySave,
  retryDisabled,
}: {
  visible: boolean;
  currentEvent: EventId;
  scramble: string;
  loading: boolean;
  error: boolean;
  locked: boolean;
  enabled: boolean;
  preferences: Preferences;
  sessionSolves: Solve[];
  allSolves?: Solve[];
  historyLoading: boolean;
  sessions: SolvingSession[];
  activeSessionId: string;
  activeSessionName?: string;
  completedSolveId: string | null;
  penaltySolve?: Solve;
  publicationStatus: PublicationSyncStatus;
  onEventChange: (eventId: EventId) => void;
  onSpecialEventChange: (eventId: PendingEventId) => void;
  onKeyboardMode: () => void;
  onRefreshScramble: () => void;
  onActiveChange: (active: boolean) => void;
  onComplete: (
    duration: number,
    scramble: string,
    penalty: Penalty,
    inspectionDuration?: number,
    manualPenalty?: Penalty,
  ) => void;
  onSelectPenalty: (solve: Solve, value: Penalty, pointerTriggered: boolean) => void;
  onSetHistoryPenalty: (id: string, penalty: Penalty) => Promise<boolean>;
  onRemoveSolve: (id: string) => Promise<void>;
  onClearSession: () => Promise<void>;
  onSelectSession: (id: string) => void;
  onCreateSession: (name: string) => void;
  onRenameSession: (id: string, name: string) => void;
  onArchiveSession: (id: string) => void;
  onRestoreSession: (id: string) => void;
  onDeleteSession: (id: string) => Promise<void>;
  onRetryPublication: () => void;
  onDismissPublication: () => void;
  onSessionOpenChange: (open: boolean) => void;
  onOptionsOpenChange: (open: boolean) => void;
  onDrawerOpenChange: (open: boolean) => void;
  onNestedHistoryDialog: (open: boolean) => void;
  reloadRecovery: { wallSeconds: number; eventId: EventId } | null;
  onDismissRecovery: () => void;
  errorBanner: string;
  unsavedSolve?: Solve | null;
  onRetrySave?: () => void;
  retryDisabled?: boolean;
}) {
  const [copied, setCopied] = useState(false);
  const [drawerOpen, setDrawerOpen] = useState(false);
  const historyOpenedWithPointer = useRef(false);
  const [optionsOpen, setOptionsOpen] = useState(false);
  const [mobilePreviewOpen, setMobilePreviewOpen] = useState(false);
  const coordinator = useOptionalInputCoordinator();

  const puzzle = getPuzzle(currentEvent);
  const provenance = getActiveScrambleProvenance(currentEvent);
  const isSquare1 = currentEvent === "sq1";
  const isLongScramble = !isSquare1 && (
    currentEvent === "minx" ||
    currentEvent === "666" ||
    currentEvent === "777" ||
    scramble.length > 64
  );

  const stats = useMemo(() => statistics(sessionSolves), [sessionSolves]);

  function setDrawer(next: boolean) {
    setDrawerOpen(next);
    onDrawerOpenChange(next);
  }

  function openHistory(event: { detail: number }) {
    historyOpenedWithPointer.current = isPointerActivation(event);
    setDrawer(true);
  }

  function setOptions(next: boolean) {
    setOptionsOpen(next);
    onOptionsOpenChange(next);
  }

  function focusSolveTimer() {
    return focusTimerSurface(coordinator, "solo-timer");
  }

  function focusAfterPointerClick(event: { detail: number }) {
    if (isPointerActivation(event)) {
      queueMicrotask(focusSolveTimer);
    }
  }

  async function copyScramble() {
    try {
      await navigator.clipboard.writeText(scramble);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1600);
    } catch {
      // Clipboard blocked
    }
  }

  return (
    <section
      className="v3-solve-page"
      data-screen="timer"
      hidden={!visible}
    >
      {/* Top quiet utility strip */}
      <div className="v3-solve-context v3-context-strip" data-testid="v3-solve-context">
        <div className="v3-solve-context-left">
          <PuzzleSelector
            compact
            currentEvent={currentEvent}
            onSelect={onEventChange}
            onSelectSpecial={onSpecialEventChange}
            onPointerSelect={focusSolveTimer}
            disabled={locked}
          />
          <SessionSelector
            compact
            currentEvent={currentEvent}
            sessions={sessions}
            activeSessionId={activeSessionId}
            solves={allSolves ?? sessionSolves}
            disabled={locked}
            onSelect={onSelectSession}
            onCreate={onCreateSession}
            onRename={onRenameSession}
            onArchive={onArchiveSession}
            onRestore={onRestoreSession}
            onDelete={onDeleteSession}
            onOpenChange={onSessionOpenChange}
          />
          <button
            type="button"
            className="v3-pill-btn"
            aria-label="Scramble options"
            disabled={locked}
            onClick={() => setOptions(true)}
          >
            <SlidersHorizontal size={14} />
            <span className="v3-hide-narrow">
              {provenance.isOfficial ? "Imported" : puzzle.officialWca ? "WCA" : "Scrambles"}
            </span>
          </button>
        </div>

        <div className="v3-solve-context-right">
          <button type="button" className="v3-pill-btn" aria-label="Keyboard Cube" title="Keyboard Cube"
            disabled={locked} onClick={onKeyboardMode}>
            <Keyboard size={15} aria-hidden="true" />
            <span className="v3-hide-narrow">Keyboard</span>
          </button>
          <button
            type="button"
            className="v3-pill-btn v3-mobile-preview-btn"
            disabled={locked}
            aria-expanded={mobilePreviewOpen}
            aria-label={mobilePreviewOpen ? "Hide cube preview" : "Show cube preview"}
            onClick={(event) => {
              setMobilePreviewOpen((v) => !v);
              focusAfterPointerClick(event);
            }}
          >
            {mobilePreviewOpen ? <EyeOff size={14} /> : <Eye size={14} />}
            <span>Cube</span>
          </button>
          <button
            type="button"
            className="v3-pill-btn v3-history-trigger-btn"
            disabled={locked}
            aria-label={`Solve History (${sessionSolves.length} solves)`}
            aria-haspopup="dialog"
            aria-expanded={drawerOpen}
            data-testid="v3-open-history-btn"
            onClick={openHistory}
          >
            <HistoryIcon size={15} aria-hidden="true" />
            <span className="v3-history-trigger-label">Solve History</span>
            <span className="v3-history-count-badge v3-mono">
              {sessionSolves.length}
            </span>
          </button>
        </div>
      </div>

      {/* Center workspace: Scramble + Timer + Living Cube */}
      <div className="v3-solve-workspace" data-testid="v3-solve-workspace">
        <section className={`v3-scramble-hero${isSquare1 ? " is-square1" : ""}`} aria-label="Current scramble">
          <div
            className={`v3-scramble-text v3-mono${isLongScramble ? " long-scramble" : ""}`}
            data-testid="v3-scramble-text"
          >
            {error
              ? "Could not generate a scramble."
              : loading
                ? "Generating scramble…"
                : isSquare1
                  ? scramble.split(/(\(\s*-?\d+\s*,\s*-?\d+\s*\)(?:[ \t]*\/)?)/g).map((chunk, i) =>
                    i % 2 ? <span className="square1-move" key={i}>{chunk}</span> : chunk,
                  )
                  : isLongScramble ? scramble : <ScramblePhrases scramble={scramble} />}
          </div>
          <div className="v3-scramble-actions">
            <button
              type="button"
              className="v3-icon-btn"
              disabled={!scramble || loading || error || locked}
              aria-label={copied ? "Scramble copied" : "Copy scramble"}
              onClick={(event) => {
                void copyScramble();
                focusAfterPointerClick(event);
              }}
            >
              {copied ? <Check size={15} /> : <Copy size={15} />}
            </button>
            <button
              type="button"
              className="v3-icon-btn"
              disabled={loading || locked}
              aria-label="New scramble"
              onClick={(e) => {
                onRefreshScramble();
                focusAfterPointerClick(e);
              }}
            >
              <RefreshCw size={15} />
            </button>
          </div>
        </section>

        <SolveStage
          eventId={currentEvent}
          scramble={scramble}
          previewPending={loading || Boolean(error)}
          enabled={enabled}
          visible={visible}
          preferences={preferences}
          onActive={onActiveChange}
          complete={onComplete}
          lastSolve={
            sessionSolves.find((s) => s.id === completedSolveId) ??
            (unsavedSolve?.id === completedSolveId ? unsavedSolve : undefined)
          }
          penaltySolve={penaltySolve}
          penaltyLocked={locked}
          onSelectPenalty={onSelectPenalty}
          sessionSolves={sessionSolves}
          publicationStatus={publicationStatus}
          onRetryPublication={onRetryPublication}
          onDismissPublication={onDismissPublication}
          mobilePreviewOpen={mobilePreviewOpen}
          onPreviewControlClick={focusAfterPointerClick}
          footerSlot={
            <button
              type="button"
              className="v3-baseline-strip"
              disabled={locked}
              onClick={openHistory}
              aria-haspopup="dialog"
              aria-expanded={drawerOpen}
              data-testid="v3-baseline-strip"
              aria-label="Session personal best, Ao5, and Ao12. Open solve history."
            >
              <span>
                Session PB <strong className="v3-mono">{formatStatistic(stats.pb)}</strong>
              </span>
              <span className="v3-dot" aria-hidden="true">
                ·
              </span>
              <span>
                Ao5 <strong className="v3-mono">{formatStatistic(stats.ao5)}</strong>
              </span>
              <span className="v3-dot" aria-hidden="true">
                ·
              </span>
              <span>
                Ao12 <strong className="v3-mono">{formatStatistic(stats.ao12)}</strong>
              </span>
            </button>
          }
        />
      </div>

      {errorBanner && (
        <div role="alert" className="error-banner">
          {errorBanner}
          {unsavedSolve && onRetrySave && (
            <button disabled={retryDisabled} onClick={onRetrySave}>
              Retry saving solve
            </button>
          )}
        </div>
      )}

      {reloadRecovery && !errorBanner && (
        <div role="status" className="error-banner recovery-banner">
          <span>
            Previous solve interrupted by reload (~
            {reloadRecovery.wallSeconds.toFixed(1)}s). Not saved.
          </span>
          <button type="button" onClick={onDismissRecovery}>
            Dismiss
          </button>
        </div>
      )}

      <HistoryDrawer
        open={drawerOpen}
        onClose={() => setDrawer(false)}
        onRestoreFocus={(pointerDismissal) => {
          // A pointer visit is a detour from timing; keyboard dialogs keep their normal focus return.
          const pointer = pointerDismissal || historyOpenedWithPointer.current;
          historyOpenedWithPointer.current = false;
          return visible && pointer && focusSolveTimer();
        }}
        solves={sessionSolves}
        loading={historyLoading}
        locked={locked}
        activeSessionName={activeSessionName}
        onRemove={onRemoveSolve}
        onClear={onClearSession}
        onSetPenalty={onSetHistoryPenalty}
        onNestedDialog={onNestedHistoryDialog}
      />

      <OfficialScrambleModal
        currentEvent={currentEvent}
        isOpen={optionsOpen}
        onClose={() => {
          setOptions(false);
          queueMicrotask(focusSolveTimer);
        }}
        onQueueUpdated={onRefreshScramble}
      />
    </section>
  );
}
