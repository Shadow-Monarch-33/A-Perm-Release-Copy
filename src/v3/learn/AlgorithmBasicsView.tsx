import { useState } from "react";
import { ArrowLeft } from "lucide-react";
import { BASIC_ALGS, type BasicAlg } from "./algorithmBasics";
import { CubeAlgPlayer } from "./CubeAlgPlayer";
import "./notation.css";

export function AlgorithmBasicsView({ onBack }: { onBack: () => void }) {
  const [selected, setSelected] = useState<BasicAlg | null>(null);

  return (
    <div
      className={`v3-notation-view${selected ? " has-player" : ""}`}
      data-testid="v3-learn-algorithm-basics"
    >
      <div className="v3-notation-main">
        <div className="v3-learn-breadcrumb">
          <button type="button" className="v3-link-btn" onClick={onBack}>
            <ArrowLeft size={15} />
            <span>Learn</span>
          </button>
        </div>

        <header className="v3-section-head">
          <div>
            <h1 data-v3-screen-heading>Algorithm Basics</h1>
            <p className="v3-section-sub">
              Short move sequences that show up inside almost every algorithm. Learn these
              first and longer algorithms get much easier. Tap one to watch it on a 3D cube.
            </p>
          </div>
        </header>

        <div className="v3-alg-basics-list">
          {BASIC_ALGS.map((item) => (
            <button
              key={item.id}
              type="button"
              className="v3-notation-move is-playable v3-alg-basic"
              aria-pressed={selected?.id === item.id}
              data-testid={`v3-alg-basic-${item.id}`}
              onClick={() => setSelected(item)}
            >
              <span className="v3-alg-basic-name">{item.name}</span>
              <code className="v3-alg-basic-alg">{item.alg}</code>
              <span className="v3-notation-move-meaning">{item.about}</span>
            </button>
          ))}
        </div>
      </div>

      {selected && (
        <CubeAlgPlayer
          key={selected.id}
          title={selected.name}
          alg={selected.alg}
          quarterMs={650}
          halfMs={950}
          onClose={() => setSelected(null)}
        />
      )}
    </div>
  );
}
