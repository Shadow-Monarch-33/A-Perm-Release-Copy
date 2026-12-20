import { ChoiceOption, ChoiceSelect } from "../../components/ui/ChoiceSelect";
import { Users } from "lucide-react";
import { BATTLE_EVENT_IDS, PUZZLES, type EventId } from "../../core/events";
import type { PublicRoomState } from "../types";

export function BattleLobby({
  roomState,
  isHost,
  canStart,
  starting,
  onSetEvent,
  onStartMatch,
}: {
  roomState: PublicRoomState;
  isHost: boolean;
  canStart: boolean;
  starting: boolean;
  onSetEvent: (eventId: EventId) => void;
  onStartMatch: () => void;
}) {
  return (
    <div className="battle-stage battle-lobby-stage" data-testid="mp-lobby-stage">
      <div className="battle-lobby-info">
        <Users size={22} strokeWidth={1.6} aria-hidden="true" />
        <div>
          <h2>
            {roomState.players.length < 2
              ? "Waiting for Opponent"
              : "Ready to Battle"}
          </h2>
          <p>
            {roomState.players.length < 2
              ? `Share battle code ${roomState.roomCode} or copy the invite link.`
              : isHost
                ? "Choose the puzzle and start when you are both ready."
                : "Host will start the battle shortly."}
          </p>
        </div>
      </div>

      <div className="battle-lobby-controls">
        <label className="battle-field">
          <span className="battle-field-label">Puzzle</span>
          <ChoiceSelect
            aria-label="Lobby puzzle"
            className="battle-select"
            value={roomState.eventId}
            disabled={!isHost}
            onValueChange={(value) => onSetEvent(value as EventId)}
            data-testid="mp-lobby-event"
          >
            {PUZZLES.filter((p) => BATTLE_EVENT_IDS.includes(p.id)).map((p) => (
              <ChoiceOption key={p.id} value={p.id}>
                {p.name}
              </ChoiceOption>
            ))}
          </ChoiceSelect>
        </label>

        {isHost && (
          <button
            type="button"
            className="battle-primary-btn"
            disabled={!canStart || starting}
            onClick={onStartMatch}
            data-testid="mp-start-match-btn"
          >
            {starting ? "Starting…" : "Start Battle"}
          </button>
        )}
      </div>
    </div>
  );
}
