import { ArrowLeft, Trophy } from "lucide-react";
import { getPuzzle } from "../../core/events";
import type { CompletedBattleRecord } from "../../data/battles";
import { getRecordedRoundDisplay } from "./battleDisplay";

export interface BattleStatsSummary {
  total: number;
  wins: number;
  losses: number;
  winRate: number;
  currentWinStreak: number;
  bestWinStreak: number;
}

export function BattleHistory({
  battleStats,
  battleHistory,
  selectedBattle,
  onSelectBattle,
}: {
  battleStats: BattleStatsSummary;
  battleHistory: readonly CompletedBattleRecord[];
  selectedBattle: CompletedBattleRecord | null;
  onSelectBattle: (matchId: string | null) => void;
}) {
  return (
    <div className="battle-history-view" data-testid="battle-history-view">
      <div className="battle-stats-strip">
        <div className="battle-stat-cell">
          <span className="battle-stat-label">Battles</span>
          <strong className="battle-stat-val tabular-nums" data-testid="battle-stat-total">
            {battleStats.total}
          </strong>
        </div>
        <div className="battle-stat-cell">
          <span className="battle-stat-label">Wins</span>
          <strong className="battle-stat-val tabular-nums" data-testid="battle-stat-wins">
            {battleStats.wins}
          </strong>
        </div>
        <div className="battle-stat-cell">
          <span className="battle-stat-label">Losses</span>
          <strong className="battle-stat-val tabular-nums" data-testid="battle-stat-losses">
            {battleStats.losses}
          </strong>
        </div>
        <div className="battle-stat-cell">
          <span className="battle-stat-label">Win Rate</span>
          <strong className="battle-stat-val tabular-nums">
            {battleStats.winRate}%
          </strong>
        </div>
        <div className="battle-stat-cell">
          <span className="battle-stat-label">Streak</span>
          <strong className="battle-stat-val tabular-nums">
            {battleStats.currentWinStreak}
          </strong>
        </div>
        <div className="battle-stat-cell">
          <span className="battle-stat-label">Best Streak</span>
          <strong className="battle-stat-val tabular-nums">
            {battleStats.bestWinStreak}
          </strong>
        </div>
      </div>

      {selectedBattle ? (
        <div className="battle-detail-panel" data-testid="battle-history-detail">
          <div className="battle-detail-top">
            <button
              type="button"
              className="battle-ghost-btn v3-back-btn"
              onClick={() => onSelectBattle(null)}
            >
              <ArrowLeft size={14} />
              <span>All Battles</span>
            </button>
            <span className={`battle-outcome-pill outcome-${selectedBattle.outcome}`}>
              {selectedBattle.outcome === "win"
                ? "Victory"
                : selectedBattle.outcome === "loss"
                  ? "Defeat"
                  : "Tie"}
            </span>
          </div>
          <div className="battle-detail-summary">
            <div>
              <h2>
                {selectedBattle.yourNickname} vs {selectedBattle.opponentNickname}
              </h2>
              <p>
                {getPuzzle(selectedBattle.eventId).name} ·{" "}
                {new Date(selectedBattle.completedAt).toLocaleString([], {
                  month: "short",
                  day: "numeric",
                  hour: "2-digit",
                  minute: "2-digit",
                })}
                {selectedBattle.forfeited ? " · Forfeit" : ""}
              </p>
            </div>
            <div className="battle-detail-score tabular-nums">
              {selectedBattle.yourScore} – {selectedBattle.opponentScore}
            </div>
          </div>
          <div className="battle-detail-rounds">
            {selectedBattle.rounds.map((r) => {
              const yours = getRecordedRoundDisplay(r.yourDurationMs, r.yourPenalty);
              const opp = getRecordedRoundDisplay(r.opponentDurationMs, r.opponentPenalty);
              return (
                <div key={r.roundId} className="battle-detail-round-row">
                  <div className="battle-detail-round-head">
                    <span className="battle-round-num">Round {r.roundNumber}</span>
                    <span className="battle-round-win-tag">
                      {r.winner === "tie"
                        ? "Tie"
                        : r.winner === "you"
                          ? "Won"
                          : "Lost"}
                    </span>
                  </div>
                  <div className="battle-detail-round-times">
                    <span className={`tabular-nums ${yours.penaltyClass}`}>
                      You: <strong>{yours.label}</strong>
                    </span>
                    <span className={`tabular-nums ${opp.penaltyClass}`}>
                      {selectedBattle.opponentNickname}: <strong>{opp.label}</strong>
                    </span>
                  </div>
                  <p className="battle-detail-round-scramble">{r.scramble}</p>
                </div>
              );
            })}
          </div>
        </div>
      ) : battleHistory.length === 0 ? (
        <div className="battle-empty-history">
          <Trophy size={24} strokeWidth={1.5} aria-hidden="true" />
          <h2>No completed battles yet</h2>
          <p>
            Finish a Best-of-Five battle to record your win/loss stats and round-by-round times.
          </p>
        </div>
      ) : (
        <div className="battle-history-list" data-testid="battle-history-list">
          {battleHistory.map((item) => {
            const puzzle = getPuzzle(item.eventId);
            return (
              <button
                key={item.matchId}
                type="button"
                className="battle-history-row"
                onClick={() => onSelectBattle(item.matchId)}
                data-testid="battle-history-item"
              >
                <div className="battle-history-left">
                  <span className={`battle-outcome-pill outcome-${item.outcome}`}>
                    {item.outcome === "win"
                      ? "Won"
                      : item.outcome === "loss"
                        ? "Lost"
                        : "Tie"}
                  </span>
                  <div className="battle-history-meta">
                    <strong>vs {item.opponentNickname}</strong>
                    <span>
                      {puzzle.name} ·{" "}
                      {new Date(item.completedAt).toLocaleDateString([], {
                        month: "short",
                        day: "numeric",
                      })}
                    </span>
                  </div>
                </div>
                <div className="battle-history-score tabular-nums">
                  {item.yourScore} – {item.opponentScore}
                </div>
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
}
