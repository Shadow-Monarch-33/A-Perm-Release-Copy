export type Reference = { title: string; url: string };
export type Family = {
  id: string;
  name: string;
  description: string;
  availability: "available" | "documented";
  caseIds: string[];
  standardCount?: number;
};
export type MethodStage = {
  id: string;
  name: string;
  description: string;
  approach: "intuitive" | "algorithmic" | "mixed";
  familyIds: string[];
};
export type SolvingMethod = {
  id: string;
  name: string;
  aliases: string[];
  category: "Common" | "Alternative" | "Advanced & experimental";
  description: string;
  stages: MethodStage[];
  variants: string[];
  variantFamilyIds?: string[];
  references: Reference[];
  availability: "documented";
  note?: string;
};
export type AlgorithmVariant = {
  id: string;
  notation: string;
  setup: string;
  reference: Reference;
  orientation: string;
};
export type PllSubgroup =
  | "Corners only"
  | "Edges only"
  | "Adjacent corner swap"
  | "Diagonal corner swap";
export type OllSubgroup =
  | "Dot"
  | "Cross"
  | "T-shapes"
  | "P-shapes"
  | "C-shapes"
  | "W-shapes"
  | "Fish shapes"
  | "Square shapes"
  | "Lightning bolts"
  | "Knight-move shapes"
  | "I-shapes"
  | "L-shapes"
  | "Awkward shapes"
  | "Corners oriented";
type CaseBase = {
  id: string;
  name: string;
  classification: string;
  corners: number[];
  edges: number[];
  variants: AlgorithmVariant[];
  references: Reference[];
  contentVersion: 1;
};
export type PllCase = CaseBase & {
  familyId: "pll";
  subgroup: PllSubgroup;
  verification: "permutation-checked";
};
export type OllCase = CaseBase & {
  familyId: "oll";
  number: number;
  nickname?: string;
  subgroup: OllSubgroup;
  cornerOrientation: number[];
  edgeOrientation: number[];
  verification: "orientation-checked";
};
export type AlgorithmCase = PllCase | OllCase;

// Shared rendering shape; partial-stage references are not full OLL/PLL cases.
export type VisualCase = CaseBase & {
  familyId: "oll" | "pll";
  subgroup: string;
  number?: number;
  nickname?: string;
  cornerOrientation?: number[];
  edgeOrientation?: number[];
};
