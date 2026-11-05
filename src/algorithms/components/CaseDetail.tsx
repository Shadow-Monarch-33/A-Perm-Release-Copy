import { lazy, Suspense, useState } from "react";
import {
  ArrowLeft,
  ArrowUpRight,
  ChevronLeft,
  ChevronRight,
  Star,
  Copy,
  Check,
} from "lucide-react";
import type { AlgorithmCase } from "../types";
import { CaseDiagram } from "./CaseDiagram";
const CubeViewer = lazy(() =>
  import("./CubeViewer").catch(() => ({
    default: () => (
      <p role="status" className="viewer-loading">
        Cube could not load. The diagram and notation remain available; reload
        the page to retry.
      </p>
    ),
  })),
);
export function CaseDetail({
  entry,
  favorite,
  toggle,
  back,
  previous,
  next,
  visible,
}: {
  entry: AlgorithmCase;
  favorite: boolean;
  toggle: () => void;
  back: () => void;
  previous: (() => void) | null;
  next: (() => void) | null;
  visible: boolean;
}) {
  const [copied, setCopied] = useState(false);
  const [copyError, setCopyError] = useState(false);
  const variant = entry.variants[0];
  async function copy() {
    try {
      await navigator.clipboard.writeText(variant.notation);
      setCopied(true);
      setCopyError(false);
    } catch {
      setCopyError(true);
    }
  }
  return (
    <article className="case-detail" data-timer-shortcuts="off">
      <div className="case-detail-navigation">
        <button className="text-button" onClick={back}>
          <ArrowLeft size={16} />
          {entry.familyId.toUpperCase()} cases
        </button>
        <div>
          <button
            className="icon-button"
            aria-label="Previous case"
            disabled={!previous}
            onClick={() => previous?.()}
          >
            <ChevronLeft size={20} />
          </button>
          <button
            className="icon-button"
            aria-label="Next case"
            disabled={!next}
            onClick={() => next?.()}
          >
            <ChevronRight size={20} />
          </button>
        </div>
      </div>
      <div className="case-detail-heading">
        <div>
          <h2>
            {entry.name}
            {entry.familyId === "pll" ? (
              <span>PLL</span>
            ) : (
              entry.nickname && <span>{entry.nickname}</span>
            )}
          </h2>
          <p>{entry.classification}</p>
        </div>
        <button
          className={`icon-button favorite-button ${favorite ? "saved" : ""}`}
          aria-label={`${favorite ? "Remove" : "Add"} ${entry.name} ${favorite ? "from" : "to"} favorites`}
          aria-pressed={favorite}
          onClick={toggle}
        >
          <Star size={21} fill={favorite ? "currentColor" : "none"} />
        </button>
      </div>
      <div className="case-detail-layout">
        <div className="case-information">
          <div className="recognition-diagram">
            <CaseDiagram entry={entry} />
            <p>
              Top view · front at bottom
              <br />
              Yellow U · white D · green F · red R
              {entry.familyId === "oll" && (
                <>
                  <br />
                  Yellow marks the U stickers.
                </>
              )}
            </p>
          </div>
          <div className="algorithm-heading">
            <h3>Recommended algorithm</h3>
            <button
              className="text-button"
              onClick={() => void copy()}
              aria-label="Copy algorithm"
            >
              {copied ? <Check size={16} /> : <Copy size={16} />}{" "}
              {copied ? "Copied" : "Copy"}
            </button>
          </div>
          <p className="algorithm-notation" data-testid="algorithm-notation">
            {variant.notation}
          </p>
          {copyError && (
            <p role="status" className="library-note">
              Copy unavailable. Select the notation to copy it manually.
            </p>
          )}
          <p className="library-note">{variant.orientation}</p>
          <details className="case-conventions">
            <summary>Setup & verification</summary>
            <p>Apply this setup to a solved cube:</p>
            <p className="setup-notation">{variant.setup}</p>
            <p>
              {entry.familyId === "oll"
                ? "The numbered orientation pattern is checked against independent sticker fixtures. F2L stays solved; the algorithm orients the last layer, with PLL remaining."
                : "The resulting state is checked against an explicit piece permutation and a second named PLL reference, including AUF and rotations. Every lower-layer piece and last-layer orientation is preserved."}
            </p>
          </details>
          <div className="case-sources">
            <a href={variant.reference.url} target="_blank" rel="noreferrer">
              {variant.reference.title}
              <ArrowUpRight size={14} aria-hidden="true" />
            </a>
            {entry.references.map((r) => (
              <a key={r.url} href={r.url} target="_blank" rel="noreferrer">
                {r.title} <ArrowUpRight size={14} aria-hidden="true" />
              </a>
            ))}
          </div>
        </div>
        <Suspense
          fallback={
            <p className="viewer-loading" role="status">
              Loading interactive cube…
            </p>
          }
        >
          <CubeViewer
            key={entry.id}
            variant={variant}
            visible={visible}
            completionLabel={
              entry.familyId === "oll"
                ? "Last layer oriented · PLL remains"
                : undefined
            }
          />
        </Suspense>
      </div>
    </article>
  );
}
