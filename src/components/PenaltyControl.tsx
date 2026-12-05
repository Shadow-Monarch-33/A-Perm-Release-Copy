import { ChoiceOption, ChoiceSelect } from "./ui/ChoiceSelect";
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
      <ChoiceSelect
        id={`penalty-${solve.id}`}
        className={`penalty-select penalty-${solve.manualPenalty ?? "none"}`}
        aria-label={`Manual penalty for solve ${new Date(solve.completedAt).toLocaleTimeString()}`}
        disabled={locked}
        value={solve.manualPenalty ?? "none"}
        onValueChange={(value) => void change(solve.id, value as Penalty)}
      >
        <ChoiceOption value="none">OK</ChoiceOption>
        <ChoiceOption value="+2">+2</ChoiceOption>
        <ChoiceOption value="dnf">DNF</ChoiceOption>
      </ChoiceSelect>
      {solve.inspectionPenalty && solve.inspectionPenalty !== "none" && (
        <span className="penalty-note">
          Inspection {solve.inspectionPenalty === "dnf" ? "DNF" : "+2"} retained. Manual +2 is additional.
        </span>
      )}
    </div>
  );
}
