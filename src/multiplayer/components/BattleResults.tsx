import { RefreshCw, Trophy } from "lucide-react";
import type { PastRoundRecord, PublicPlayer, PublicRoomState } from "../types";
import { getSubmissionDisplay } from "./battleDisplay";

export function BattleResults({
  roomState,
  youId,
  you,
  opponent,
  allRoundsForMatch,
  onApproveRematch,
}: {
  roomState: PublicRoomState;
  youId: string;
  you: PublicPlayer | undefined;
  opponent: PublicPlayer | undefined;
  allRoundsForMatch: readonly PastRoundRecord[];
  onApproveRematch: () => void;
}) {
  return (
    <>
      {roomState.phase === "match_complete" && (
        <div
          className="battle-stage battle-complete-stage"
          data-testid="mp-match-complete-stage"
        >
          <div className="battle-trophy-row">
            <Trophy size={26} strokeWidth={1.75} aria-hidden="true" />
            <div>
              <h2>
                {roomState.matchWinnerId === youId
                  ? "Battle Victory"
                  : `${opponent?.nickname ?? "Opponent"} Wins the Battle`}
              </h2>
              <p>
                Final Score: {you?.score ?? 0} – {opponent?.score ?? 0} (Best of 5)
              </p>
            </div>
          </div>

          <div className="battle-stage-actions">
            <button
              type="button"
              className="battle-primary-btn"
              disabled={Boolean(you?.rematchApproved)}
              onClick={onApproveRematch}
              data-testid="mp-rematch-btn"
            >
              <RefreshCw size={14} />
              <span>
                {you?.rematchApproved ? "Rematch Requested" : "Play Again"}
              </span>
            </button>
            <span className="battle-waiting-note" data-testid="mp-rematch-status">
              {you?.rematchApproved && !opponent?.rematchApproved
                ? `Waiting for ${opponent?.nickname ?? "opponent"} to accept…`
                : !you?.rematchApproved && opponent?.rematchApproved
                  ? `${opponent.nickname} wants to play again!`
                  : "Both players must accept to start a rematch."}
            </span>
          </div>
        </div>
      )}

      {allRoundsForMatch.length > 0 && (
        <div className="battle-rounds-summary" data-testid="mp-battle-rounds">
          <div className="battle-rounds-header">
            <h3>Battle Rounds</h3>
            <span className="battle-rounds-count tabular-nums">
              {allRoundsForMatch.length}{" "}
              {allRoundsForMatch.length === 1 ? "round" : "rounds"}
            </span>
          </div>
          <div
            className="battle-rounds-table"
            role="table"
            aria-label="Battle rounds"
          >
            {allRoundsForMatch.map((round) => {
              const yours = getSubmissionDisplay(round, youId);
              const opp = opponent
                ? getSubmissionDisplay(round, opponent.id)
                : { label: "—", penaltyClass: "" };
              const youWon = !round.isTie && round.winnerId === youId;
              const oppWon =
                !round.isTie &&
                Boolean(opponent) &&
                round.winnerId === opponent?.id;
              const outcomeText = round.isTie ? "Tie" : youWon ? "Won" : "Lost";
              const outcomeClass = round.isTie
                ? "tie"
                : youWon
                  ? "won"
                  : "lost";
              return (
                <div
                  key={round.roundId}
                  className="battle-round-row"
                  role="row"
                  data-testid={`mp-round-row-${round.roundNumber}`}
                >
                  <span className="battle-round-num" role="cell">
                    R{round.roundNumber}
                  </span>
                  <div
                    className={`battle-round-cell ${youWon ? "is-winner" : ""}`}
                    role="cell"
                  >
                    <span className="battle-round-player">
                      {you?.nickname ?? "You"}
                    </span>
                    <strong
                      className={`battle-round-time tabular-nums ${yours.penaltyClass}`}
                    >
                      {yours.label}
                    </strong>
                  </div>
                  <div
                    className={`battle-round-cell ${oppWon ? "is-winner" : ""}`}
                    role="cell"
                  >
                    <span className="battle-round-player">
                      {opponent?.nickname ?? "Opponent"}
                    </span>
                    <strong
                      className={`battle-round-time tabular-nums ${opp.penaltyClass}`}
                    >
                      {opp.label}
                    </strong>
                  </div>
                  <span
                    className={`battle-round-win-tag outcome-${outcomeClass}`}
                    role="cell"
                  >
                    {outcomeText}
                  </span>
                </div>
              );
            })}
          </div>
        </div>
      )}
    </>
  );
}
