import { type Penalty } from "../core/penalties";
import type { Solve } from "../data/solves";
export function PenaltyControl({ solve, locked, change }: {
  solve: Solve;
  locked: boolean;
  change: (id: string, penalty: Penalty) => Promise<unknown>;
}) {
  return (
    <div className="penalty-control">
      <label htmlFor={`penalty-${solve.id}`}>Manual penalty</label>
      <select
        id={`penalty-${solve.id}`}
        className={`penalty-select penalty-${solve.manualPenalty ?? "none"}`}
        aria-label={`Manual penalty for solve ${new Date(solve.completedAt).toLocaleTimeString()}`}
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
          Inspection {solve.inspectionPenalty === "dnf" ? "DNF" : "+2"} retained. Manual +2 is additional.
        </span>
      )}
    </div>
  );
}
