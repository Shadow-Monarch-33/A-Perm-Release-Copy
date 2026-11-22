import { effectiveResult, type Penalty } from "../../core/penalties";
import { formatTime } from "../../core/timer";

export interface ResultValueProps {
  duration: number;
  inspectionPenalty?: Penalty;
  manualPenalty?: Penalty;
  className?: string;
}

export function ResultValue({
  duration,
  inspectionPenalty = "none",
  manualPenalty = "none",
  className = "",
}: ResultValueProps) {
  const result = effectiveResult({
    duration,
    inspectionPenalty,
    manualPenalty,
  });

  if (result.duration === null) {
    return (
      <span
        className={`ui-result-value ui-result-dnf ${className}`.trim()}
        aria-label="DNF"
      >
        <span>DNF</span>
        <span className="ui-result-badge">DNF</span>
      </span>
    );
  }

  const formatted = formatTime(result.duration);
  if (result.added > 0) {
    return (
      <span
        className={`ui-result-value ui-result-plus2 ${className}`.trim()}
        aria-label={`${formatted} plus ${result.added} penalty`}
      >
        <span>{formatted}+</span>
        <span className="ui-result-badge">+{result.added}</span>
      </span>
    );
  }

  return (
    <span className={`ui-result-value ${className}`.trim()}>{formatted}</span>
  );
}
