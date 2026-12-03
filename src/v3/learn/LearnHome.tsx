import { useState } from "react";
import { ArrowRight, ChevronDown, ChevronUp } from "lucide-react";
import { methods } from "../../algorithms/data/methods";
import type { SolvingMethod } from "../../algorithms/types";
import { TactileCube3D } from "../cube/TactileCube3D";
import type { StagePresetId } from "../cube/stagePresets";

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

const DIRECT_COLLECTIONS = [
  { id: "oll", label: "OLL", count: "57" },
  { id: "pll", label: "PLL", count: "21" },
  { id: "2look-oll", label: "2-Look OLL", count: "10" },
  { id: "2look-pll", label: "2-Look PLL", count: "6" },
  { id: "f2l", label: "F2L", count: "41" },
  { id: "cmll", label: "CMLL", count: "42" },
  { id: "coll", label: "COLL", count: "42" },
] as const;

export function LearnHome({
  onOpenMethod,
  onOpenCollection,
}: {
  onOpenMethod: (methodId: string) => void;
  onOpenCollection: (collectionId: string) => void;
}) {
  const [showAllMethods, setShowAllMethods] = useState(false);

  const heroIds = new Set(HERO_METHODS.map((h) => h.id));
  const methodById = new Map(methods.map((m) => [m.id, m]));
  const otherMethods: SolvingMethod[] = methods.filter((m) => !heroIds.has(m.id));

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
          {DIRECT_COLLECTIONS.map((item) => (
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

      <section className="v3-learn-tier v3-other-methods" aria-label="Additional documented methods">
        <div className="v3-group-label">More Methods</div>
        <button
          type="button"
          className="v3-disclosure-btn"
          aria-expanded={showAllMethods}
          onClick={() => setShowAllMethods((v) => !v)}
          data-testid="v3-all-methods-toggle"
        >
          <span>All {methods.length} Speedcubing Methods</span>
          {showAllMethods ? <ChevronUp size={16} /> : <ChevronDown size={16} />}
        </button>

        {showAllMethods && (
          <div className="v3-other-methods-list">
            {otherMethods.map((m) => (
              <button
                key={m.id}
                type="button"
                className="v3-other-method-row"
                onClick={() => onOpenMethod(m.id)}
              >
                <div className="v3-other-method-main">
                  <strong>{m.name}</strong>
                  <span className="v3-other-method-cat">{m.category}</span>
                </div>
                <p>{m.description}</p>
              </button>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
