import { CFOP_CROSS_GUIDE } from "../../algorithms/data/cfopCross";
import type { MethodStageEntry } from "./methodWorkshops";

export const advancedStages: readonly MethodStageEntry[] = [
  {
    id: "cross",
    label: "1. Cross",
    title: CFOP_CROSS_GUIDE.title,
    description: CFOP_CROSS_GUIDE.overview,
    preset: "cfop-cross",
    notes: CFOP_CROSS_GUIDE.rules,
    examples: CFOP_CROSS_GUIDE.examples.map((ex) => ({
      id: ex.id,
      title: ex.name,
      detail: ex.explanation,
      alg: ex.solution,
      setup: ex.setup,
    })),
  },
  {
    id: "f2l",
    label: "2. F2L",
    title: "First Two Layers (F2L)",
    description:
      "Pair each white corner with its middle-layer edge in the top layer and insert all four slots intuitively or algorithmically.",
    preset: "cfop-f2l",
    collectionLinks: [{ id: "f2l", label: "Explore 41 F2L Cases" }],
  },
  {
    id: "oll",
    label: "3. OLL",
    title: "Orient Last Layer (OLL)",
    description:
      "Turn the entire top face yellow in one look using 57 algorithms — or start with 2-Look OLL using just 10 cases.",
    preset: "cfop-oll",
    collectionLinks: [
      { id: "oll", label: "Explore 57 OLL Cases" },
      { id: "2look-oll", label: "Start with 2-Look OLL" },
    ],
  },
  {
    id: "pll",
    label: "4. PLL",
    title: "Permute Last Layer (PLL)",
    description:
      "Permute the oriented last-layer pieces into solved position in one look (21 cases) or two looks (6 cases).",
    preset: "cfop-pll",
    collectionLinks: [
      { id: "pll", label: "Explore 21 PLL Cases" },
      { id: "2look-pll", label: "Start with 2-Look PLL" },
    ],
  },
];
