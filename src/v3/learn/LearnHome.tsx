import { ChevronRight, Lock } from "lucide-react";
import { LearnCubeThumbnail } from "./LearnCubeThumbnail";
import type { StagePresetId } from "../cube/stagePresets";
import { isComingSoonWorkshop, WORKSHOPS, workshopPreviewEnabled } from "./workshopAvailability";
import type { QUICK_CASE_SETS } from "./quickCaseSets";
import "./learnHome.css";

const CORE_METHODS = [
  { id: "cfop", title: "CFOP", preset: "cfop-f2l", summary: "Build a cross and F2L pairs, then finish with OLL and PLL." },
  { id: "roux", title: "Roux", preset: "roux-blocks", summary: "Build two blocks, solve the corners, then finish six edges." },
  { id: "zz", title: "ZZ", preset: "zz-eocross", summary: "Orient edges first, then build pairs without cube rotations." },
  { id: "lbl", title: "Beginner layer-by-layer", preset: "lbl-layers", summary: "Your first solve, one layer at a time." },
] as const satisfies readonly { id: string; title: string; preset: StagePresetId; summary: string }[];

const CASE_DESCRIPTIONS = {
  oll: "Orient last layer",
  pll: "Permute last layer",
  "2look-oll": "Two-step orientation",
  "2look-pll": "Two-step permutation",
  f2l: "First two layers",
  cmll: "Roux corners",
  coll: "Corners with edges oriented",
} satisfies Record<(typeof QUICK_CASE_SETS)[number]["id"], string>;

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
  return (
    <div className="v3-learn-ledger" data-testid="v3-learn-home">
      <header className="v3-ledger-header">
        <h1 data-v3-screen-heading>Learn</h1>
        <p>Read the moves, learn a method, or jump straight to a case.</p>
      </header>

      <section className="v3-ledger-section" aria-label="Algorithm case sets">
        <header className="v3-ledger-section-head"><h2>Quick Case Sets</h2><p>Your most-used cases first.</p></header>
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

      <section className="v3-ledger-section" aria-label="Basics">
        <header className="v3-ledger-section-head"><h2>Basics</h2><p>Get comfortable with the moves.</p></header>
        <div className="v3-ledger-core">
          <button
            type="button"
            className="v3-ledger-card v3-ledger-workshop"
            data-testid="v3-learn-notation-card"
            onClick={onOpenNotation}
          >
            <span className="v3-ledger-basis-icon" data-art="notation">
              <svg viewBox="0 0 30 30" width="26" height="26" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="1.65" strokeLinecap="round" strokeLinejoin="round">
                <rect x="4" y="8" width="17" height="17" rx="4" /><path d="M9 21v-9h5a2.5 2.5 0 0 1 0 5H9m4 0 4 4M21 5a5 5 0 0 1 5 5m-2.5-1.5L26 11l2.2-2.5" />
              </svg>
            </span>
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
            <span className="v3-ledger-basis-icon" data-art="algorithm">
              <svg viewBox="0 0 30 30" width="26" height="26" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="1.65" strokeLinecap="round" strokeLinejoin="round">
                <path d="M15 3.5 21.5 7v7L15 17.5 8.5 14V7L15 3.5ZM8.5 7l6.5 3.5L21.5 7M15 10.5v7M15 17.5V21M6 21h18" />
                <rect x="3.5" y="22" width="5" height="5" rx="1" /><rect x="12.5" y="22" width="5" height="5" rx="1" /><rect x="21.5" y="22" width="5" height="5" rx="1" />
              </svg>
            </span>
            <span className="v3-ledger-method-copy">
              <span className="v3-ledger-title">Algorithm Basics</span>
              <span className="v3-ledger-desc">Play common triggers or test an algorithm on the 3D cube.</span>
            </span>
            <ChevronRight size={15} className="v3-ledger-arrow" aria-hidden="true" />
          </button>
        </div>
      </section>

      <section className="v3-ledger-section" aria-label="Core solving methods">
        <header className="v3-ledger-section-head"><h2>Core Methods</h2><p>Pick a way to solve.</p></header>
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

      <section className="v3-ledger-section" aria-label="More Methods">
        <header className="v3-ledger-section-head">
          <h2>More Methods</h2>
          {!workshopPreviewEnabled && <h3 className="v3-ledger-coming-soon"><Lock size={13} aria-hidden="true" />Coming soon</h3>}
        </header>
        <div className="v3-ledger-workshops">
          {WORKSHOPS.map((workshop) => {
            const copy = (
              <span className="v3-ledger-method-copy">
                <span className="v3-ledger-title">{workshop.title}</span>
                <span className="v3-ledger-desc">{workshop.summary}</span>
              </span>
            );
            return isComingSoonWorkshop(workshop.id) ? (
              <div key={workshop.id} className="v3-ledger-card v3-ledger-workshop" data-coming-soon="">
                {copy}
              </div>
            ) : (
              <button key={workshop.id} type="button" className="v3-ledger-card v3-ledger-workshop" onClick={() => onOpenMethod(workshop.id)}>
                {copy}
                <ChevronRight size={15} className="v3-ledger-arrow" aria-hidden="true" />
              </button>
            );
          })}
        </div>
      </section>
    </div>
  );
}
