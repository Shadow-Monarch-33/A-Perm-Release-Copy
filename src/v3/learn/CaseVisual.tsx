import { F2LCaseDiagram } from "../../algorithms/components/F2LCaseDiagram";
import { LastLayerCaseVisual } from "../../algorithms/components/LastLayerCaseVisual";
import type { VisualCase } from "../../algorithms/types";
import { MaskedCubeNet2D } from "../cube/MaskedCubeNet2D";
import { LearnCubeThumbnail } from "./LearnCubeThumbnail";

export type LearnCollectionId =
  | "oll"
  | "pll"
  | "2look-oll"
  | "2look-pll"
  | "f2l"
  | "cmll"
  | "coll";

export function isLearnCollectionId(value: string): value is LearnCollectionId {
  return (
    value === "oll" ||
    value === "pll" ||
    value === "2look-oll" ||
    value === "2look-pll" ||
    value === "f2l" ||
    value === "cmll" ||
    value === "coll"
  );
}

export function collectionTitle(collection: LearnCollectionId): string {
  switch (collection) {
    case "oll":
      return "OLL (Orient Last Layer)";
    case "pll":
      return "PLL (Permute Last Layer)";
    case "2look-oll":
      return "2-Look OLL";
    case "2look-pll":
      return "2-Look PLL";
    case "f2l":
      return "CFOP F2L";
    case "cmll":
      return "Roux CMLL";
    case "coll":
      return "COLL (Corners of Last Layer)";
  }
}

export function CaseVisual({
  collection,
  entry,
  focus,
  size = 112,
  thumbnail = false,
}: {
  collection: LearnCollectionId;
  entry: VisualCase;
  focus?: "eo" | "cp";
  size?: number;
  thumbnail?: boolean;
}) {
  if (collection === "f2l") {
    const setup = entry.variants[0]?.setup;
    if (thumbnail && setup !== undefined) {
      return (
        <div className="v3-f2l-rounded-preview">
          <LearnCubeThumbnail
            preset="cfop-f2l"
            setup={setup}
            size={Math.min(60, Math.round(size * .66))}
            label={`${entry.name} recognition cube, front-right slot highlighted`}
            frontRight
          />
        </div>
      );
    }
    return (
      <F2LCaseDiagram
        caseId={entry.id}
        name={entry.name}
        size={size}
      />
    );
  }
  if (collection === "coll") {
    return (
      <div className="v3-coll-preview" aria-label={`${entry.name} preview`}>
        <MaskedCubeNet2D
          stagePreset="coll"
          setupAlg={entry.variants[0]?.setup}
          size={size}
          ariaLabel={`${entry.name} COLL masked diagram`}
        />
      </div>
    );
  }
  return <LastLayerCaseVisual collection={collection} entry={entry} focus={focus} size={size} />;
}
