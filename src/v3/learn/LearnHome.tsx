import { useState, type CSSProperties } from "react";
import { ArrowRight, ChevronDown, Play } from "lucide-react";
import { methods } from "../../algorithms/data/methods";
import { TactileCube3D } from "../cube/TactileCube3D";
import type { StagePresetId } from "../cube/stagePresets";
import { METHOD_WORKSHOPS } from "./methodWorkshops";
import type { QUICK_CASE_SETS } from "./quickCaseSets";
import "./learnHome.css";

const CORE_METHODS = [
  { id: "cfop", title: "CFOP", preset: "cfop-f2l", summary: "Build a cross and F2L pairs, then finish with OLL and PLL.", stages: ["Cross", "F2L", "OLL", "PLL"], accent: "green" },
  { id: "roux", title: "Roux", preset: "roux-blocks", summary: "Build two blocks, solve the corners, then finish six edges.", stages: ["First block", "Second block", "CMLL", "LSE"], accent: "blue" },
  { id: "zz", title: "ZZ", preset: "zz-eocross", summary: "Orient edges first, then build pairs without cube rotations.", stages: ["EOCross", "F2L", "OCLL", "PLL"], accent: "amber" },
  { id: "lbl", title: "Beginner layer-by-layer", preset: "lbl-layers", summary: "Your first solve, one layer at a time.", stages: ["Cross", "Corners", "Middle", "Last layer"], accent: "red" },
] as const satisfies readonly { id: string; title: string; preset: StagePresetId; summary: string; stages: readonly string[]; accent: string }[];

const WORKSHOPS = [
  { id: "petrus", title: "Petrus", summary: "Build a corner block, extend it, then orient the remaining edges." },
  { id: "belt", title: "Belt", summary: "Solve the equator first, then finish the pieces above and below it." },
  { id: "lau", title: "Lau", summary: "Build around an offset cross, then align the block with a half-turn." },
] as const;

const CASE_DESCRIPTIONS = {
  oll: "Orient last layer",
  pll: "Permute last layer",
  "2look-oll": "Two-step orientation",
  "2look-pll": "Two-step permutation",
  f2l: "First two layers",
  cmll: "Roux corners",
  coll: "Corners with edges oriented",
} satisfies Record<(typeof QUICK_CASE_SETS)[number]["id"], string>;

const featuredIds = new Set<string>([...CORE_METHODS, ...WORKSHOPS].map(({ id }) => id));
const otherMethods = methods.filter(({ id }) => !featuredIds.has(id));

export function LearnHome({
  onOpenMethod,
  onOpenCollection,
  quickCaseSets,
}: {
  onOpenMethod: (methodId: string) => void;
  onOpenCollection: (collectionId: string) => void;
  quickCaseSets: readonly (typeof QUICK_CASE_SETS)[number][];
}) {
  const [showAllMethods, setShowAllMethods] = useState(false);

  return (
    <div className="v3-learn-ledger" data-testid="v3-learn-home">
      <header className="v3-ledger-header">
        <h1 data-v3-screen-heading>Learn</h1>
        <p>{CORE_METHODS.length} core <span>·</span> {quickCaseSets.length} case sets <span>·</span> {WORKSHOPS.length} workshops</p>
      </header>

      <section className="v3-ledger-section" aria-label="Core solving methods">
        <h2>Core Methods</h2>
        <div className="v3-ledger-core">
          {CORE_METHODS.map((method, index) => (
            <button
              key={method.id}
              type="button"
              className="v3-ledger-card v3-ledger-method"
              style={{ "--method-accent": `var(--v3-${method.accent})` } as CSSProperties}
              data-method-id={method.id}
              data-testid={`v3-hero-method-${method.id}`}
              aria-label={method.title}
              aria-describedby={`v3-ledger-summary-${method.id}`}
              onClick={() => onOpenMethod(method.id)}
            >
              <span className="v3-ledger-method-body">
                <span className="v3-ledger-method-copy">
                  <span className="v3-ledger-index" aria-hidden="true">0{index + 1} <span> / </span> {method.stages.length} stages</span>
                  <span className="v3-ledger-title">{method.title}</span>
                  <span id={`v3-ledger-summary-${method.id}`} className="v3-ledger-desc">{method.summary}</span>
                </span>
                <span className="v3-ledger-cube" aria-hidden="true">
                  <TactileCube3D stagePreset={method.preset} size={44} interactive={false} learnStyle />
                </span>
              </span>
              <span className="v3-ledger-method-footer">
                <span className="v3-ledger-stages">
                  {method.stages.map((stage) => <span key={stage}>{stage}</span>)}
                </span>
                <ArrowRight size={16} className="v3-ledger-arrow" aria-hidden="true" />
              </span>
            </button>
          ))}
        </div>
      </section>

      <section className="v3-ledger-section" aria-label="Algorithm case sets">
        <h2>Quick Case Sets</h2>
        <div className="v3-ledger-cases">
          {quickCaseSets.map((item) => (
            <button
              key={item.id}
              type="button"
              className="v3-ledger-card v3-ledger-case"
              data-testid={`v3-learn-collection-${item.id}`}
              onClick={() => onOpenCollection(item.id)}
            >
              <strong>{item.label}</strong>
              <span className="v3-ledger-case-count">{item.count}<span className="sr-only"> cases</span></span>
              <span className="v3-ledger-desc">{CASE_DESCRIPTIONS[item.id]}</span>
            </button>
          ))}
        </div>
      </section>

      <section className="v3-ledger-section" aria-label="Method Workshops">
        <h2>Method Workshops</h2>
        <div className="v3-ledger-workshops">
          {WORKSHOPS.map((workshop) => {
            const moves = METHOD_WORKSHOPS[workshop.id]?.[0]?.examples?.[0]?.alg?.split(" ").slice(0, 4).join(" ");
            return (
              <button key={workshop.id} type="button" className="v3-ledger-card v3-ledger-workshop" onClick={() => onOpenMethod(workshop.id)}>
                <span className="v3-ledger-title">{workshop.title}</span>
                <span className="v3-ledger-desc">{workshop.summary}</span>
                <span className="v3-ledger-replay">
                  <span className="v3-ledger-moves" aria-hidden="true">{moves}</span>
                  <span className="v3-ledger-replay-action"><Play size={12} aria-hidden="true" /> Worked solve</span>
                </span>
              </button>
            );
          })}
        </div>
      </section>

      <section className="v3-ledger-more" aria-label="Additional documented methods">
        <button
          type="button"
          className="v3-ledger-card v3-ledger-more-trigger"
          aria-expanded={showAllMethods}
          aria-controls="v3-ledger-other-methods"
          onClick={() => setShowAllMethods((value) => !value)}
          data-testid="v3-all-methods-toggle"
        >
          <strong>More Methods</strong>
          <span className="v3-ledger-case-count">{otherMethods.length}<span className="sr-only"> additional methods</span></span>
          <ChevronDown size={16} aria-hidden="true" />
        </button>
        <div id="v3-ledger-other-methods" className="v3-ledger-workshops v3-ledger-other" hidden={!showAllMethods}>
          {showAllMethods && otherMethods.map((method) => (
            <button key={method.id} type="button" className="v3-ledger-card v3-ledger-workshop" onClick={() => onOpenMethod(method.id)}>
              <span className="v3-ledger-title">{method.name}</span>
              <span className="v3-ledger-desc">{method.description}</span>
            </button>
          ))}
        </div>
      </section>
    </div>
  );
}
