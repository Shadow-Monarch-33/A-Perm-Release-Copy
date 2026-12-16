import { ScramblePreview } from "../../components/ScramblePreview";
import type { VisualCase } from "../types";
import { CaseDiagram } from "./CaseDiagram";
import { CMLLCaseDiagram } from "./CMLLCaseDiagram";

/** Diagram shared by practice and the development-only lesson browser. */
export function LastLayerCaseVisual({
  collection,
  entry,
  focus,
  size,
}: {
  collection: "oll" | "pll" | "2look-oll" | "2look-pll" | "cmll";
  entry: VisualCase;
  focus?: "eo" | "cp";
  size: number;
}) {
  if (collection === "cmll") {
    return <CMLLCaseDiagram caseId={entry.id} name={entry.name} size={size} setup={entry.variants[0]?.setup} />;
  }
  if (!entry.corners.length || !entry.edges.length) {
    return (
      <div className="v3-coll-preview" aria-label={entry.name + " preview"}>
        <ScramblePreview scramble={entry.variants[0]?.setup ?? ""} eventId="333" />
      </div>
    );
  }
  return <CaseDiagram entry={entry} focus={focus} />;
}
