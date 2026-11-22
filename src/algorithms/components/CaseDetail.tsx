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
import type { VisualCase } from "../types";
import type { StageRole, TwoLookStage } from "../twoLook";
import { ScramblePreview } from "../../components/ScramblePreview";
import { useEffect } from "react";
import { loadImported, asVariant } from "../../imports/runtime";
import type { AlgorithmVariant } from "../types";
import { CaseDiagram } from "./CaseDiagram";
import { F2LCaseDiagram } from "./F2LCaseDiagram";
import { CMLLCaseDiagram } from "./CMLLCaseDiagram";
import type {ExecutionTarget} from "../../execution/exercises";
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
  stage,
  role,
  onExecution,
  viewerAllowed = true,
  selectedVariantId,
  onVariantChange,
}: {
  entry: VisualCase;
  favorite: boolean;
  toggle: () => void;
  back: () => void;
  previous: (() => void) | null;
  next: (() => void) | null;
  visible: boolean;
  stage?: TwoLookStage;
  role?: StageRole;
  onExecution?:(target:ExecutionTarget)=>void;
  viewerAllowed?:boolean;
  selectedVariantId?: string;
  onVariantChange?: (variantId: string) => void;
}) {
  const [copied, setCopied] = useState(false);
  const [copyError, setCopyError] = useState(false);
  const [extras,setExtras]=useState<AlgorithmVariant[]>([]);
  const [selection,setSelection]=useState(() =>
    selectedVariantId && entry.variants.some((v) => v.id === selectedVariantId)
      ? selectedVariantId
      : entry.variants[0].id,
  );
  const [appliedRouteVariant, setAppliedRouteVariant] = useState<string | undefined>(
    undefined,
  );
  useEffect(()=>{let stale=false;if(!stage&&(entry.familyId==='oll'||entry.familyId==='pll'))void loadImported(entry.familyId).then(rows=>{if(!stale)setExtras(rows.find(r=>r.id===entry.id)?.variants.map(asVariant)??[]);}).catch(()=>{});return()=>{stale=true;};},[entry.id,entry.familyId,stage]);
  const variants=[...entry.variants,...extras];
  if (
    selectedVariantId &&
    selectedVariantId !== appliedRouteVariant &&
    variants.some((v) => v.id === selectedVariantId)
  ) {
    setAppliedRouteVariant(selectedVariantId);
    if (selection !== selectedVariantId) {
      setSelection(selectedVariantId);
    }
  }
  const variant = variants.find(v=>v.id===selection)??variants[0];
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
          {stage ? `2-Look ${entry.familyId.toUpperCase()} · ${stage.name}` : `${entry.familyId.toUpperCase()} cases`}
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
          <h2 tabIndex={-1}>
            {role?.name ?? entry.name}
            {!role && (entry.familyId === "pll" ? (
              <span>PLL</span>
            ) : (
              entry.nickname && <span>{entry.nickname}</span>
            ))}
          </h2>
          <p>{stage ? `2-Look ${entry.familyId.toUpperCase()} · ${stage.name}` : entry.classification}</p>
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
            {entry.familyId === "oll" || entry.familyId === "pll" ? (
              <CaseDiagram entry={entry} focus={stage?.id === "eo" || stage?.id === "cp" ? stage.id : undefined} />
            ) : entry.familyId === "f2l" ? (
              <F2LCaseDiagram caseId={entry.id} name={entry.name} size={180} />
            ) : entry.familyId === "cmll" ? (
              <CMLLCaseDiagram caseId={entry.id} name={entry.name} size={180} />
            ) : (
              <ScramblePreview scramble={variant.setup} />
            )}
            <p>
              {entry.familyId === "oll" || entry.familyId === "pll"
                ? "Top view · front at bottom"
                : entry.familyId === "f2l"
                ? "Isometric 2.5D view · FR slot highlighted"
                : entry.familyId === "cmll"
                ? "Top perspective view · Roux blocks preserved"
                : "Cube net · U above F"}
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
          {stage && role && (<div className="stage-guidance"><p>{stage.prerequisite}</p><p>{role.recognition}</p><p>Goal: {stage.goal}. Shared {entry.name}{entry.familyId === "pll" ? " PLL" : ""} algorithm.</p></div>)}
          <div className="algorithm-heading">
            <h3>{variants.length>1 ? "Algorithm" : "Recommended algorithm"}</h3>
            <button
              className="text-button"
              onClick={() => void copy()}
              aria-label="Copy algorithm"
            >
              {copied ? <Check size={16} /> : <Copy size={16} />}{" "}
              {copied ? "Copied" : "Copy"}
            </button>
          </div>
          {variants.length>1&&<label>Alternative<select aria-label="Algorithm alternative" value={variant.id} onChange={e=>{const nextId=e.target.value;setAppliedRouteVariant(nextId);setSelection(nextId);setCopied(false);onVariantChange?.(nextId);}}>{variants.map((v,i)=><option key={v.id} value={v.id}>{i===0?"Primary":`Alternative ${i}`} · {v.notation}</option>)}</select></label>}
          <p className="algorithm-notation" data-testid="algorithm-notation">
            {variant.notation}
          </p>
          {copyError && (
            <p role="status" className="library-note">
              Copy unavailable. Select the notation to copy it manually.
            </p>
          )}
          <p className="library-note">{variant.orientation}</p>
          {!stage&&onExecution&&<button className="text-button" onClick={()=>onExecution({family:entry.familyId,caseId:entry.id,variantId:variant.id})}>Practice Execution</button>}
          <details className="case-conventions">
            <summary>Setup & verification</summary>
            <p>Apply this setup to a solved cube:</p>
            <p className="setup-notation">{variant.setup}</p>
            <p>
              {!["oll","pll"].includes(entry.familyId) ? "The source case signature matches a second collection. Stage prerequisites, AUF and declared partial goal are checked by the import pipeline. This is cross-source checking with cubing.js, not independent simulator verification." : stage ? `Stage-specific recognition fixtures and goals are validated. ${stage.goal}. Align U as shown before execution; permutation stages may need a final AUF.` : entry.familyId === "oll"
                ? "The numbered orientation pattern is checked against independent sticker fixtures. F2L stays solved; the algorithm orients the last layer, with PLL remaining."
                : "The resulting state is checked against an explicit piece permutation and a second named PLL reference, including AUF and rotations. Every lower-layer piece and last-layer orientation is preserved."}
            </p>
          </details>
          <div className="case-sources">
            {stage && <a href={stage.source} target="_blank" rel="noreferrer">2-look stage reference <ArrowUpRight size={14} /></a>}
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
        {viewerAllowed&&<Suspense
          fallback={
            <p className="viewer-loading" role="status">
              Loading interactive cube…
            </p>
          }
        >
          <CubeViewer
            key={variant.id}
            variant={variant}
            visible={visible}
            completionLabel={
              !["oll","pll"].includes(entry.familyId) ? (entry.familyId === "f2l" ? "Pair inserted · cross and other slots preserved" : "Corners solved · edges may remain") : stage ? stage.goal : entry.familyId === "oll"
                ? "Last layer oriented · PLL remains"
                : undefined
            }
          />
        </Suspense>}
      </div>
    </article>
  );
}
