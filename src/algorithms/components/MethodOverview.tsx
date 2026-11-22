import { ArrowLeft } from "lucide-react";
import type { SolvingMethod } from "../types";

export interface StageNavOption {
  id: string;
  label: string;
  sublabel?: string;
}

export function MethodOverview({
  method,
  onBack,
  hideHeader = false,
  stages,
  activeStage,
  onSelectStage,
  stageAriaLabel,
}: {
  method: SolvingMethod;
  onBack: () => void;
  hideHeader?: boolean;
  stages?: readonly StageNavOption[];
  activeStage?: string;
  onSelectStage?: (stageId: string) => void;
  stageAriaLabel?: string;
}) {
  return (
    <>
      {!hideHeader ? (
        <nav className="method-workspace-header" aria-label="Method breadcrumb">
          <button type="button" className="text-button back-control" onClick={onBack}>
            <ArrowLeft size={16} /> All methods
          </button>
          <div className="method-title-meta method-intro">
            <div className="method-heading-row">
              <h1 id="method-workspace-title">{method.name}</h1>
              <h2 style={{ display: "none" }}>{method.name}</h2>
              <span className="method-category-pill">{method.category}</span>
            </div>
            {method.aliases.length > 0 && (
              <span className="method-aliases">
                Also known as {method.aliases.join(" · ")}
              </span>
            )}
            <p className="method-desc">{method.description}</p>
          </div>
        </nav>
      ) : (
        <nav className="method-workspace-header method-workspace-header--compact" aria-label="Method breadcrumb">
          <button type="button" className="text-button back-control" onClick={onBack}>
            <ArrowLeft size={16} /> All methods
          </button>
          <h1 id="method-workspace-title" className="sr-only">
            {method.name}
          </h1>
        </nav>
      )}

      {!hideHeader && stages && stages.length > 0 && onSelectStage && (
        <div
          className="stage-selector-bar"
          role={stageAriaLabel ? "toolbar" : undefined}
          aria-label={stageAriaLabel}
        >
          {stages.map((stage) => {
            const active = stage.id === activeStage;
            return (
              <button
                key={stage.id}
                type="button"
                className={`stage-nav-pill ${active ? "active" : ""}`}
                aria-pressed={active}
                onClick={() => onSelectStage(stage.id)}
              >
                {stage.label}
                {stage.sublabel && <span className="pill-sub">{stage.sublabel}</span>}
              </button>
            );
          })}
        </div>
      )}
    </>
  );
}
