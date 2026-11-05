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
export type AlgorithmCase = {
  id: string;
  name: string;
  familyId: string;
  subgroup:
    | "Corners only"
    | "Edges only"
    | "Adjacent corner swap"
    | "Diagonal corner swap";
  classification: string;
  corners: number[];
  edges: number[];
  variants: AlgorithmVariant[];
  references: Reference[];
  contentVersion: 1;
  verification: "permutation-checked";
};
