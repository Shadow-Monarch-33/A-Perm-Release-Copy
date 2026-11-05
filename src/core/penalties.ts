import { formatTime } from "./timer";
export type Penalty = "none" | "+2" | "dnf";
export const isPenalty = (value: unknown): value is Penalty =>
  value === "none" || value === "+2" || value === "dnf";
export function inspectionPenalty(elapsed: number): Penalty {
  return elapsed >= 17000 ? "dnf" : elapsed >= 15000 ? "+2" : "none";
}
export function effectiveResult(solve: {
  duration: number;
  inspectionPenalty?: Penalty;
  manualPenalty?: Penalty;
}) {
  const penalties = [solve.inspectionPenalty, solve.manualPenalty];
  if (penalties.includes("dnf"))
    return { duration: null, label: "DNF", added: 0 };
  const added = penalties.filter((p) => p === "+2").length * 2000;
  const duration = solve.duration + added;
  return { duration, label: formatTime(duration) + (added ? "+" : ""), added };
}
