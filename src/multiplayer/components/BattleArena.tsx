import { Check, Copy, Eye, EyeOff } from "lucide-react";
import type { PuzzleDefinition } from "../../core/events";
import type { Penalty } from "../../core/penalties";
import type { Preferences } from "../../data/preferences";
import type { UseTimerOptions } from "../../hooks/useTimer";
import { ScrambleDisplay } from "../../components/ScrambleDisplay";
import { ScramblePreview } from "../../components/ScramblePreview";
import { RaceTimer, type PendingBattleSolve } from "../RaceTimer";
import type {
  PublicPlayer,
  PublicRoomState,
  PublicRound,
  RoundSubmission,
} from "../types";
import { getOpponentActivityText } from "./battleDisplay";

export function BattleArena({
  currentRound,
  roomState,
  puzzle,
  copiedScramble,
  showMobilePreview,
  onToggleMobilePreview,
  onCopyScramble,
  opponent,
  submittedIds,
  finalizedIds,
  timerActive,
  immersionDismissed,
  isVisible,
  isActiveRace,
  preferences,
  activePendingSolve,
  yourSubmission,
  youId,
  inspectionDnfNotice,
  activeRestoreAttempt,
  onActiveChange,
  onActivityChange,
  onAttemptStart,
  onSolveStopped,
  onSelectFinalPenalty,
  onEscapePress,
}: {
  currentRound: PublicRound;
  roomState: PublicRoomState;
  puzzle: PuzzleDefinition;
  copiedScramble: boolean;
  showMobilePreview: boolean;
  onToggleMobilePreview: () => void;
  onCopyScramble: (scramble: string) => void;
  opponent: PublicPlayer | undefined;
  submittedIds: string[];
  finalizedIds: string[];
  timerActive: boolean;
  immersionDismissed: boolean;
  isVisible: boolean;
  isActiveRace: boolean;
  preferences: Preferences;
  activePendingSolve?: PendingBattleSolve;
  yourSubmission?: RoundSubmission;
  youId: string;
  inspectionDnfNotice?: boolean;
  activeRestoreAttempt?: UseTimerOptions["restoreAttempt"];
  onActiveChange: (active: boolean) => void;
  onActivityChange?: (activity: "scrambling" | "inspecting" | "solving") => void;
  onAttemptStart?: (
    phase: "inspecting" | "running",
    wallStartMs: number,
    inspectionPenalty: Penalty,
  ) => void;
  onSolveStopped: (durationMs: number, inspectionPenalty: Penalty) => void;
  onSelectFinalPenalty: (penalty: Penalty) => void;
  onEscapePress?: () => void;
}) {
  return (
    <div className="battle-race-stage" data-testid="mp-solving-stage">
      <div className="battle-scramble-header">
        <div className="battle-scramble-main">
          <ScrambleDisplay
            value={currentRound.scramble}
            eventId={roomState.eventId}
            variant="battle"
            textTestId="mp-scramble-text"
            headerLeft={
              <span className="battle-round-tag">
                Round {currentRound.roundNumber} · {puzzle.name}
              </span>
            }
            actions={
              <div className="battle-scramble-actions">
                <button
                  type="button"
                  className="battle-icon-btn"
                  onClick={() => onCopyScramble(currentRound.scramble)}
                  aria-label={copiedScramble ? "Scramble copied" : "Copy scramble"}
                >
                  {copiedScramble ? <Check size={13} /> : <Copy size={13} />}
                  <span>{copiedScramble ? "Copied" : "Copy"}</span>
                </button>
                <button
                  type="button"
                  className="battle-icon-btn battle-preview-toggle"
                  onClick={onToggleMobilePreview}
                  aria-expanded={showMobilePreview}
                >
                  {showMobilePreview ? <EyeOff size={13} /> : <Eye size={13} />}
                  <span>Preview</span>
                </button>
              </div>
            }
          />
        </div>

        <div
          className={`battle-compact-preview ${showMobilePreview ? "open" : ""}`}
          data-testid="battle-compact-preview"
        >
          <ScramblePreview
            scramble={currentRound.scramble}
            eventId={roomState.eventId}
            whiteTop
          />
        </div>
      </div>

      <div className="battle-opponent-bar">
        <span>Opponent</span>
        <strong data-testid="mp-live-opponent-status">
          {getOpponentActivityText(
            opponent,
            roomState.phase,
            submittedIds,
            finalizedIds,
          )}
        </strong>
      </div>

      {timerActive && immersionDismissed && (
        <div className="battle-banner battle-banner-warning" role="status">
          <span>Attempt in progress — stop your timer to record your result.</span>
        </div>
      )}

      <RaceTimer
        key={currentRound.roundId}
        scramble={currentRound.scramble}
        roundId={currentRound.roundId}
        enabled={isVisible && isActiveRace}
        visible={isVisible}
        mode="battle"
        allowImmersion={!immersionDismissed}
        preferences={preferences}
        pendingSolve={activePendingSolve}
        submittedResult={yourSubmission}
        serverSubmitted={
          submittedIds.includes(youId) || finalizedIds.includes(youId)
        }
        inspectionDnfNotice={inspectionDnfNotice}
        restoreAttempt={activeRestoreAttempt}
        onActiveChange={onActiveChange}
        onActivityChange={onActivityChange}
        onAttemptStart={onAttemptStart}
        onSolveStopped={onSolveStopped}
        onSelectFinalPenalty={onSelectFinalPenalty}
        onEscapePress={onEscapePress}
      />
    </div>
  );
}
