import { useState } from "react";
import { ChevronRight, ChevronDown } from "lucide-react";
import { methods } from "../../algorithms/data/methods";
import { LearnCubeThumbnail } from "./LearnCubeThumbnail";
import type { StagePresetId } from "../cube/stagePresets";
import { METHOD_WORKSHOPS } from "./methodWorkshops";
import type { QUICK_CASE_SETS } from "./quickCaseSets";
import "./learnHome.css";

const CORE_METHODS = [
  { id: "cfop", title: "CFOP", preset: "cfop-f2l", summary: "Build a cross and F2L pairs, then finish with OLL and PLL." },
  { id: "roux", title: "Roux", preset: "roux-blocks", summary: "Build two blocks, solve the corners, then finish six edges." },
  { id: "zz", title: "ZZ", preset: "zz-eocross", summary: "Orient edges first, then build pairs without cube rotations." },
  { id: "lbl", title: "Beginner layer-by-layer", preset: "lbl-layers", summary: "Your first solve, one layer at a time." },
] as const satisfies readonly { id: string; title: string; preset: StagePresetId; summary: string }[];

const WORKSHOPS = [
  { id: "petrus", title: "Petrus", summary: "Build a corner block, extend it, then orient the remaining edges." },
  { id: "belt", title: "Belt", summary: "Solve the equator first, then finish the pieces above and below it." },
  { id: "lau", title: "Lau", summary: "Build around an offset cross, then align the block with a half-turn." },
  { id: "mehta", title: "Mehta", summary: "Build a flat first block and a belt, then finish with the 6CP route." },
  { id: "zb", title: "ZB", summary: "Orient the last-layer edges while inserting the final pair." },
  { id: "waterman", title: "Waterman", summary: "Solve the left layer, the opposite corners, then the remaining edges." },
  { id: "cfce", title: "CFCE", summary: "Build a cross and F2L pairs, then solve last-layer corners before edges." },
  { id: "heise", title: "Heise", summary: "Fit four squares together, orient the edges, and finish with a corner commutator." },
  { id: "yruru", title: "YruRU", summary: "Start with corner permutation and reduce the finish to R and U turns." },
].filter(({ id }) => Boolean(METHOD_WORKSHOPS[id]));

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
  onOpenNotation,
  onOpenAlgorithmBasics,
  onOpenCollection,
  quickCaseSets,
}: {
  onOpenMethod: (methodId: string) => void;
  onOpenNotation: () => void;
  onOpenAlgorithmBasics: () => void;
  onOpenCollection: (collectionId: string) => void;
  quickCaseSets: readonly (typeof QUICK_CASE_SETS)[number][];
}) {
  const [showAllMethods, setShowAllMethods] = useState(false);

  return (
    <div className="v3-learn-ledger" data-testid="v3-learn-home">
      <header className="v3-ledger-header">
        <h1 data-v3-screen-heading>Learn</h1>
      </header>

      <section className="v3-ledger-section" aria-label="Basics">
        <h2>Basics</h2>
        <div className="v3-ledger-workshops">
          <button
            type="button"
            className="v3-ledger-card v3-ledger-workshop"
            data-testid="v3-learn-notation-card"
            onClick={onOpenNotation}
          >
            <span className="v3-ledger-method-copy">
              <span className="v3-ledger-title">Cube notation</span>
              <span className="v3-ledger-desc">How to read moves like R, U', M2 and x.</span>
            </span>
            <ChevronRight size={15} className="v3-ledger-arrow" aria-hidden="true" />
          </button>
          <button
            type="button"
            className="v3-ledger-card v3-ledger-workshop"
            data-testid="v3-learn-algorithm-basics-card"
            onClick={onOpenAlgorithmBasics}
          >
            <span className="v3-ledger-method-copy">
              <span className="v3-ledger-title">Algorithm Basics</span>
              <span className="v3-ledger-desc">Short triggers like R U R' U' that show up everywhere.</span>
            </span>
            <ChevronRight size={15} className="v3-ledger-arrow" aria-hidden="true" />
          </button>
        </div>
      </section>

      <section className="v3-ledger-section" aria-label="Core solving methods">
        <h2>Core Methods</h2>
        <div className="v3-ledger-core">
          {CORE_METHODS.map((method) => (
            <button
              key={method.id}
              type="button"
              className="v3-ledger-card v3-ledger-method"
              data-method-id={method.id}
              data-testid={`v3-hero-method-${method.id}`}
              aria-label={method.title}
              aria-describedby={`v3-ledger-summary-${method.id}`}
              onClick={() => onOpenMethod(method.id)}
            >
              <span className="v3-ledger-method-copy">
                <span className="v3-ledger-title">{method.title}</span>
                <span id={`v3-ledger-summary-${method.id}`} className="v3-ledger-desc">{method.summary}</span>
              </span>
              <span className="v3-ledger-cube" aria-hidden="true">
                <LearnCubeThumbnail preset={method.preset} size={37} />
              </span>
              <ChevronRight size={15} className="v3-ledger-arrow" aria-hidden="true" />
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
              title={CASE_DESCRIPTIONS[item.id]}
              onClick={() => onOpenCollection(item.id)}
            >
              <strong>{item.label}</strong>
              <span className="v3-ledger-case-count">{item.count}<span className="sr-only"> cases</span></span>
            </button>
          ))}
        </div>
      </section>

      <section className="v3-ledger-section" aria-label="More Methods">
        <h2>More Methods</h2>
        <div className="v3-ledger-workshops">
          {WORKSHOPS.map((workshop) => (
            <button key={workshop.id} type="button" className="v3-ledger-card v3-ledger-workshop" onClick={() => onOpenMethod(workshop.id)}>
              <span className="v3-ledger-method-copy">
                <span className="v3-ledger-title">{workshop.title}</span>
                <span className="v3-ledger-desc">{workshop.summary}</span>
              </span>
              <ChevronRight size={15} className="v3-ledger-arrow" aria-hidden="true" />
            </button>
          ))}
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
          <strong>Coming Soon</strong>
          <ChevronDown size={16} aria-hidden="true" />
        </button>
        <div id="v3-ledger-other-methods" className="v3-ledger-workshops v3-ledger-other" hidden={!showAllMethods}>
          {showAllMethods && otherMethods.map((method) => (
            <button key={method.id} type="button" className="v3-ledger-card v3-ledger-workshop" onClick={() => onOpenMethod(method.id)}>
              <span className="v3-ledger-method-copy">
                <span className="v3-ledger-title">{method.name}</span>
                <span className="v3-ledger-desc">{method.description}</span>
              </span>
              <ChevronRight size={15} className="v3-ledger-arrow" aria-hidden="true" />
            </button>
          ))}
        </div>
      </section>
    </div>
  );
}
