import { useState } from "react";
import { ArrowRight, ChevronDown, ChevronUp } from "lucide-react";
import { methods } from "../../algorithms/data/methods";
import type { SolvingMethod } from "../../algorithms/types";
import { TactileCube3D } from "../cube/TactileCube3D";
import type { StagePresetId } from "../cube/stagePresets";
import type { QUICK_CASE_SETS } from "./quickCaseSets";

interface HeroMethodSpec {
  id: string;
  preset: StagePresetId;
  tagline: string;
  stagesSummary: string;
  accentColor: string;
}

const HERO_METHODS: readonly HeroMethodSpec[] = [
  {
    id: "cfop",
    preset: "cfop-f2l",
    tagline: "Cross, F2L pairs, OLL, PLL — the modern speedsolving standard.",
    stagesSummary: "Cross → F2L → OLL → PLL",
    accentColor: "var(--v3-green)",
  },
  {
    id: "roux",
    preset: "roux-blocks",
    tagline: "Rotationless two-block solving, CMLL corners, and M-slice LSE.",
    stagesSummary: "FB → SB → CMLL → LSE",
    accentColor: "var(--v3-blue)",
  },
  {
    id: "zz",
    preset: "zz-eocross",
    tagline: "Orient every edge upfront to build F2L pairs with R, U, and L moves.",
    stagesSummary: "EOCross → F2L → OCLL → PLL",
    accentColor: "var(--v3-amber)",
  },
  {
    id: "lbl",
    preset: "lbl-layers",
    tagline: "Step-by-step layer-by-layer path to your first reliable solve.",
    stagesSummary: "Cross → Corners → Middle → Last Layer",
    accentColor: "var(--v3-red)",
  },
];

const WORKSHOP_IDS = new Set(["petrus", "belt", "lau"]);

function MethodTiles({
  items,
  onOpen,
}: {
  items: readonly SolvingMethod[];
  onOpen: (id: string) => void;
}) {
  return (
    <div className="v3-other-methods-list">
      {items.map((method) => (
        <button
          key={method.id}
          type="button"
          className="v3-other-method-row"
          onClick={() => onOpen(method.id)}
        >
          <div className="v3-other-method-main">
            <strong>{method.name}</strong>
            <span className="v3-other-method-cat">{method.category}</span>
          </div>
          <p>{method.description}</p>
        </button>
      ))}
    </div>
  );
}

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

  const heroIds = new Set(HERO_METHODS.map((h) => h.id));
  const methodById = new Map(methods.map((m) => [m.id, m]));
  const workshops = methods.filter((m) => WORKSHOP_IDS.has(m.id));
  const otherMethods = methods.filter((m) => !heroIds.has(m.id) && !WORKSHOP_IDS.has(m.id));

  return (
    <div className="v3-learn-home" data-testid="v3-learn-home">
      <header className="v3-section-head">
        <div>
          <h1 data-v3-screen-heading>Learn</h1>
          <p className="v3-section-sub">
            Explore solving methods and case libraries.
          </p>
        </div>
      </header>

      <section className="v3-learn-tier" aria-label="Core solving methods">
        <div className="v3-group-label">Core Methods</div>
        <div className="v3-hero-methods-grid">
          {HERO_METHODS.map((hero) => {
            const method = methodById.get(hero.id);
            if (!method) return null;
            return (
              <button
                key={hero.id}
                type="button"
                className="v3-hero-method-tile"
                data-method-id={hero.id}
                data-testid={`v3-hero-method-${hero.id}`}
                onClick={() => onOpenMethod(hero.id)}
              >
                <div className="v3-hero-method-cube" aria-hidden="true">
                  <TactileCube3D
                    stagePreset={hero.preset}
                    size={88}
                    ariaLabel={`${method.name} cube stage preview`}
                  />
                </div>
                <div className="v3-hero-method-meta">
                  <div className="v3-hero-method-title-row">
                    <h2>{method.name}</h2>
                    <ArrowRight size={15} className="v3-tile-arrow" aria-hidden="true" />
                  </div>
                  <p className="v3-hero-method-desc">{hero.tagline}</p>
                  <span className="v3-stage-chain">{hero.stagesSummary}</span>
                </div>
              </button>
            );
          })}
        </div>
      </section>

      <section className="v3-learn-tier v3-surface-muted v3-collections-bar" aria-label="Algorithm case sets">
        <div className="v3-group-label">Quick Case Sets</div>
        <div className="v3-pill-row">
          {quickCaseSets.map((item) => (
            <button
              key={item.id}
              type="button"
              className="v3-library-pill"
              data-testid={`v3-learn-collection-${item.id}`}
              onClick={() => onOpenCollection(item.id)}
            >
              <span>{item.label}</span>
              <span className="v3-count-chip v3-mono">{item.count}</span>
            </button>
          ))}
        </div>
      </section>

      <section className="v3-learn-tier" aria-label="Method Workshops">
        <div className="v3-group-label">Method Workshops</div>
        <MethodTiles items={workshops} onOpen={onOpenMethod} />
      </section>

      <section className="v3-learn-tier v3-other-methods" aria-label="Additional documented methods">
        <div className="v3-group-label">More Methods</div>
        <button
          type="button"
          className="v3-disclosure-btn"
          aria-expanded={showAllMethods}
          onClick={() => setShowAllMethods((v) => !v)}
          data-testid="v3-all-methods-toggle"
        >
          <span>{otherMethods.length} Additional Methods</span>
          {showAllMethods ? <ChevronUp size={16} /> : <ChevronDown size={16} />}
        </button>

        {showAllMethods && <MethodTiles items={otherMethods} onOpen={onOpenMethod} />}
      </section>
    </div>
  );
}
