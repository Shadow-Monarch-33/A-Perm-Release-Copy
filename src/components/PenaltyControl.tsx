import { effectiveResult, type Penalty } from "../core/penalties";
import type { Solve } from "../data/solves";
export function PenaltyControl({
  solve,
  locked,
  change,
  compact = false,
}: {
  solve: Solve;
  locked: boolean;
  change: (id: string, penalty: Penalty) => Promise<void>;
  compact?: boolean;
}) {
  return (
    <div className={`penalty-control ${compact ? "compact" : ""}`}>
      <label htmlFor={`penalty-${compact ? "quick-" : ""}${solve.id}`}>
        {compact ? "Last solve" : "Manual penalty"}
        {compact && <strong>{effectiveResult(solve).label}</strong>}
      </label>
      <select
        id={`penalty-${compact ? "quick-" : ""}${solve.id}`}
        aria-label={
          compact
            ? "Last solve manual penalty"
            : `Manual penalty for solve ${new Date(solve.completedAt).toLocaleTimeString()}`
        }
        disabled={locked}
        value={solve.manualPenalty ?? "none"}
        onChange={(e) => void change(solve.id, e.target.value as Penalty)}
      >
        <option value="none">OK</option>
        <option value="+2">+2</option>
        <option value="dnf">DNF</option>
      </select>
      {solve.inspectionPenalty && solve.inspectionPenalty !== "none" && (
        <span className="penalty-note">
          Inspection {solve.inspectionPenalty === "dnf" ? "DNF" : "+2"} retained
          {compact ? "" : ". Manual +2 is additional."}
        </span>
      )}
    </div>
  );
}
