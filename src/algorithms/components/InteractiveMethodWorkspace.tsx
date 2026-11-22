import { useState, useMemo, lazy, Suspense, useEffect, useRef } from "react";
import { ArrowLeft, Play, ChevronRight, ChevronLeft, Star, Copy, Check, Zap, Search } from "lucide-react";
import type { SolvingMethod, AlgorithmVariant } from "../types";
import { MethodOverview, type StageNavOption } from "./MethodOverview";
import { MethodDemoDialog } from "./MethodDemoDialog";
import { CFOP_CROSS_GUIDE } from "../data/cfopCross";
import { F2L_DIAGRAM_DATA } from "../data/f2lDiagramData";
import { F2LCaseDiagram } from "./F2LCaseDiagram";
import {
  CMLL_42_CASES,
  CMLL_CASE_ALIASES,
  ROUX_FB_EXAMPLES,
  ROUX_SB_EXAMPLES,
  ROUX_LSE_CASES,
  type CMLLCase,
} from "../data/roux";
import { CMLLCaseDiagram } from "./CMLLCaseDiagram";
import {
  ZZ_EO_RULES,
  ZZ_EOCROSS_EXAMPLES,
  ZZ_F2L_CASES,
  ZZ_OCLL_CASES,
} from "../data/zz";
import { BEGINNER_STAGES } from "../data/beginnerLbl";
import { ZZF2LDiagram } from "./ZZF2LDiagram";
import { LBLCaseDiagram } from "./LBLCaseDiagram";
import { algorithmCases } from "../data/cases";
import { CaseDiagram } from "./CaseDiagram";
import { CaseDetail } from "./CaseDetail";
import { twoLookStages, roleCase } from "../twoLook";
import { matchesCase, sortCases } from "../browsing";
import { loadImported, asVariant } from "../../imports/runtime";
import type { ImportedCase } from "../../imports/validation";
import type { ExecutionTarget } from "../../execution/exercises";

const CubeViewer = lazy(() =>
  import("./CubeViewer").catch(() => ({
    default: () => (
      <p role="status" className="viewer-loading">
        Cube could not load. The diagram and notation remain available; reload
        to try again.
      </p>
    ),
  })),
);

const CFOP_STAGES: readonly StageNavOption[] = [
  { id: "cross", label: "1. Cross", sublabel: "Overview" },
  { id: "f2l", label: "2. F2L", sublabel: "41 Cases" },
  { id: "oll", label: "3. OLL", sublabel: "57 Cases" },
  { id: "pll", label: "4. PLL", sublabel: "21 Cases" },
];

const ROUX_STAGES: readonly StageNavOption[] = [
  { id: "fb", label: "1. First Block (FB)" },
  { id: "sb", label: "2. Second Block (SB)" },
  { id: "cmll", label: "3. CMLL", sublabel: "42 Cases" },
  { id: "lse", label: "4. Last Six Edges (LSE)" },
];

const ZZ_STAGES: readonly StageNavOption[] = [
  { id: "eocross", label: "1. EOCross", sublabel: "Rules & Examples" },
  { id: "f2l", label: "2. ZZ F2L", sublabel: "12 Rotationless Cases" },
  { id: "ll", label: "3. Last Layer", sublabel: "OCLL & PLL" },
];

interface Props {
  method: SolvingMethod;
  onBack: () => void;
  openFamily: (familyId: string, variant?: "full" | "two") => void;
  onExecution?: (target: ExecutionTarget) => void;
  onPractice?: (id: string) => void;
  visible?: boolean;
  viewerAllowed?: boolean;
  routeStage?: string;
  routeCollection?: string;
  routeCaseId?: string;
  onNavigateRoute?: (path: string, replace?: boolean) => void;
}

export function InteractiveMethodWorkspace({
  method,
  onBack,
  openFamily: _openFamily,
  onExecution,
  onPractice,
  visible = true,
  viewerAllowed = true,
  routeStage,
  routeCollection,
  routeCaseId,
  onNavigateRoute,
}: Props) {
  void _openFamily;

  function pushRoute(
    stage: string,
    collectionName?: string | null,
    caseId?: string | null,
    replace = false,
  ) {
    if (!onNavigateRoute) return;
    const parts = ["/algorithms", encodeURIComponent(method.id), encodeURIComponent(stage)];
    if (collectionName) {
      parts.push(encodeURIComponent(collectionName));
      if (caseId) {
        parts.push(encodeURIComponent(caseId));
      }
    }
    onNavigateRoute(parts.join("/"), replace);
  }

  // CFOP state
  const [cfopStage, setCfopStage] = useState<"cross" | "f2l" | "oll" | "pll">(() =>
    method.id === "cfop" &&
    (routeStage === "cross" || routeStage === "f2l" || routeStage === "oll" || routeStage === "pll")
      ? routeStage
      : "f2l",
  );
  const [f2lGroupFilter, setF2lGroupFilter] = useState("all");
  const [selectedF2lCaseId, setSelectedF2lCaseId] = useState<string | null>(() =>
    method.id === "cfop" && routeStage === "f2l" ? routeCaseId ?? null : null,
  );
  const [f2lCopied, setF2lCopied] = useState(false);
  const f2lGridScroll = useRef(0);

  // Shared variant state for in-stage OLL & PLL
  const [look, setLook] = useState<"full" | "two">(() =>
    routeCollection === "two" || routeCollection === "full" ? routeCollection : "full",
  );
  const [favoritesOnly, setFavoritesOnly] = useState(false);

  // OLL in-stage state
  const [ollSubgroup, setOllSubgroup] = useState("all");
  const [ollQuery, setOllQuery] = useState("");
  const [ollSort, setOllSort] = useState<"number" | "group">("number");
  const [ollTwoLookStep, setOllTwoLookStep] = useState<0 | 1>(0);
  const [selectedOllCaseId, setSelectedOllCaseId] = useState<string | null>(() =>
    method.id === "cfop" && routeStage === "oll" ? routeCaseId ?? null : null,
  );
  const ollGridScroll = useRef(0);

  // PLL in-stage state
  const [pllSubgroup, setPllSubgroup] = useState("all");
  const [pllQuery, setPllQuery] = useState("");
  const [pllSort, setPllSort] = useState<"number" | "group">("number");
  const [pllTwoLookStep, setPllTwoLookStep] = useState<0 | 1>(0);
  const [selectedPllCaseId, setSelectedPllCaseId] = useState<string | null>(() =>
    (method.id === "cfop" && routeStage === "pll") ||
    (method.id === "zz" && routeStage === "ll" && routeCollection === "pll")
      ? routeCaseId ?? null
      : null,
  );
  const pllGridScroll = useRef(0);

  // Roux state
  const [rouxStage, setRouxStage] = useState<"fb" | "sb" | "cmll" | "lse">(() =>
    method.id === "roux" &&
    (routeStage === "fb" || routeStage === "sb" || routeStage === "cmll" || routeStage === "lse")
      ? routeStage
      : "cmll",
  );
  const [cmllGroupFilter, setCmllGroupFilter] = useState<string>("all");
  const [selectedCmllCaseId, setSelectedCmllCaseId] = useState<string | null>(() =>
    method.id === "roux" && routeStage === "cmll" ? routeCaseId ?? null : null,
  );
  const [cmllCopied, setCmllCopied] = useState(false);
  const cmllGridScroll = useRef(0);
  const [lseSubstep, setLseSubstep] = useState<"all" | "4a-eo" | "4b-ulur" | "4c-m-slice">(
    "all",
  );

  // ZZ state
  const [zzStage, setZzStage] = useState<"eocross" | "f2l" | "ll">(() =>
    method.id === "zz" &&
    (routeStage === "eocross" || routeStage === "f2l" || routeStage === "ll")
      ? routeStage
      : "eocross",
  );
  const [zzF2lSlotFilter, setZzF2lSlotFilter] = useState<string>("all");
  const [selectedZzF2lCaseId, setSelectedZzF2lCaseId] = useState<string | null>(() =>
    method.id === "zz" && routeStage === "f2l" ? routeCaseId ?? null : null,
  );
  const [zzF2lCopied, setZzF2lCopied] = useState(false);
  const zzF2lGridScroll = useRef(0);
  const [zzLlTab, setZzLlTab] = useState<"ocll" | "pll">(() =>
    method.id === "zz" && routeStage === "ll" && routeCollection === "pll" ? "pll" : "ocll",
  );
  const [selectedZzOcllCaseId, setSelectedZzOcllCaseId] = useState<string | null>(() =>
    method.id === "zz" && routeStage === "ll" && routeCollection !== "pll"
      ? routeCaseId ?? null
      : null,
  );
  const [zzOcllCopied, setZzOcllCopied] = useState(false);
  const zzOcllGridScroll = useRef(0);

  // Beginner LBL state
  const [lblStageId, setLblStageId] = useState<string>(() =>
    method.id === "lbl" && routeStage && BEGINNER_STAGES.some((s) => s.id === routeStage)
      ? routeStage
      : "cross",
  );
  const [selectedLblSituationId, setSelectedLblSituationId] = useState<string | null>(() =>
    method.id === "lbl" && routeStage ? routeCaseId ?? null : null,
  );
  const [lblCopied, setLblCopied] = useState(false);
  const lblGridScroll = useRef(0);

  const routeSyncKey = visible
    ? `${method.id}|${routeStage ?? ""}|${routeCollection ?? ""}|${routeCaseId ?? ""}`
    : null;
  const [lastRouteSyncKey, setLastRouteSyncKey] = useState<string | null>(routeSyncKey);
  if (routeSyncKey !== null && routeSyncKey !== lastRouteSyncKey) {
    setLastRouteSyncKey(routeSyncKey);
    if (!routeStage) {
      setSelectedF2lCaseId(null);
      setSelectedOllCaseId(null);
      setSelectedPllCaseId(null);
      setSelectedCmllCaseId(null);
      setSelectedZzF2lCaseId(null);
      setSelectedZzOcllCaseId(null);
      setSelectedLblSituationId(null);
    } else if (method.id === "cfop") {
      if (routeStage === "cross" || routeStage === "f2l" || routeStage === "oll" || routeStage === "pll") {
        setCfopStage(routeStage);
      }
      setSelectedF2lCaseId(routeStage === "f2l" ? routeCaseId ?? null : null);
      if (routeCollection === "two" || routeCollection === "full") {
        setLook(routeCollection);
      }
      setSelectedOllCaseId(routeStage === "oll" ? routeCaseId ?? null : null);
      setSelectedPllCaseId(routeStage === "pll" ? routeCaseId ?? null : null);
    } else if (method.id === "roux") {
      if (routeStage === "fb" || routeStage === "sb" || routeStage === "cmll" || routeStage === "lse") {
        setRouxStage(routeStage);
      }
      setSelectedCmllCaseId(routeStage === "cmll" ? routeCaseId ?? null : null);
    } else if (method.id === "zz") {
      if (routeStage === "eocross" || routeStage === "f2l" || routeStage === "ll") {
        setZzStage(routeStage);
      }
      setSelectedZzF2lCaseId(routeStage === "f2l" ? routeCaseId ?? null : null);
      if (routeStage === "ll") {
        const nextTab = routeCollection === "pll" ? "pll" : "ocll";
        setZzLlTab(nextTab);
        setSelectedPllCaseId(nextTab === "pll" ? routeCaseId ?? null : null);
        setSelectedZzOcllCaseId(nextTab === "ocll" ? routeCaseId ?? null : null);
      } else {
        setSelectedPllCaseId(null);
        setSelectedZzOcllCaseId(null);
      }
    } else if (method.id === "lbl") {
      if (BEGINNER_STAGES.some((s) => s.id === routeStage)) {
        setLblStageId(routeStage);
      }
      setSelectedLblSituationId(routeCaseId ?? null);
    }
  }

  const isCfopCaseDetailOpen = Boolean(selectedF2lCaseId || selectedOllCaseId || selectedPllCaseId);
  const isRouxCaseDetailOpen = Boolean(selectedCmllCaseId);
  const isZzCaseDetailOpen = Boolean(
    selectedZzF2lCaseId ||
      selectedZzOcllCaseId ||
      (method.id === "zz" && zzStage === "ll" && zzLlTab === "pll" && selectedPllCaseId),
  );
  const isLblCaseDetailOpen = Boolean(selectedLblSituationId);
  const isCaseDetailOpen =
    isCfopCaseDetailOpen ||
    isRouxCaseDetailOpen ||
    isZzCaseDetailOpen ||
    isLblCaseDetailOpen;

  const activeStageKey =
    method.id === "cfop"
      ? `cfop:${cfopStage}`
      : method.id === "roux"
        ? `roux:${rouxStage}`
        : method.id === "zz"
          ? `zz:${zzStage}:${zzLlTab}`
          : `lbl:${lblStageId}`;
  const prevDetailOpenRef = useRef(isCaseDetailOpen);
  const prevStageKeyRef = useRef(activeStageKey);
  useEffect(() => {
    const wasDetail = prevDetailOpenRef.current;
    const prevStageKey = prevStageKeyRef.current;
    prevDetailOpenRef.current = isCaseDetailOpen;
    prevStageKeyRef.current = activeStageKey;
    if (wasDetail && !isCaseDetailOpen && prevStageKey === activeStageKey) {
      const targetScroll =
        method.id === "cfop"
          ? cfopStage === "oll"
            ? ollGridScroll.current
            : cfopStage === "pll"
              ? pllGridScroll.current
              : cfopStage === "f2l"
                ? f2lGridScroll.current
                : 0
          : method.id === "roux"
            ? rouxStage === "cmll"
              ? cmllGridScroll.current
              : 0
            : method.id === "zz"
              ? zzStage === "f2l"
                ? zzF2lGridScroll.current
                : zzStage === "ll" && zzLlTab === "pll"
                  ? pllGridScroll.current
                  : zzOcllGridScroll.current
              : lblGridScroll.current;
      window.scrollTo({ top: targetScroll, behavior: "instant" });
    }
  }, [isCaseDetailOpen, activeStageKey, method.id, cfopStage, rouxStage, zzStage, zzLlTab]);

  // Loaded imported datasets for canonical primary algorithms and execution compatibility
  const [f2lImported, setF2lImported] = useState<ImportedCase[]>([]);
  const [f2lStatus, setF2lStatus] = useState<"loading" | "ready" | "error">("loading");
  const [f2lRetry, setF2lRetry] = useState(0);
  const f2lRequestSeq = useRef(0);
  const [cmllImported, setCmllImported] = useState<ImportedCase[]>([]);
  const [importedFavorites, setImportedFavorites] = useState<string[]>(() => {
    try {
      const v: unknown = JSON.parse(
        localStorage.getItem("cubelab-imported-favorites") ?? "[]",
      );
      return Array.isArray(v)
        ? v.filter((x): x is string => typeof x === "string")
        : [];
    } catch {
      return [];
    }
  });

  const [nativeFavorites, setNativeFavorites] = useState<string[]>(() => {
    try {
      const v: unknown = JSON.parse(
        localStorage.getItem("cubelab-algorithm-favorites") ?? "null",
      );
      if (
        v &&
        typeof v === "object" &&
        "caseIds" in v &&
        Array.isArray((v as { caseIds: unknown }).caseIds)
      ) {
        return (v as { caseIds: string[] }).caseIds.filter(
          (x) => typeof x === "string",
        );
      }
      return [];
    } catch {
      return [];
    }
  });

  const [favoriteNotice, setFavoriteNotice] = useState<string | null>(null);

  function toggleNativeFav(id: string) {
    const next = nativeFavorites.includes(id)
      ? nativeFavorites.filter((x) => x !== id)
      : [...nativeFavorites, id];
    setNativeFavorites(next);
    try {
      localStorage.setItem(
        "cubelab-algorithm-favorites",
        JSON.stringify({ version: 1, caseIds: next }),
      );
      setFavoriteNotice(null);
    } catch {
      setFavoriteNotice("Favorites changed for this visit. Your browser could not save them.");
    }
  }

  useEffect(() => {
    let stale = false;
    const reqSeq = ++f2lRequestSeq.current;
    void loadImported("f2l", f2lRetry > 0)
      .then((rows) => {
        if (!stale && reqSeq === f2lRequestSeq.current) {
          setF2lImported(rows);
          setF2lStatus("ready");
        }
      })
      .catch(() => {
        if (!stale && reqSeq === f2lRequestSeq.current) {
          setF2lImported([]);
          setF2lStatus("error");
        }
      });
    return () => {
      stale = true;
    };
  }, [f2lRetry]);

  useEffect(() => {
    let stale = false;
    void loadImported("cmll")
      .then((rows) => {
        if (!stale) setCmllImported(rows);
      })
      .catch(() => {});
    return () => {
      stale = true;
    };
  }, []);

  function retryLoadF2l() {
    setF2lStatus("loading");
    setF2lRetry((n) => n + 1);
  }

  function toggleImportedFav(id: string) {
    const next = importedFavorites.includes(id)
      ? importedFavorites.filter((x) => x !== id)
      : [...importedFavorites, id];
    setImportedFavorites(next);
    try {
      localStorage.setItem("cubelab-imported-favorites", JSON.stringify(next));
      setFavoriteNotice(null);
    } catch {
      setFavoriteNotice("Favorites changed for this visit. Your browser could not save them.");
    }
  }

  // Active 3D demo modal for stage overviews
  const [active3dDemo, setActive3dDemo] = useState<{
    title: string;
    moves: string;
    setup: string;
    explanation?: string;
    completionLabel?: string;
  } | null>(null);

  // CFOP F2L Cases list from precomputed diagram data
  const f2lCases = useMemo(() => {
    return Object.keys(F2L_DIAGRAM_DATA).map((id, index) => {
      const num = index + 1;
      let group = "Basic cases";
      if (num <= 4) group = "Basic cases";
      else if (num <= 12) group = "Same colour on top";
      else if (num <= 20) group = "Different colours on top";
      else if (num <= 28) group = "White facing up";
      else if (num <= 34) group = "Corner in slot";
      else group = "Both in slot";
      return { id, name: `F2L ${num}`, num, group };
    });
  }, []);

  const filteredF2lCases = useMemo(() => {
    if (f2lGroupFilter === "all") return f2lCases;
    return f2lCases.filter((c) => c.group === f2lGroupFilter);
  }, [f2lCases, f2lGroupFilter]);

  // Selected F2L Case full details
  const activeF2lCaseItem = useMemo(() => {
    if (!selectedF2lCaseId) return null;
    return f2lCases.find((c) => c.id === selectedF2lCaseId) || null;
  }, [selectedF2lCaseId, f2lCases]);

  const activeF2lImportedCase = useMemo(() => {
    if (!selectedF2lCaseId) return null;
    return f2lImported.find((c) => c.id === selectedF2lCaseId) || null;
  }, [selectedF2lCaseId, f2lImported]);

  const activeF2lVariant = useMemo<AlgorithmVariant | null>(() => {
    if (
      f2lStatus !== "ready" ||
      !activeF2lImportedCase ||
      activeF2lImportedCase.variants.length === 0
    ) {
      return null;
    }
    const primary = activeF2lImportedCase.variants[0];
    return {
      ...asVariant(primary),
      holding: primary.holding || "Alg 1a - FR slot",
    } as AlgorithmVariant;
  }, [f2lStatus, activeF2lImportedCase]);

  // Roux CMLL cases
  const filteredCmllCases = useMemo(() => {
    if (cmllGroupFilter === "all") return CMLL_42_CASES;
    return CMLL_42_CASES.filter((c) => c.group === cmllGroupFilter);
  }, [cmllGroupFilter]);

  const activeCmllCaseItem = useMemo(() => {
    if (!selectedCmllCaseId) return null;
    const resolvedId = CMLL_CASE_ALIASES[selectedCmllCaseId] || selectedCmllCaseId;
    return CMLL_42_CASES.find((c) => c.id === resolvedId) || null;
  }, [selectedCmllCaseId]);

  const activeCmllMappedCase = useMemo(() => {
    if (!activeCmllCaseItem) return null;
    return (
      cmllImported.find(
        (imp) =>
          imp.name.toLowerCase() === activeCmllCaseItem.name.toLowerCase() ||
          imp.group.toLowerCase().includes(activeCmllCaseItem.groupName.toLowerCase()),
      ) || null
    );
  }, [activeCmllCaseItem, cmllImported]);

  // 2-Look collections for in-stage OLL & PLL
  const ollTwoLookStages = useMemo(() => twoLookStages.filter((s) => s.familyId === "oll"), []);
  const pllTwoLookStages = useMemo(() => twoLookStages.filter((s) => s.familyId === "pll"), []);

  // CFOP OLL Cases
  const ollCases = useMemo(() => {
    return algorithmCases.filter((c) => c.familyId === "oll");
  }, []);

  const filteredOllCases = useMemo(() => {
    let list = ollCases;
    if (ollSubgroup !== "all") {
      list = list.filter((c) => c.subgroup === ollSubgroup);
    }
    if (favoritesOnly) {
      list = list.filter((c) => nativeFavorites.includes(c.id));
    }
    if (ollQuery.trim()) {
      list = list.filter((c) => matchesCase(c, ollQuery, method.name));
    }
    return sortCases(list, ollSort);
  }, [ollCases, ollSubgroup, favoritesOnly, nativeFavorites, ollQuery, ollSort, method.name]);

  const activeOllCase = useMemo(() => {
    if (!selectedOllCaseId) return null;
    if (look === "two") {
      const stage = ollTwoLookStages[ollTwoLookStep];
      const role = stage?.roles.find((r) => r.caseId === selectedOllCaseId);
      if (role) return roleCase(role);
    }
    return ollCases.find((c) => c.id === selectedOllCaseId) || null;
  }, [selectedOllCaseId, ollCases, look, ollTwoLookStages, ollTwoLookStep]);

  // CFOP PLL Cases
  const pllCases = useMemo(() => {
    return algorithmCases.filter((c) => c.familyId === "pll");
  }, []);

  const filteredPllCases = useMemo(() => {
    let list = pllCases;
    if (pllSubgroup !== "all") {
      list = list.filter((c) => c.subgroup === pllSubgroup);
    }
    if (favoritesOnly) {
      list = list.filter((c) => nativeFavorites.includes(c.id));
    }
    if (pllQuery.trim()) {
      list = list.filter((c) => matchesCase(c, pllQuery, method.name));
    }
    return sortCases(list, pllSort);
  }, [pllCases, pllSubgroup, favoritesOnly, nativeFavorites, pllQuery, pllSort, method.name]);

  const activePllCase = useMemo(() => {
    if (!selectedPllCaseId) return null;
    if (look === "two") {
      const stage = pllTwoLookStages[pllTwoLookStep];
      const role = stage?.roles.find((r) => r.caseId === selectedPllCaseId);
      if (role) return roleCase(role);
    }
    return pllCases.find((c) => c.id === selectedPllCaseId) || null;
  }, [selectedPllCaseId, pllCases, look, pllTwoLookStages, pllTwoLookStep]);

  // Roux LSE Cases
  const filteredLseCases = useMemo(() => {
    if (lseSubstep === "all") return ROUX_LSE_CASES;
    return ROUX_LSE_CASES.filter((c) => c.substep === lseSubstep);
  }, [lseSubstep]);

  // ZZ Memoized Items
  const filteredZzF2lCases = useMemo(() => {
    if (zzF2lSlotFilter === "all") return ZZ_F2L_CASES;
    return ZZ_F2L_CASES.filter((c) => c.slot === zzF2lSlotFilter);
  }, [zzF2lSlotFilter]);

  const activeZzF2lCase = useMemo(() => {
    if (!selectedZzF2lCaseId) return null;
    return ZZ_F2L_CASES.find((c) => c.id === selectedZzF2lCaseId) || null;
  }, [selectedZzF2lCaseId]);

  const activeZzOcllCase = useMemo(() => {
    if (!selectedZzOcllCaseId) return null;
    return ZZ_OCLL_CASES.find((c) => c.id === selectedZzOcllCaseId) || null;
  }, [selectedZzOcllCaseId]);

  const ZZ_OCLL_MAP: Record<string, string> = {
    "zz-ocll-sune": "oll-27",
    "zz-ocll-antisune": "oll-26",
    "zz-ocll-h": "oll-21",
    "zz-ocll-pi": "oll-22",
    "zz-ocll-u": "oll-23",
    "zz-ocll-t": "oll-24",
    "zz-ocll-l": "oll-25",
  };

  const activeZzOcllOllCase = useMemo(() => {
    if (!selectedZzOcllCaseId) return null;
    const targetOllId = ZZ_OCLL_MAP[selectedZzOcllCaseId];
    return algorithmCases.find((c) => c.id === targetOllId) || null;
  }, [selectedZzOcllCaseId]);

  // Beginner LBL Memoized Items
  const currentLblStage = useMemo(() => {
    return BEGINNER_STAGES.find((s) => s.id === lblStageId) || BEGINNER_STAGES[0];
  }, [lblStageId]);

  const activeLblSituation = useMemo(() => {
    if (!selectedLblSituationId) return null;
    return (
      currentLblStage.situations.find((s) => s.id === selectedLblSituationId) ||
      BEGINNER_STAGES.flatMap((s) => s.situations).find((s) => s.id === selectedLblSituationId) ||
      null
    );
  }, [selectedLblSituationId, currentLblStage]);

  // Copy helper
  async function copyText(text: string, setCopied: (v: boolean) => void) {
    try {
      await navigator.clipboard.writeText(text);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      // Clipboard write failed
    }
  }

  const stageNavConfig =
    method.id === "cfop"
      ? {
          stages: CFOP_STAGES,
          activeStage: cfopStage,
          onSelectStage: (stageId: string) => {
            if (stageId === "cross") {
              setCfopStage("cross");
              setSelectedF2lCaseId(null);
              setSelectedOllCaseId(null);
              setSelectedPllCaseId(null);
              pushRoute("cross");
            } else if (stageId === "f2l") {
              setCfopStage("f2l");
              setSelectedOllCaseId(null);
              setSelectedPllCaseId(null);
              pushRoute("f2l", "full");
            } else if (stageId === "oll") {
              setCfopStage("oll");
              setSelectedF2lCaseId(null);
              setSelectedPllCaseId(null);
              pushRoute("oll", look);
            } else if (stageId === "pll") {
              setCfopStage("pll");
              setSelectedF2lCaseId(null);
              setSelectedOllCaseId(null);
              pushRoute("pll", look);
            }
          },
        }
      : method.id === "roux"
        ? {
            stages: ROUX_STAGES,
            activeStage: rouxStage,
            onSelectStage: (stageId: string) => {
              if (stageId === "fb" || stageId === "sb" || stageId === "lse") {
                setRouxStage(stageId);
                setSelectedCmllCaseId(null);
                pushRoute(stageId);
              } else if (stageId === "cmll") {
                setRouxStage("cmll");
                pushRoute("cmll", "full");
              }
            },
          }
        : method.id === "zz"
          ? {
              stages: ZZ_STAGES,
              activeStage: zzStage,
              ariaLabel: "ZZ Method Stages",
              onSelectStage: (stageId: string) => {
                if (stageId === "eocross") {
                  setZzStage("eocross");
                  setSelectedZzF2lCaseId(null);
                  setSelectedZzOcllCaseId(null);
                  setSelectedPllCaseId(null);
                  pushRoute("eocross");
                } else if (stageId === "f2l") {
                  setZzStage("f2l");
                  setSelectedZzOcllCaseId(null);
                  setSelectedPllCaseId(null);
                  pushRoute("f2l", "full");
                } else if (stageId === "ll") {
                  setZzStage("ll");
                  setSelectedZzF2lCaseId(null);
                  pushRoute("ll", zzLlTab);
                }
              },
            }
          : {
              stages: BEGINNER_STAGES.map((s) => ({ id: s.id, label: s.shortName })),
              activeStage: lblStageId,
              ariaLabel: "Beginner 7 Stages",
              onSelectStage: (stageId: string) => {
                setLblStageId(stageId);
                setSelectedLblSituationId(null);
                pushRoute(stageId, "full");
              },
            };

  return (
    <article className="method-workspace" aria-labelledby="method-workspace-title">
      <MethodOverview
        method={method}
        onBack={onBack}
        hideHeader={isCaseDetailOpen}
        stages={stageNavConfig.stages}
        activeStage={stageNavConfig.activeStage}
        onSelectStage={stageNavConfig.onSelectStage}
        stageAriaLabel={stageNavConfig.ariaLabel}
      />

      {favoriteNotice && (
        <p role="status" className="library-note">
          {favoriteNotice}
        </p>
      )}
      <div className="method-guide-view">
        <ol className="stage-list" style={{ display: "none" }} aria-hidden="true">
          {method.stages.map((s) => (
            <li key={s.id}>{s.name}</li>
          ))}
        </ol>

        {/* ================= CFOP WORKSPACE ================= */}
        {method.id === "cfop" && (
          <div className="cfop-workspace">

            {/* Stage 1: Cross */}
            {cfopStage === "cross" && (
              <section className="method-stage-section">
                <header className="stage-section-header">
                  <h2>{CFOP_CROSS_GUIDE.title}</h2>
                  <p>{CFOP_CROSS_GUIDE.overview}</p>
                </header>

                <div className="guide-rules-card">
                  <h3>Strategic Principles</h3>
                  <ul>
                    {CFOP_CROSS_GUIDE.rules.map((r, i) => (
                      <li key={i}>{r}</li>
                    ))}
                  </ul>
                </div>

                <h3>Verified Cross Techniques & 3D Demonstrations</h3>
                <div className="cross-examples-grid">
                  {CFOP_CROSS_GUIDE.examples.map((ex) => (
                    <div key={ex.id} className="cross-example-card">
                      <div className="example-header">
                        <h4>{ex.name}</h4>
                        <code className="example-moves">{ex.solution}</code>
                      </div>
                      <p className="example-situation">{ex.situation}</p>
                      <p className="example-explanation">{ex.explanation}</p>
                      <button
                        className="secondary-button demo-btn"
                        onClick={() =>
                          setActive3dDemo({
                            title: ex.name,
                            moves: ex.solution,
                            setup: ex.setup,
                            explanation: ex.explanation,
                          })
                        }
                      >
                        <Play size={14} /> Watch 3D Demo
                      </button>
                    </div>
                  ))}
                </div>
              </section>
            )}

            {/* Stage 2: F2L */}
            {cfopStage === "f2l" && (
              <section className="method-stage-section">
                {!selectedF2lCaseId ? (
                  <>
                    <header className="stage-section-header">
                      <h2>CFOP Stage 2 · First Two Layers (F2L)</h2>
                      <p>
                        Simultaneously solve the 4 corner-edge pairs into their respective slots. Below
                        are all 41 standard cases with unified 2.5D isometric recognition diagrams highlighting
                        the target pieces and slot. Click any case to view algorithms, 3D playback, and execution training.
                      </p>
                    </header>

                    {/* Group Filters */}
                    <div className="f2l-filter-bar" role="toolbar" aria-label="F2L case filters">
                      {[
                        { id: "all", label: "All 41 Cases" },
                        { id: "Basic cases", label: "Basic (4)" },
                        { id: "Same colour on top", label: "Same on Top (8)" },
                        { id: "Different colours on top", label: "Different on Top (8)" },
                        { id: "White facing up", label: "White on Top (8)" },
                        { id: "Corner in slot", label: "Corner in Slot (6)" },
                        { id: "Both in slot", label: "Pieces in Slot (7)" },
                      ].map((g) => (
                        <button
                          key={g.id}
                          className={`filter-btn ${f2lGroupFilter === g.id ? "active" : ""}`}
                          onClick={() => setF2lGroupFilter(g.id)}
                        >
                          {g.label}
                        </button>
                      ))}
                    </div>

                    {/* F2L Case Grid with 2.5D Isometric Diagrams */}
                    <div className="f2l-grid">
                      {filteredF2lCases.map((c) => (
                        <button
                          key={c.id}
                          className="f2l-card case-tile"
                          aria-label={`Open ${c.name}`}
                          onClick={() => {
                            f2lGridScroll.current = window.scrollY;
                            setF2lCopied(false);
                            setSelectedF2lCaseId(c.id);
                            pushRoute("f2l", "full", c.id);
                            window.scrollTo({ top: 0, behavior: "instant" });
                          }}
                        >
                          <div className="f2l-card-preview">
                            <F2LCaseDiagram caseId={c.id} name={c.name} size={110} />
                          </div>
                          <div className="f2l-card-info">
                            <span className="f2l-case-title">{c.name}</span>
                            <span className="f2l-case-group">{c.group}</span>
                          </div>
                        </button>
                      ))}
                    </div>
                  </>
                ) : activeF2lCaseItem ? (
                  /* ================= F2L IN-STAGE CASE DETAIL ================= */
                  <div className="in-stage-case-detail case-detail">
                    {/* Navigation Bar */}
                    <div className="case-detail-navigation">
                      <button
                        className="text-button back-control"
                        onClick={() => {
                          setF2lCopied(false);
                          setSelectedF2lCaseId(null);
                          pushRoute("f2l", "full");
                        }}
                      >
                        <ArrowLeft size={16} /> Back to F2L cases
                      </button>
                      <div>
                        {(() => {
                          const idx = filteredF2lCases.findIndex((c) => c.id === selectedF2lCaseId);
                          return (
                            <>
                              <button
                                className="icon-button"
                                aria-label="Previous case"
                                disabled={idx <= 0}
                                onClick={() => {
                                  if (idx > 0) {
                                    const prevId = filteredF2lCases[idx - 1].id;
                                    setF2lCopied(false);
                                    setSelectedF2lCaseId(prevId);
                                    pushRoute("f2l", "full", prevId);
                                  }
                                }}
                              >
                                <ChevronLeft size={20} />
                              </button>
                              <button
                                className="icon-button"
                                aria-label="Next case"
                                disabled={idx >= filteredF2lCases.length - 1}
                                onClick={() => {
                                  if (idx < filteredF2lCases.length - 1) {
                                    const nextId = filteredF2lCases[idx + 1].id;
                                    setF2lCopied(false);
                                    setSelectedF2lCaseId(nextId);
                                    pushRoute("f2l", "full", nextId);
                                  }
                                }}
                              >
                                <ChevronRight size={20} />
                              </button>
                            </>
                          );
                        })()}
                      </div>
                    </div>

                    {/* Case Heading */}
                    <div className="case-detail-heading">
                      <div>
                        <h2>
                          {activeF2lCaseItem.name}
                          <span>{activeF2lCaseItem.group}</span>
                        </h2>
                        <p>Front-right pair · cross and other three slots solved.</p>
                      </div>
                      <button
                        className={`icon-button favorite-button ${importedFavorites.includes(activeF2lCaseItem.id) ? "saved" : ""}`}
                        aria-label={`${importedFavorites.includes(activeF2lCaseItem.id) ? "Remove" : "Add"} ${activeF2lCaseItem.name} ${importedFavorites.includes(activeF2lCaseItem.id) ? "from" : "to"} favorites`}
                        aria-pressed={importedFavorites.includes(activeF2lCaseItem.id)}
                        onClick={() => toggleImportedFav(activeF2lCaseItem.id)}
                      >
                        <Star
                          size={21}
                          fill={importedFavorites.includes(activeF2lCaseItem.id) ? "currentColor" : "none"}
                        />
                      </button>
                    </div>

                    {/* Detail Layout */}
                    <div className="case-detail-layout">
                      <div className="case-information">
                        {/* Large 2.5D Diagram */}
                        <div className="recognition-diagram">
                          <F2LCaseDiagram
                            caseId={activeF2lCaseItem.id}
                            name={activeF2lCaseItem.name}
                            size={180}
                          />
                          <p>
                            Isometric 2.5D view · FR slot highlighted
                            <br />
                            Yellow U · white D · green F · red R
                          </p>
                        </div>

                        {/* Algorithm Section */}
                        <div className="algorithm-heading">
                          <h3>Recommended algorithm</h3>
                          {activeF2lVariant && (
                            <button
                              className="text-button"
                              onClick={() => void copyText(activeF2lVariant.notation, setF2lCopied)}
                              aria-label="Copy algorithm"
                            >
                              {f2lCopied ? <Check size={16} /> : <Copy size={16} />}{" "}
                              {f2lCopied ? "Copied" : "Copy"}
                            </button>
                          )}
                        </div>

                        {f2lStatus === "loading" ? (
                          <>
                            <div
                              className="algorithm-loading-placeholder"
                              role="status"
                              aria-live="polite"
                              data-testid="f2l-algorithm-loading"
                            >
                              <span className="algorithm-skeleton-bar" aria-hidden="true" />
                              <span className="sr-only">Loading verified primary algorithm…</span>
                            </div>
                            <p className="library-note">Loading verified algorithm and setup…</p>
                          </>
                        ) : !activeF2lVariant ? (
                          <div
                            className="algorithm-error-state"
                            role="alert"
                            data-testid="f2l-algorithm-error"
                          >
                            <p>
                              {f2lStatus === "error"
                                ? "Could not load the verified F2L algorithm. Check your connection and try again."
                                : "Verified primary algorithm is unavailable for this case."}
                            </p>
                            <button type="button" className="text-button" onClick={retryLoadF2l}>
                              Retry loading algorithm
                            </button>
                          </div>
                        ) : (
                          <>
                            <p className="algorithm-notation" data-testid="algorithm-notation">
                              {activeF2lVariant.notation}
                            </p>

                            <p className="library-note">
                              {(activeF2lVariant as unknown as { holding?: string }).holding ||
                                activeF2lVariant.orientation ||
                                "Alg 1a - FR slot"}
                            </p>

                            {onExecution && (
                              <button
                                className="text-button"
                                onClick={() =>
                                  onExecution({
                                    family: "f2l",
                                    caseId: activeF2lCaseItem.id,
                                    variantId: activeF2lVariant.id,
                                  })
                                }
                              >
                                <Zap size={15} /> Practice Execution
                              </button>
                            )}

                            <details className="case-conventions">
                              <summary>Setup & verification</summary>
                              <p>Apply this setup to a solved cube:</p>
                              <p className="setup-notation">{activeF2lVariant.setup}</p>
                              <p>
                                The source case signature matches a second collection. Stage prerequisites,
                                AUF and declared partial goal are verified with cubing.js simulator checks.
                              </p>
                            </details>
                          </>
                        )}
                      </div>

                      {/* 3D Interactive Player */}
                      {viewerAllowed &&
                        (f2lStatus === "loading" ? (
                          <p className="viewer-loading" role="status">
                            Loading interactive cube…
                          </p>
                        ) : !activeF2lVariant ? (
                          <p className="viewer-loading" role="status">
                            3D playback is unavailable until the verified algorithm loads.
                          </p>
                        ) : (
                          <Suspense
                            fallback={
                              <p className="viewer-loading" role="status">
                                Loading interactive cube…
                              </p>
                            }
                          >
                            <CubeViewer
                              key={activeF2lVariant.id}
                              variant={activeF2lVariant}
                              visible={visible && viewerAllowed}
                              completionLabel="Pair inserted · cross and other slots preserved"
                            />
                          </Suspense>
                        ))}
                    </div>
                  </div>
                ) : null}
              </section>
            )}

            {/* Stage 3: OLL */}
            {cfopStage === "oll" && (
              <section className="method-stage-section">
                {!selectedOllCaseId ? (
                  <>
                    <header className="stage-section-header">
                      <h2>CFOP Stage 3 · Orientation of the Last Layer (OLL)</h2>
                      <p>
                        Orient all last-layer edges and corners. Browse the full 57-case library below or
                        switch to 2-Look OLL for beginner and intermediate solvers.
                      </p>
                    </header>

                    {/* Accessible and legacy-compatible controls */}
                    <div className="case-toolbar" style={{ marginBottom: "1rem" }}>
                      <label className="sr-only">
                        Family
                        <select
                          aria-label="Algorithm family"
                          value={cfopStage}
                          onChange={(e) => {
                            const nextStage = e.target.value as "cross" | "f2l" | "oll" | "pll";
                            setCfopStage(nextStage);
                            setSelectedOllCaseId(null);
                            setSelectedPllCaseId(null);
                            setSelectedF2lCaseId(null);
                            pushRoute(nextStage, nextStage === "cross" ? undefined : nextStage === "f2l" ? "full" : look);
                          }}
                        >
                          <option value="cross">Cross</option>
                          <option value="f2l">F2L</option>
                          <option value="oll">OLL</option>
                          <option value="pll">PLL</option>
                        </select>
                      </label>
                      <label className="sr-only">
                        Variant
                        <select
                          aria-label="Learning variant"
                          value={look}
                          onChange={(e) => {
                            const nextLook = e.target.value as "full" | "two";
                            setLook(nextLook);
                            setSelectedOllCaseId(null);
                            setSelectedPllCaseId(null);
                            pushRoute(cfopStage, nextLook);
                          }}
                        >
                          <option value="full">Full</option>
                          <option value="two">2-Look</option>
                        </select>
                      </label>
                      <label className="sr-only">
                        Subgroup
                        <select
                          aria-label="Case subgroup"
                          value={ollSubgroup}
                          onChange={(e) => setOllSubgroup(e.target.value)}
                        >
                          <option value="all">all</option>
                          <option value="Dot">Dot</option>
                          <option value="Cross">Cross</option>
                          <option value="T-shapes">T-shapes</option>
                          <option value="P-shapes">P-shapes</option>
                          <option value="C-shapes">C-shapes</option>
                          <option value="W-shapes">W-shapes</option>
                          <option value="Fish shapes">Fish shapes</option>
                          <option value="Square shapes">Square shapes</option>
                          <option value="Lightning bolts">Lightning bolts</option>
                          <option value="Knight-move shapes">Knight-move shapes</option>
                          <option value="I-shapes">I-shapes</option>
                          <option value="L-shapes">L-shapes</option>
                          <option value="Awkward shapes">Awkward shapes</option>
                          <option value="Corners oriented">Corners oriented</option>
                        </select>
                      </label>
                      <label className="sr-only">
                        Sort
                        <select
                          aria-label="Sort cases"
                          value={ollSort}
                          onChange={(e) => setOllSort(e.target.value as "number" | "group")}
                        >
                          <option value="number">Number</option>
                          <option value="group">Group</option>
                        </select>
                      </label>
                      <div className="search-input-wrapper">
                        <Search size={16} />
                        <input
                          type="search"
                          aria-label="Search cases"
                          placeholder="Search OLL number, nickname or shape…"
                          value={ollQuery}
                          onChange={(e) => setOllQuery(e.target.value)}
                        />
                      </div>
                      <button
                        className={`favorite-filter ${favoritesOnly ? "active" : ""}`}
                        aria-label="Favorites"
                        title="Show favorite cases only"
                        aria-pressed={favoritesOnly}
                        onClick={() => setFavoritesOnly((v) => !v)}
                      >
                        <Star size={16} fill={favoritesOnly ? "currentColor" : "none"} />
                        <span>Favorites</span>
                      </button>
                      {onPractice && (
                        <button
                          type="button"
                          className="text-button"
                          onClick={() => onPractice("full-oll")}
                        >
                          Practice OLL
                        </button>
                      )}
                    </div>

                    {/* In-Stage Contextual Toggle: Full OLL vs 2-Look OLL */}
                    <div className="in-stage-toggle-row">
                      <div className="in-stage-toggle" role="tablist">
                        <button
                          role="tab"
                          aria-selected={look === "full"}
                          className={`toggle-btn ${look === "full" ? "active" : ""}`}
                          onClick={() => {
                            setLook("full");
                            setSelectedOllCaseId(null);
                            pushRoute("oll", "full");
                          }}
                        >
                          Full OLL · 57 Cases
                        </button>
                        <button
                          role="tab"
                          aria-selected={look === "two"}
                          className={`toggle-btn ${look === "two" ? "active" : ""}`}
                          onClick={() => {
                            setLook("two");
                            setSelectedOllCaseId(null);
                            pushRoute("oll", "two");
                          }}
                        >
                          2-Look OLL · 10 Cases
                        </button>
                      </div>
                    </div>

                    {look === "full" ? (
                      <>
                        {/* Subgroup Filters */}
                        <div className="f2l-filter-bar">
                          {[
                            "all",
                            "Dot",
                            "Cross",
                            "T-shapes",
                            "P-shapes",
                            "C-shapes",
                            "W-shapes",
                            "Fish shapes",
                            "Square shapes",
                            "Lightning bolts",
                            "Knight-move shapes",
                            "I-shapes",
                            "L-shapes",
                            "Awkward shapes",
                            "Corners oriented",
                          ].map((g) => (
                            <button
                              key={g}
                              className={`filter-btn ${ollSubgroup === g ? "active" : ""}`}
                              onClick={() => setOllSubgroup(g)}
                            >
                              {g === "all" ? "All 57" : g}
                            </button>
                          ))}
                        </div>

                        {/* OLL Grid */}
                        {filteredOllCases.length === 0 ? (
                          <div className="library-empty">
                            <h3>No matching cases</h3>
                            <p>
                              {favoritesOnly
                                ? "Save a case with the star in its detail, or turn off Favorites."
                                : "Try a case name, method, family or a different subgroup."}
                            </p>
                            <button
                              className="text-button"
                              onClick={() => {
                                setOllQuery("");
                                setOllSubgroup("all");
                                setFavoritesOnly(false);
                              }}
                            >
                              Reset filters
                            </button>
                          </div>
                        ) : (
                          <div className="case-grid">
                            {filteredOllCases.map((c) => (
                              <button
                                key={c.id}
                                className="case-tile"
                                aria-label={`Open ${c.name}`}
                                onClick={() => {
                                  ollGridScroll.current = window.scrollY;
                                  setSelectedOllCaseId(c.id);
                                  pushRoute("oll", "full", c.id);
                                  window.scrollTo({ top: 0, behavior: "instant" });
                                }}
                              >
                                <CaseDiagram entry={c} />
                                <div>
                                  <strong>{c.name}</strong>
                                  <span>{c.subgroup}</span>
                                </div>
                              </button>
                            ))}
                          </div>
                        )}
                      </>
                    ) : (
                      /* 2-Look OLL Stages */
                      <div className="two-look-in-stage">
                        <nav className="stage-navigation" aria-label="2-Look OLL stages">
                          {ollTwoLookStages.map((st, idx) => (
                            <button
                              key={st.id}
                              aria-pressed={ollTwoLookStep === idx}
                              className={`stage-step-btn ${ollTwoLookStep === idx ? "active" : ""}`}
                              onClick={() => {
                                setOllTwoLookStep(idx as 0 | 1);
                                setSelectedOllCaseId(null);
                              }}
                            >
                              {idx + 1}. {st.name}
                            </button>
                          ))}
                        </nav>
                        <div className="stage-summary">
                          <p>{ollTwoLookStages[ollTwoLookStep]?.prerequisite}</p>
                          <p>{ollTwoLookStages[ollTwoLookStep]?.skip}</p>
                        </div>
                        {(() => {
                          const roles = (ollTwoLookStages[ollTwoLookStep]?.roles ?? []).filter((role) => {
                            const c = algorithmCases.find((e) => e.id === role.caseId);
                            if (!c) return false;
                            if (favoritesOnly && !nativeFavorites.includes(c.id)) return false;
                            if (ollQuery.trim() && !matchesCase(c, ollQuery, method.name)) return false;
                            return true;
                          });
                          if (roles.length === 0) {
                            return (
                              <div className="library-empty">
                                <h3>No matching cases</h3>
                                <p>
                                  {favoritesOnly
                                    ? "Save a case with the star in its detail, or turn off Favorites."
                                    : "Try a case name, method, or reset your search."}
                                </p>
                                <button
                                  className="text-button"
                                  onClick={() => {
                                    setOllQuery("");
                                    setFavoritesOnly(false);
                                  }}
                                >
                                  Reset filters
                                </button>
                              </div>
                            );
                          }
                          return (
                            <div className="case-grid two-look-grid">
                              {roles.map((role) => {
                                const c = algorithmCases.find((e) => e.id === role.caseId);
                                if (!c) return null;
                                return (
                                  <button
                                    key={role.caseId}
                                    className="case-tile"
                                    aria-label={`Open ${role.name}`}
                                    onClick={() => {
                                      ollGridScroll.current = window.scrollY;
                                      setSelectedOllCaseId(role.caseId);
                                      pushRoute("oll", "two", role.caseId);
                                      window.scrollTo({ top: 0, behavior: "instant" });
                                    }}
                                  >
                                    <CaseDiagram entry={roleCase(role)} focus={ollTwoLookStages[ollTwoLookStep].id === "eo" ? "eo" : undefined} />
                                    <div>
                                      <strong>{role.name}</strong>
                                      <span>{c.name}</span>
                                    </div>
                                  </button>
                                );
                              })}
                            </div>
                          );
                        })()}
                      </div>
                    )}
                  </>
                ) : activeOllCase ? (
                  <CaseDetail
                    entry={activeOllCase}
                    stage={look === "two" ? ollTwoLookStages[ollTwoLookStep] : undefined}
                    role={look === "two" ? ollTwoLookStages[ollTwoLookStep]?.roles.find((r) => r.caseId === selectedOllCaseId) : undefined}
                    favorite={nativeFavorites.includes(activeOllCase.id)}
                    toggle={() => toggleNativeFav(activeOllCase.id)}
                    back={() => {
                      setSelectedOllCaseId(null);
                      pushRoute("oll", look);
                      window.scrollTo({ top: ollGridScroll.current, behavior: "instant" });
                    }}
                    previous={(() => {
                      if (look === "two") {
                        const roles = ollTwoLookStages[ollTwoLookStep]?.roles || [];
                        const idx = roles.findIndex((r) => r.caseId === selectedOllCaseId);
                        return idx > 0
                          ? () => {
                              const prevId = roles[idx - 1].caseId;
                              setSelectedOllCaseId(prevId);
                              pushRoute("oll", "two", prevId);
                            }
                          : null;
                      }
                      const idx = filteredOllCases.findIndex((c) => c.id === activeOllCase.id);
                      return idx > 0
                        ? () => {
                            const prevId = filteredOllCases[idx - 1].id;
                            setSelectedOllCaseId(prevId);
                            pushRoute("oll", "full", prevId);
                          }
                        : null;
                    })()}
                    next={(() => {
                      if (look === "two") {
                        const roles = ollTwoLookStages[ollTwoLookStep]?.roles || [];
                        const idx = roles.findIndex((r) => r.caseId === selectedOllCaseId);
                        return idx < roles.length - 1
                          ? () => {
                              const nextId = roles[idx + 1].caseId;
                              setSelectedOllCaseId(nextId);
                              pushRoute("oll", "two", nextId);
                            }
                          : null;
                      }
                      const idx = filteredOllCases.findIndex((c) => c.id === activeOllCase.id);
                      return idx < filteredOllCases.length - 1
                        ? () => {
                            const nextId = filteredOllCases[idx + 1].id;
                            setSelectedOllCaseId(nextId);
                            pushRoute("oll", "full", nextId);
                          }
                        : null;
                    })()}
                    visible={visible}
                    onExecution={onExecution}
                    viewerAllowed={viewerAllowed}
                  />
                ) : null}
              </section>
            )}

            {/* Stage 4: PLL */}
            {cfopStage === "pll" && (
              <section className="method-stage-section">
                {!selectedPllCaseId ? (
                  <>
                    <header className="stage-section-header">
                      <h2>CFOP Stage 4 · Permutation of the Last Layer (PLL)</h2>
                      <p>
                        Permute all last-layer pieces to complete the solve. Browse the full 21-case library
                        or toggle 2-Look PLL for corner and edge two-step permutation.
                      </p>
                    </header>

                    {/* Accessible and legacy-compatible controls */}
                    <div className="case-toolbar" style={{ marginBottom: "1rem" }}>
                      <label className="sr-only">
                        Family
                        <select
                          aria-label="Algorithm family"
                          value={cfopStage}
                          onChange={(e) => {
                            const nextStage = e.target.value as "cross" | "f2l" | "oll" | "pll";
                            setCfopStage(nextStage);
                            setSelectedOllCaseId(null);
                            setSelectedPllCaseId(null);
                            setSelectedF2lCaseId(null);
                            pushRoute(nextStage, nextStage === "cross" ? undefined : nextStage === "f2l" ? "full" : look);
                          }}
                        >
                          <option value="cross">Cross</option>
                          <option value="f2l">F2L</option>
                          <option value="oll">OLL</option>
                          <option value="pll">PLL</option>
                        </select>
                      </label>
                      <label className="sr-only">
                        Variant
                        <select
                          aria-label="Learning variant"
                          value={look}
                          onChange={(e) => {
                            const nextLook = e.target.value as "full" | "two";
                            setLook(nextLook);
                            setSelectedOllCaseId(null);
                            setSelectedPllCaseId(null);
                            pushRoute(cfopStage, nextLook);
                          }}
                        >
                          <option value="full">Full</option>
                          <option value="two">2-Look</option>
                        </select>
                      </label>
                      <label className="sr-only">
                        Subgroup
                        <select
                          aria-label="Case subgroup"
                          value={pllSubgroup}
                          onChange={(e) => setPllSubgroup(e.target.value)}
                        >
                          <option value="all">all</option>
                          <option value="Adjacent corner swap">Adjacent corner swap</option>
                          <option value="Diagonal corner swap">Diagonal corner swap</option>
                          <option value="Edges only">Edges only</option>
                          <option value="Corners only">Corners only</option>
                        </select>
                      </label>
                      <label className="sr-only">
                        Sort
                        <select
                          aria-label="Sort cases"
                          value={pllSort}
                          onChange={(e) => setPllSort(e.target.value as "number" | "group")}
                        >
                          <option value="number">Number</option>
                          <option value="group">Group</option>
                        </select>
                      </label>
                      <div className="search-input-wrapper">
                        <Search size={16} />
                        <input
                          type="search"
                          aria-label="Search cases"
                          placeholder="Search PLL case or perm…"
                          value={pllQuery}
                          onChange={(e) => setPllQuery(e.target.value)}
                        />
                      </div>
                      <button
                        className={`favorite-filter ${favoritesOnly ? "active" : ""}`}
                        aria-label="Favorites"
                        title="Show favorite cases only"
                        aria-pressed={favoritesOnly}
                        onClick={() => setFavoritesOnly((v) => !v)}
                      >
                        <Star size={16} fill={favoritesOnly ? "currentColor" : "none"} />
                        <span>Favorites</span>
                      </button>
                      {onPractice && (
                        <button
                          type="button"
                          className="text-button"
                          onClick={() => onPractice("full-pll")}
                        >
                          Practice PLL
                        </button>
                      )}
                    </div>

                    {/* In-Stage Contextual Toggle: Full PLL vs 2-Look PLL */}
                    <div className="in-stage-toggle-row">
                      <div className="in-stage-toggle" role="tablist">
                        <button
                          role="tab"
                          aria-selected={look === "full"}
                          className={`toggle-btn ${look === "full" ? "active" : ""}`}
                          onClick={() => {
                            setLook("full");
                            setSelectedPllCaseId(null);
                            pushRoute("pll", "full");
                          }}
                        >
                          Full PLL · 21 Cases
                        </button>
                        <button
                          role="tab"
                          aria-selected={look === "two"}
                          className={`toggle-btn ${look === "two" ? "active" : ""}`}
                          onClick={() => {
                            setLook("two");
                            setSelectedPllCaseId(null);
                            pushRoute("pll", "two");
                          }}
                        >
                          2-Look PLL · 6 Cases
                        </button>
                      </div>
                    </div>

                    {look === "full" ? (
                      <>
                        {/* Subgroup Filters */}
                        <div className="f2l-filter-bar">
                          {["all", "Adjacent corner swap", "Diagonal corner swap", "Edges only", "Corners only"].map((g) => (
                            <button
                              key={g}
                              className={`filter-btn ${pllSubgroup === g ? "active" : ""}`}
                              onClick={() => setPllSubgroup(g)}
                            >
                              {g === "all" ? "All 21" : g}
                            </button>
                          ))}
                        </div>

                        {/* PLL Grid */}
                        {filteredPllCases.length === 0 ? (
                          <div className="library-empty">
                            <h3>No matching cases</h3>
                            <p>
                              {favoritesOnly
                                ? "Save a case with the star in its detail, or turn off Favorites."
                                : "Try a case name, method, family or a different subgroup."}
                            </p>
                            <button
                              className="text-button"
                              onClick={() => {
                                setPllQuery("");
                                setPllSubgroup("all");
                                setFavoritesOnly(false);
                              }}
                            >
                              Reset filters
                            </button>
                          </div>
                        ) : (
                          <div className="case-grid">
                            {filteredPllCases.map((c) => (
                              <button
                                key={c.id}
                                className="case-tile"
                                aria-label={`Open ${c.name} PLL`}
                                onClick={() => {
                                  pllGridScroll.current = window.scrollY;
                                  setSelectedPllCaseId(c.id);
                                  pushRoute("pll", "full", c.id);
                                  window.scrollTo({ top: 0, behavior: "instant" });
                                }}
                              >
                                <CaseDiagram entry={c} />
                                <div>
                                  <strong>{c.name}</strong>
                                  <span>{c.subgroup}</span>
                                </div>
                              </button>
                            ))}
                          </div>
                        )}
                      </>
                    ) : (
                      /* 2-Look PLL Stages */
                      <div className="two-look-in-stage">
                        <nav className="stage-navigation" aria-label="2-Look PLL stages">
                          {pllTwoLookStages.map((st, idx) => (
                            <button
                              key={st.id}
                              aria-pressed={pllTwoLookStep === idx}
                              className={`stage-step-btn ${pllTwoLookStep === idx ? "active" : ""}`}
                              onClick={() => {
                                setPllTwoLookStep(idx as 0 | 1);
                                setSelectedPllCaseId(null);
                              }}
                            >
                              {idx + 1}. {st.name}
                            </button>
                          ))}
                        </nav>
                        <div className="stage-summary">
                          <p>{pllTwoLookStages[pllTwoLookStep]?.prerequisite}</p>
                          <p>{pllTwoLookStages[pllTwoLookStep]?.skip}</p>
                        </div>
                        {(() => {
                          const roles = (pllTwoLookStages[pllTwoLookStep]?.roles ?? []).filter((role) => {
                            const c = algorithmCases.find((e) => e.id === role.caseId);
                            if (!c) return false;
                            if (favoritesOnly && !nativeFavorites.includes(c.id)) return false;
                            if (pllQuery.trim() && !matchesCase(c, pllQuery, method.name)) return false;
                            return true;
                          });
                          if (roles.length === 0) {
                            return (
                              <div className="library-empty">
                                <h3>No matching cases</h3>
                                <p>
                                  {favoritesOnly
                                    ? "Save a case with the star in its detail, or turn off Favorites."
                                    : "Try a case name, method, or reset your search."}
                                </p>
                                <button
                                  className="text-button"
                                  onClick={() => {
                                    setPllQuery("");
                                    setFavoritesOnly(false);
                                  }}
                                >
                                  Reset filters
                                </button>
                              </div>
                            );
                          }
                          return (
                            <div className="case-grid two-look-grid">
                              {roles.map((role) => {
                                const c = algorithmCases.find((e) => e.id === role.caseId);
                                if (!c) return null;
                                return (
                                  <button
                                    key={role.caseId}
                                    className="case-tile"
                                    aria-label={`Open ${role.name}`}
                                    onClick={() => {
                                      pllGridScroll.current = window.scrollY;
                                      setSelectedPllCaseId(role.caseId);
                                      pushRoute("pll", "two", role.caseId);
                                      window.scrollTo({ top: 0, behavior: "instant" });
                                    }}
                                  >
                                    <CaseDiagram entry={roleCase(role)} focus={pllTwoLookStages[pllTwoLookStep].id === "cp" ? "cp" : undefined} />
                                    <div>
                                      <strong>{role.name}</strong>
                                      <span>{c.name}</span>
                                    </div>
                                  </button>
                                );
                              })}
                            </div>
                          );
                        })()}
                      </div>
                    )}
                  </>
                ) : activePllCase ? (
                  <CaseDetail
                    entry={activePllCase}
                    stage={look === "two" ? pllTwoLookStages[pllTwoLookStep] : undefined}
                    role={look === "two" ? pllTwoLookStages[pllTwoLookStep]?.roles.find((r) => r.caseId === selectedPllCaseId) : undefined}
                    favorite={nativeFavorites.includes(activePllCase.id)}
                    toggle={() => toggleNativeFav(activePllCase.id)}
                    back={() => {
                      setSelectedPllCaseId(null);
                      pushRoute("pll", look);
                      window.scrollTo({ top: pllGridScroll.current, behavior: "instant" });
                    }}
                    previous={(() => {
                      if (look === "two") {
                        const roles = pllTwoLookStages[pllTwoLookStep]?.roles || [];
                        const idx = roles.findIndex((r) => r.caseId === selectedPllCaseId);
                        return idx > 0
                          ? () => {
                              const prevId = roles[idx - 1].caseId;
                              setSelectedPllCaseId(prevId);
                              pushRoute("pll", "two", prevId);
                            }
                          : null;
                      }
                      const idx = filteredPllCases.findIndex((c) => c.id === activePllCase.id);
                      return idx > 0
                        ? () => {
                            const prevId = filteredPllCases[idx - 1].id;
                            setSelectedPllCaseId(prevId);
                            pushRoute("pll", "full", prevId);
                          }
                        : null;
                    })()}
                    next={(() => {
                      if (look === "two") {
                        const roles = pllTwoLookStages[pllTwoLookStep]?.roles || [];
                        const idx = roles.findIndex((r) => r.caseId === selectedPllCaseId);
                        return idx < roles.length - 1
                          ? () => {
                              const nextId = roles[idx + 1].caseId;
                              setSelectedPllCaseId(nextId);
                              pushRoute("pll", "two", nextId);
                            }
                          : null;
                      }
                      const idx = filteredPllCases.findIndex((c) => c.id === activePllCase.id);
                      return idx < filteredPllCases.length - 1
                        ? () => {
                            const nextId = filteredPllCases[idx + 1].id;
                            setSelectedPllCaseId(nextId);
                            pushRoute("pll", "full", nextId);
                          }
                        : null;
                    })()}
                    visible={visible}
                    onExecution={onExecution}
                    viewerAllowed={viewerAllowed}
                  />
                ) : null}
              </section>
            )}
          </div>
        )}

        {/* ================= ROUX WORKSPACE ================= */}
        {method.id === "roux" && (
          <div className="roux-workspace">

            {/* Roux Stage 1: FB */}
            {rouxStage === "fb" && (
              <section className="method-stage-section">
                <header className="stage-section-header">
                  <h2>Roux Step 1 · First 1×2×3 Block (FB)</h2>
                  <p>
                    Build an anchor 1×2×3 block on the left face (comprising DL edge, DFL and DBL corners,
                    and FL and BL middle edges). Roux solvers rely on intuitive blockbuilding with free use of all faces.
                  </p>
                </header>
                <div className="guide-rules-card">
                  <h3>First Block Core Principles</h3>
                  <ul>
                    <li>No cross prerequisite: You do not need a cross. Build directly onto the Left (Orange) face.</li>
                    <li>Freedom of movement: With no other pieces solved, you can freely use M, U, F, B, R, and L turns.</li>
                    <li>Typical progression: Place the base DL edge first, then build and insert the front 1×2 pair and rear 1×2 pair.</li>
                  </ul>
                </div>

                <h3>Verified Blockbuilding Demonstrations</h3>
                <div className="cross-examples-grid">
                  {ROUX_FB_EXAMPLES.map((ex) => (
                    <div key={ex.id} className="cross-example-card">
                      <div className="example-header">
                        <h4>{ex.name}</h4>
                        <code className="example-moves">{ex.solution}</code>
                      </div>
                      <p className="example-situation">{ex.goal}</p>
                      <p className="example-explanation">{ex.explanation}</p>
                      <button
                        className="secondary-button demo-btn"
                        onClick={() =>
                          setActive3dDemo({
                            title: ex.name,
                            moves: ex.solution,
                            setup: ex.setup,
                            explanation: ex.explanation,
                            completionLabel: "First Block piece solved · Right Block & U/M remain",
                          })
                        }
                      >
                        <Play size={14} /> Watch 3D Demo
                      </button>
                    </div>
                  ))}
                </div>
              </section>
            )}

            {/* Roux Stage 2: SB */}
            {rouxStage === "sb" && (
              <section className="method-stage-section">
                <header className="stage-section-header">
                  <h2>Roux Step 2 · Second 1×2×3 Block (SB)</h2>
                  <p>
                    Build the opposite 1×2×3 block on the right face (comprising DR edge, DFR and DBR corners,
                    and FR and BR middle edges). Solved strictly using &lt;R, U, r, M&gt; turns to preserve the completed First Block.
                  </p>
                </header>
                <div className="guide-rules-card">
                  <h3>Second Block Move Restrictions</h3>
                  <ul>
                    <li>Strict &lt;R, U, r, M&gt; rule: Never use L, F, D, or B turns, which would destroy the completed left block.</li>
                    <li>Utilize wide r turns: Wide r moves act as R turns combined with M-slice rotation, freely positioning right-layer pieces.</li>
                    <li>Corridor safety: The M slice can be used as a working staging track to pair corners and edges.</li>
                  </ul>
                </div>

                <h3>Verified Second Block Demonstrations</h3>
                <div className="cross-examples-grid">
                  {ROUX_SB_EXAMPLES.map((ex) => (
                    <div key={ex.id} className="cross-example-card">
                      <div className="example-header">
                        <h4>{ex.name}</h4>
                        <code className="example-moves">{ex.solution}</code>
                      </div>
                      <p className="example-situation">{ex.goal}</p>
                      <p className="example-explanation">{ex.explanation}</p>
                      <button
                        className="secondary-button demo-btn"
                        onClick={() =>
                          setActive3dDemo({
                            title: ex.name,
                            moves: ex.solution,
                            setup: ex.setup,
                            explanation: ex.explanation,
                            completionLabel: "Both Roux blocks solved · CMLL & LSE remain",
                          })
                        }
                      >
                        <Play size={14} /> Watch 3D Demo
                      </button>
                    </div>
                  ))}
                </div>
              </section>
            )}

            {/* Roux Stage 3: CMLL */}
            {rouxStage === "cmll" && (
              <section className="method-stage-section">
                {!selectedCmllCaseId ? (
                  <>
                    <header className="stage-section-header">
                      <h2>Roux Step 3 · CMLL (Corners of Last Layer)</h2>
                      <p>
                        Simultaneously orient and permute all four top corners in a single algorithmic step.
                        All 42 canonical cases below are mathematically verified to leave both 1×2×3 blocks intact!
                      </p>
                    </header>

                    {/* CMLL Group Filters */}
                    <div className="f2l-filter-bar" role="toolbar" aria-label="CMLL group filters">
                      {[
                        { id: "all", label: "All 42 Cases" },
                        { id: "O", label: "O Group (2)" },
                        { id: "H", label: "H Group (4)" },
                        { id: "Pi", label: "Pi Group (6)" },
                        { id: "U", label: "U Group (6)" },
                        { id: "T", label: "T Group (6)" },
                        { id: "L", label: "L Group (6)" },
                        { id: "S", label: "S Group (6)" },
                        { id: "AS", label: "AS Group (6)" },
                      ].map((g) => (
                        <button
                          key={g.id}
                          className={`filter-btn ${cmllGroupFilter === g.id ? "active" : ""}`}
                          onClick={() => setCmllGroupFilter(g.id)}
                        >
                          {g.label}
                        </button>
                      ))}
                    </div>

                    {/* CMLL 42-Case Visual Grid */}
                    <div className="cmll-card-grid">
                      {filteredCmllCases.map((c: CMLLCase) => (
                        <button
                          key={c.id}
                          className="cmll-card case-tile"
                          aria-label={`Open ${c.name}`}
                          onClick={() => {
                            cmllGridScroll.current = window.scrollY;
                            setSelectedCmllCaseId(c.id);
                            pushRoute("cmll", "full", c.id);
                            window.scrollTo({ top: 0, behavior: "instant" });
                          }}
                        >
                          <div className="cmll-card-diagram">
                            <CMLLCaseDiagram caseId={c.id} name={c.name} size={100} />
                          </div>
                          <div className="cmll-card-info">
                            <div className="cmll-card-header">
                              <span className="cmll-name">{c.name}</span>
                              <span className="cmll-group-tag">{c.groupName}</span>
                            </div>
                            <code className="cmll-alg">{c.alg}</code>
                            <p className="cmll-recog">{c.recognition}</p>
                          </div>
                        </button>
                      ))}
                    </div>
                  </>
                ) : activeCmllCaseItem ? (
                  /* ================= CMLL IN-STAGE CASE DETAIL ================= */
                  <div className="in-stage-case-detail case-detail">
                    {/* Navigation Bar */}
                    <div className="case-detail-navigation">
                      <button
                        className="text-button back-control"
                        onClick={() => {
                          setSelectedCmllCaseId(null);
                          pushRoute("cmll", "full");
                        }}
                      >
                        <ArrowLeft size={16} /> Back to CMLL cases
                      </button>
                      <div>
                        {(() => {
                          const idx = filteredCmllCases.findIndex((c) => c.id === selectedCmllCaseId);
                          return (
                            <>
                              <button
                                className="icon-button"
                                aria-label="Previous case"
                                disabled={idx <= 0}
                                onClick={() => {
                                  if (idx > 0) {
                                    const prevId = filteredCmllCases[idx - 1].id;
                                    setSelectedCmllCaseId(prevId);
                                    pushRoute("cmll", "full", prevId);
                                  }
                                }}
                              >
                                <ChevronLeft size={20} />
                              </button>
                              <button
                                className="icon-button"
                                aria-label="Next case"
                                disabled={idx >= filteredCmllCases.length - 1}
                                onClick={() => {
                                  if (idx < filteredCmllCases.length - 1) {
                                    const nextId = filteredCmllCases[idx + 1].id;
                                    setSelectedCmllCaseId(nextId);
                                    pushRoute("cmll", "full", nextId);
                                  }
                                }}
                              >
                                <ChevronRight size={20} />
                              </button>
                            </>
                          );
                        })()}
                      </div>
                    </div>

                    {/* Case Heading */}
                    <div className="case-detail-heading">
                      <div>
                        <h2>
                          {activeCmllCaseItem.name}
                          <span>{activeCmllCaseItem.groupName}</span>
                        </h2>
                        <p>Both Roux blocks solved · M-slice edges may move.</p>
                      </div>
                      <button
                        className={`icon-button favorite-button ${importedFavorites.includes(activeCmllCaseItem.id) ? "saved" : ""}`}
                        aria-label={`${importedFavorites.includes(activeCmllCaseItem.id) ? "Remove" : "Add"} ${activeCmllCaseItem.name} ${importedFavorites.includes(activeCmllCaseItem.id) ? "from" : "to"} favorites`}
                        aria-pressed={importedFavorites.includes(activeCmllCaseItem.id)}
                        onClick={() => toggleImportedFav(activeCmllCaseItem.id)}
                      >
                        <Star
                          size={21}
                          fill={importedFavorites.includes(activeCmllCaseItem.id) ? "currentColor" : "none"}
                        />
                      </button>
                    </div>

                    {/* Detail Layout */}
                    <div className="case-detail-layout">
                      <div className="case-information">
                        {/* 2.5D Recognition Diagram */}
                        <div className="recognition-diagram">
                          <CMLLCaseDiagram
                            caseId={activeCmllCaseItem.id}
                            name={activeCmllCaseItem.name}
                            size={180}
                          />
                          <p>
                            Top perspective view · Roux blocks preserved
                            <br />
                            Yellow U · white D · green F · red R
                          </p>
                        </div>

                        {/* Recognition Note */}
                        <div className="stage-guidance">
                          <p><strong>Recognition:</strong> {activeCmllCaseItem.recognition}</p>
                          <p><strong>Preservation:</strong> Verified to leave both Left (DL/DFL/DBL/FL/BL/L) and Right (DR/DFR/DBR/FR/BR/R) 1×2×3 blocks intact.</p>
                        </div>

                        {/* Algorithm Section */}
                        <div className="algorithm-heading">
                          <h3>Verified Algorithm</h3>
                          <button
                            className="text-button"
                            onClick={() => void copyText(activeCmllCaseItem.alg, setCmllCopied)}
                            aria-label="Copy algorithm"
                          >
                            {cmllCopied ? <Check size={16} /> : <Copy size={16} />}{" "}
                            {cmllCopied ? "Copied" : "Copy"}
                          </button>
                        </div>

                        <p className="algorithm-notation" data-testid="algorithm-notation">
                          {activeCmllCaseItem.alg}
                        </p>

                        <p className="library-note">Holding orientation: Yellow on U, White on D, Green on F</p>

                        {onExecution && (
                          <button
                            className="text-button"
                            onClick={() =>
                              onExecution({
                                family: "cmll",
                                caseId: activeCmllMappedCase?.id || activeCmllCaseItem.id,
                                variantId: activeCmllMappedCase?.variants[0]?.id || `${activeCmllCaseItem.id}-var`,
                              })
                            }
                          >
                            <Zap size={15} /> Practice Execution
                          </button>
                        )}

                        <details className="case-conventions">
                          <summary>Setup & verification</summary>
                          <p>Apply this setup to a solved cube:</p>
                          <p className="setup-notation">{activeCmllCaseItem.setup}</p>
                          <p>
                            The mathematical simulator validates that applying this verified algorithm
                            solves all four last-layer corners while keeping both Left and Right Roux blocks intact.
                          </p>
                        </details>
                      </div>

                      {/* 3D Interactive Player */}
                      {viewerAllowed && (
                        <Suspense
                          fallback={
                            <p className="viewer-loading" role="status">
                              Loading interactive cube…
                            </p>
                          }
                        >
                          <CubeViewer
                            key={activeCmllCaseItem.id}
                            variant={{
                              id: activeCmllCaseItem.id,
                              notation: activeCmllCaseItem.alg,
                              setup: activeCmllCaseItem.setup,
                              status: "independently-cross-checked",
                              reference: { title: activeCmllCaseItem.name, url: "#" },
                              holding: activeCmllCaseItem.name,
                            } as unknown as AlgorithmVariant}
                            visible={visible && viewerAllowed}
                            completionLabel="Corners solved · LSE edges remain"
                          />
                        </Suspense>
                      )}
                    </div>
                  </div>
                ) : null}
              </section>
            )}

            {/* Roux Stage 4: LSE */}
            {rouxStage === "lse" && (
              <section className="method-stage-section">
                <header className="stage-section-header">
                  <h2>Roux Step 4 · Last Six Edges (LSE)</h2>
                  <p>
                    Complete the cube using solely &lt;M, U&gt; turns across 3 intuitive sub-steps.
                    The middle slice offers unparalleled rotationless speedcubing flow.
                  </p>
                </header>

                {/* Substep Filter Pills */}
                <div className="f2l-filter-bar" role="toolbar" aria-label="LSE sub-step filters">
                  {[
                    { id: "all", label: "All 3 Steps (4)" },
                    { id: "4a-eo", label: "4a. Edge Orientation (EO)" },
                    { id: "4b-ulur", label: "4b. UL & UR Placement" },
                    { id: "4c-m-slice", label: "4c. M-Slice & Centers" },
                  ].map((s) => (
                    <button
                      key={s.id}
                      className={`filter-btn ${lseSubstep === s.id ? "active" : ""}`}
                      onClick={() => setLseSubstep(s.id as typeof lseSubstep)}
                    >
                      {s.label}
                    </button>
                  ))}
                </div>

                <div className="guide-rules-card">
                  <h3>LSE Sub-Step Breakdown</h3>
                  <ul>
                    <li>
                      <strong>4a: Edge Orientation:</strong> An edge is good if its top/bottom sticker matches
                      U or D colors. Orient all 6 edges with short &lt;M, U&gt; combinations (e.g. M' U M' or M' U2 M').
                    </li>
                    <li>
                      <strong>4b: UL and UR Placement:</strong> Drop UL and UR into the bottom DF/DB slots and insert
                      them into home positions on the left and right with M2 without disrupting orientation.
                    </li>
                    <li>
                      <strong>4c: M-Slice & Center Finish:</strong> With only UF, UB, DF, and DB edges plus M-slice centers
                      remaining, solve with &lt;M2, U2&gt; sequences.
                    </li>
                  </ul>
                </div>

                <h3>Verified LSE Techniques & 3D Demos</h3>
                <div className="lse-grid">
                  {filteredLseCases.map((lse) => (
                    <div key={lse.id} className="cross-example-card">
                      <div className="example-header">
                        <h4>{lse.name}</h4>
                        <code className="example-moves">{lse.alg}</code>
                      </div>
                      <p className="example-situation">{lse.pattern}</p>
                      <p className="example-explanation">{lse.explanation}</p>
                      <button
                        className="secondary-button demo-btn"
                        onClick={() =>
                          setActive3dDemo({
                            title: lse.name,
                            moves: lse.alg,
                            setup: lse.setup,
                            explanation: lse.explanation,
                            completionLabel:
                              lse.substep === "4a-eo"
                                ? "All 6 edges oriented · UL/UR & M-slice remain"
                                : lse.substep === "4b-ulur"
                                  ? "UL & UR placed · 4c M-slice remains"
                                  : "Solved · replay to watch again",
                          })
                        }
                      >
                        <Play size={14} /> Watch 3D Demo
                      </button>
                    </div>
                  ))}
                </div>
              </section>
            )}
          </div>
        )}

        {/* ================= ZZ WORKSPACE ================= */}
        {method.id === "zz" && (
          <div className="zz-workspace">

            {/* ZZ Stage 1: EOCross */}
            {zzStage === "eocross" && (
              <section className="method-stage-section">
                <header className="stage-section-header">
                  <h2>ZZ Stage 1 · Edge Orientation & Cross (EOCross)</h2>
                  <p>
                    Orient all 12 edges and solve the White cross on the bottom (D). By orienting every
                    edge in the very first step, the rest of the solve is completely rotationless using
                    strictly &lt;R, U, L&gt; moves.
                  </p>
                </header>

                <div className="guide-rules-card">
                  <h3>ZZ Edge Orientation Identification Rules</h3>
                  <p style={{ margin: "0 0 10px 0", fontSize: "0.85rem", color: "var(--muted)" }}>
                    Reference frame: Green Front (F), White Down (D), Yellow Up (U).
                  </p>
                  <table className="eo-rules-table">
                    <thead>
                      <tr>
                        <th>Edge Location</th>
                        <th>Good Edge (Oriented)</th>
                        <th>Bad Edge (Inverted)</th>
                      </tr>
                    </thead>
                    <tbody>
                      {ZZ_EO_RULES.map((r, i) => (
                        <tr key={i}>
                          <td><strong>{r.position}</strong></td>
                          <td className="good-cell">{r.goodCondition}</td>
                          <td className="bad-cell">{r.badCondition}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>

                  <div className="invariants-cards-grid">
                    <div className="invariant-card">
                      <h4>Bad Edge Even-Count Invariant</h4>
                      <p>The number of bad edges is <strong>always even</strong> (0, 2, 4, 6, 8, 10, or 12). An odd number of bad edges is physically impossible on a standard cube.</p>
                    </div>
                    <div className="invariant-card">
                      <h4>F/B 90° Flipping Mechanism</h4>
                      <p>A single 90° turn of either the Front (F) or Back (B) face flips all 4 edges on that face, turning bad edges good.</p>
                    </div>
                    <div className="invariant-card">
                      <h4>&lt;R, U, L, D&gt; Preservation Rule</h4>
                      <p>Turns of R, U, L, and D never change the orientation state of any edge. Use R and U to position bad edges onto the F face safely.</p>
                    </div>
                  </div>
                </div>

                <h3>Verified EOCross Demonstrations</h3>
                <div className="cross-examples-grid">
                  {ZZ_EOCROSS_EXAMPLES.map((ex) => (
                    <div key={ex.id} className="cross-example-card">
                      <div className="example-header">
                        <h4>{ex.title}</h4>
                        <code className="example-moves">{ex.moves}</code>
                      </div>
                      {ex.badEdges.length > 0 && (
                        <div className="bad-edges-row">
                          <span className="bad-edges-label">Bad edges:</span>
                          {ex.badEdges.map((be) => (
                            <span key={be} className="bad-edge-tag">{be}</span>
                          ))}
                        </div>
                      )}
                      <p className="example-explanation">{ex.explanation}</p>
                      <button
                        className="secondary-button demo-btn"
                        onClick={() =>
                          setActive3dDemo({
                            title: ex.title,
                            moves: ex.moves,
                            setup: ex.setup,
                            explanation: ex.explanation,
                          })
                        }
                      >
                        <Play size={14} /> Watch 3D Demo
                      </button>
                    </div>
                  ))}
                </div>
              </section>
            )}

            {/* ZZ Stage 2: ZZ F2L */}
            {zzStage === "f2l" && (
              <>
                {activeZzF2lCase ? (
                  <div className="case-detail-in-stage">
                    <div className="case-detail-top-nav">
                      <button
                        className="text-button back-control"
                        onClick={() => {
                          setSelectedZzF2lCaseId(null);
                          pushRoute("f2l", "full");
                        }}
                      >
                        <ArrowLeft size={16} /> Back to ZZ F2L
                      </button>
                      <div className="case-paginator">
                        {(() => {
                          const idx = filteredZzF2lCases.findIndex((c) => c.id === activeZzF2lCase.id);
                          return (
                            <>
                              <button
                                className="icon-button"
                                aria-label="Previous case"
                                disabled={idx <= 0}
                                onClick={() => {
                                  if (idx > 0) {
                                    const prevId = filteredZzF2lCases[idx - 1].id;
                                    setSelectedZzF2lCaseId(prevId);
                                    pushRoute("f2l", "full", prevId);
                                  }
                                }}
                              >
                                <ChevronLeft size={20} />
                              </button>
                              <button
                                className="icon-button"
                                aria-label="Next case"
                                disabled={idx >= filteredZzF2lCases.length - 1}
                                onClick={() => {
                                  if (idx < filteredZzF2lCases.length - 1) {
                                    const nextId = filteredZzF2lCases[idx + 1].id;
                                    setSelectedZzF2lCaseId(nextId);
                                    pushRoute("f2l", "full", nextId);
                                  }
                                }}
                              >
                                <ChevronRight size={20} />
                              </button>
                            </>
                          );
                        })()}
                      </div>
                    </div>

                    <div className="case-detail-heading">
                      <div>
                        <h2>
                          {activeZzF2lCase.name}
                          <span>{activeZzF2lCase.group}</span>
                        </h2>
                        <div className="card-badges-row" style={{ justifyContent: "flex-start", marginTop: 4 }}>
                          <span className="slot-badge">{activeZzF2lCase.slot} Slot</span>
                          <span className="rotationless-pill">Rotationless &lt;R, U, L&gt; Guaranteed</span>
                        </div>
                      </div>
                    </div>

                    <div className="case-detail-layout">
                      <div className="case-information">
                        <div className="recognition-diagram">
                          <ZZF2LDiagram
                            caseId={activeZzF2lCase.id}
                            slot={activeZzF2lCase.slot}
                            name={activeZzF2lCase.name}
                            size={180}
                          />
                          <p>
                            Isometric 2.5D view · {activeZzF2lCase.slot} slot highlighted
                            <br />
                            Pieces: {activeZzF2lCase.pieces}
                          </p>
                        </div>

                        <div className="algorithm-heading">
                          <h3>Recommended algorithm</h3>
                          <button
                            className="text-button"
                            onClick={() => void copyText(activeZzF2lCase.alg, setZzF2lCopied)}
                            aria-label="Copy algorithm"
                          >
                            {zzF2lCopied ? <Check size={16} /> : <Copy size={16} />}{" "}
                            {zzF2lCopied ? "Copied" : "Copy"}
                          </button>
                        </div>

                        <pre className="case-notation">
                          <code>{activeZzF2lCase.alg}</code>
                        </pre>

                        <p className="case-description">{activeZzF2lCase.explanation}</p>

                        {onExecution && (
                          <div style={{ marginTop: 12 }}>
                            <button
                              className="secondary-button"
                              onClick={() =>
                                onExecution({
                                  family: "zz",
                                  caseId: activeZzF2lCase.id,
                                  variantId: `${activeZzF2lCase.id}-primary`,
                                })
                              }
                            >
                              <Zap size={15} /> Practice in Timer
                            </button>
                          </div>
                        )}
                      </div>

                      <div className="case-viewer-container">
                        <Suspense fallback={<p role="status" className="viewer-loading">Loading 3D cube…</p>}>
                          <CubeViewer
                            variant={{
                              id: activeZzF2lCase.id,
                              notation: activeZzF2lCase.alg,
                              setup: activeZzF2lCase.setup,
                              status: "independently-cross-checked",
                              reference: { title: activeZzF2lCase.name, url: "#" },
                              holding: `${activeZzF2lCase.slot} slot · Rotationless <R, U, L>`,
                            } as unknown as AlgorithmVariant}
                            visible={visible && viewerAllowed}
                            revealOnMount={true}
                          />
                        </Suspense>
                      </div>
                    </div>
                  </div>
                ) : (
                  <section className="method-stage-section">
                    <header className="stage-section-header">
                      <h2>ZZ Stage 2 · Rotationless F2L (Representative Examples)</h2>
                      <p>
                        Representative 12-case &lt;R, U, L&gt; guide (not an exhaustive F2L catalog). Because all 12 edges
                        were oriented during EOCross, these pairs avoid cube rotations (y/y') and F/B turns—standard
                        CFOP F2L variants that use F/B or rotations are not EO-compatible.
                      </p>
                    </header>

                    {/* Slot Filter Bar */}
                    <div className="f2l-filter-bar" role="toolbar" aria-label="ZZ F2L slot filters">
                      {[
                        { id: "all", label: "All 12 Cases" },
                        { id: "FR", label: "FR Slot (6)" },
                        { id: "FL", label: "FL Slot (2)" },
                        { id: "BR", label: "BR Slot (2)" },
                        { id: "BL", label: "BL Slot (2)" },
                      ].map((g) => (
                        <button
                          key={g.id}
                          className={`filter-btn ${zzF2lSlotFilter === g.id ? "active" : ""}`}
                          onClick={() => setZzF2lSlotFilter(g.id)}
                        >
                          {g.label}
                        </button>
                      ))}
                    </div>

                    {/* ZZ F2L Grid */}
                    <div className="zz-f2l-grid">
                      {filteredZzF2lCases.map((c) => (
                        <button
                          key={c.id}
                          className="zz-f2l-card case-tile"
                          aria-label={`Open ${c.name}`}
                          onClick={() => {
                            zzF2lGridScroll.current = window.scrollY;
                            setSelectedZzF2lCaseId(c.id);
                            pushRoute("f2l", "full", c.id);
                            window.scrollTo({ top: 0, behavior: "instant" });
                          }}
                        >
                          <div className="zz-f2l-preview">
                            <ZZF2LDiagram
                              caseId={c.id}
                              slot={c.slot}
                              name={c.name}
                              size={120}
                            />
                          </div>
                          <div className="zz-f2l-info">
                            <div className="card-badges-row">
                              <span className="slot-badge">{c.slot} Slot</span>
                              <span className="rotationless-pill">{c.slot === "FL" || c.slot === "BL" ? "<L, U>" : "<R, U>"}</span>
                            </div>
                            <span className="zz-case-name">{c.name}</span>
                            <code className="zz-f2l-alg-preview">{c.alg}</code>
                          </div>
                        </button>
                      ))}
                    </div>
                  </section>
                )}
              </>
            )}

            {/* ZZ Stage 3: Last Layer */}
            {zzStage === "ll" && (
              <section className="method-stage-section">
                <header className="stage-section-header">
                  <h2>ZZ Stage 3 · Last Layer (OCLL & PLL)</h2>
                  <p>
                    With all edges oriented in EOCross, the yellow cross is already formed! OLL simplifies to
                    7 OCLL cases (orienting the 4 corners), followed by standard 21 PLL cases.
                  </p>
                </header>

                {/* Substep Toggle */}
                {!isZzCaseDetailOpen && (
                  <div className="f2l-filter-bar" role="toolbar" aria-label="ZZ Last Layer Stages">
                    <button
                      className={`filter-btn ${zzLlTab === "ocll" ? "active" : ""}`}
                      onClick={() => {
                        setZzLlTab("ocll");
                        setSelectedPllCaseId(null);
                        pushRoute("ll", "ocll");
                      }}
                    >
                      OCLL · 7 Cases (Corners Orientation)
                    </button>
                    <button
                      className={`filter-btn ${zzLlTab === "pll" ? "active" : ""}`}
                      onClick={() => {
                        setZzLlTab("pll");
                        setSelectedZzOcllCaseId(null);
                        pushRoute("ll", "pll");
                      }}
                    >
                      PLL · 21 Cases (Permutation)
                    </button>
                  </div>
                )}

                {/* OCLL Tab */}
                {zzLlTab === "ocll" && (
                  <>
                    {activeZzOcllCase ? (
                      <div className="case-detail-in-stage">
                        <div className="case-detail-top-nav">
                          <button
                            className="text-button back-control"
                            onClick={() => {
                              setSelectedZzOcllCaseId(null);
                              pushRoute("ll", "ocll");
                            }}
                          >
                            <ArrowLeft size={16} /> Back to OCLL Cases
                          </button>
                          <div className="case-paginator">
                            {(() => {
                              const idx = ZZ_OCLL_CASES.findIndex((c) => c.id === activeZzOcllCase.id);
                              return (
                                <>
                                  <button
                                    className="icon-button"
                                    aria-label="Previous case"
                                    disabled={idx <= 0}
                                    onClick={() => {
                                      if (idx > 0) {
                                        const prevId = ZZ_OCLL_CASES[idx - 1].id;
                                        setSelectedZzOcllCaseId(prevId);
                                        pushRoute("ll", "ocll", prevId);
                                      }
                                    }}
                                  >
                                    <ChevronLeft size={20} />
                                  </button>
                                  <button
                                    className="icon-button"
                                    aria-label="Next case"
                                    disabled={idx >= ZZ_OCLL_CASES.length - 1}
                                    onClick={() => {
                                      if (idx < ZZ_OCLL_CASES.length - 1) {
                                        const nextId = ZZ_OCLL_CASES[idx + 1].id;
                                        setSelectedZzOcllCaseId(nextId);
                                        pushRoute("ll", "ocll", nextId);
                                      }
                                    }}
                                  >
                                    <ChevronRight size={20} />
                                  </button>
                                </>
                              );
                            })()}
                          </div>
                        </div>

                        <div className="case-detail-heading">
                          <div>
                            <h2>
                              {activeZzOcllCase.name}
                              <span>{activeZzOcllCase.group}</span>
                            </h2>
                            <p>All 4 top edges oriented · Yellow cross present</p>
                          </div>
                        </div>

                        <div className="case-detail-layout">
                          <div className="case-information">
                            <div className="recognition-diagram">
                              {activeZzOcllOllCase && (
                                <CaseDiagram entry={activeZzOcllOllCase} label={`${activeZzOcllCase.name} diagram`} />
                              )}
                              <p>
                                Yellow cross oriented · {activeZzOcllCase.group} pattern
                              </p>
                            </div>

                            <div className="algorithm-heading">
                              <h3>Recommended algorithm</h3>
                              <button
                                className="text-button"
                                onClick={() => void copyText(activeZzOcllCase.alg, setZzOcllCopied)}
                                aria-label="Copy algorithm"
                              >
                                {zzOcllCopied ? <Check size={16} /> : <Copy size={16} />}{" "}
                                {zzOcllCopied ? "Copied" : "Copy"}
                              </button>
                            </div>

                            <pre className="case-notation">
                              <code>{activeZzOcllCase.alg}</code>
                            </pre>

                            <p className="case-description">
                              <strong>Recognition:</strong> {activeZzOcllCase.recognition}
                            </p>

                            {onExecution && (
                              <div style={{ marginTop: 12 }}>
                                <button
                                  className="secondary-button"
                                  onClick={() =>
                                    onExecution({
                                      family: "ocll",
                                      caseId: activeZzOcllCase.id,
                                      variantId: `${activeZzOcllCase.id}-primary`,
                                    })
                                  }
                                >
                                  <Zap size={15} /> Practice in Timer
                                </button>
                              </div>
                            )}
                          </div>

                          <div className="case-viewer-container">
                            <Suspense fallback={<p role="status" className="viewer-loading">Loading 3D cube…</p>}>
                              <CubeViewer
                                variant={{
                                  id: activeZzOcllCase.id,
                                  notation: activeZzOcllCase.alg,
                                  setup: activeZzOcllCase.setup,
                                  status: "independently-cross-checked",
                                  reference: { title: activeZzOcllCase.name, url: "#" },
                                  holding: `Yellow cross formed · ${activeZzOcllCase.group}`,
                                } as unknown as AlgorithmVariant}
                                visible={visible && viewerAllowed}
                                revealOnMount={true}
                              />
                            </Suspense>
                          </div>
                        </div>
                      </div>
                    ) : (
                      <div className="ocll-grid">
                        {ZZ_OCLL_CASES.map((c) => {
                          const ollCase = algorithmCases.find((ac) => ac.id === ZZ_OCLL_MAP[c.id]);
                          return (
                            <button
                              key={c.id}
                              className="ocll-card case-tile"
                              aria-label={`Open ${c.name}`}
                              onClick={() => {
                                zzOcllGridScroll.current = window.scrollY;
                                setSelectedZzOcllCaseId(c.id);
                                pushRoute("ll", "ocll", c.id);
                                window.scrollTo({ top: 0, behavior: "instant" });
                              }}
                            >
                              <div className="ocll-preview">
                                {ollCase ? (
                                  <CaseDiagram entry={ollCase} label={`${c.name} diagram`} />
                                ) : (
                                  <span className="pill-sub">{c.name}</span>
                                )}
                              </div>
                              <div className="ocll-info">
                                <span className="slot-badge">{c.group}</span>
                                <span className="ocll-name">{c.name}</span>
                                <code className="ocll-alg-preview">{c.alg}</code>
                              </div>
                            </button>
                          );
                        })}
                      </div>
                    )}
                  </>
                )}

                {/* PLL Tab */}
                {zzLlTab === "pll" && (
                  <>
                    {activePllCase ? (
                      <CaseDetail
                        entry={activePllCase}
                        favorite={nativeFavorites.includes(activePllCase.id)}
                        toggle={() => toggleNativeFav(activePllCase.id)}
                        back={() => {
                          setSelectedPllCaseId(null);
                          pushRoute("ll", "pll");
                        }}
                        previous={(() => {
                          const idx = filteredPllCases.findIndex((c) => c.id === activePllCase.id);
                          return idx > 0
                            ? () => {
                                const prevId = filteredPllCases[idx - 1].id;
                                setSelectedPllCaseId(prevId);
                                pushRoute("ll", "pll", prevId);
                              }
                            : null;
                        })()}
                        next={(() => {
                          const idx = filteredPllCases.findIndex((c) => c.id === activePllCase.id);
                          return idx < filteredPllCases.length - 1
                            ? () => {
                                const nextId = filteredPllCases[idx + 1].id;
                                setSelectedPllCaseId(nextId);
                                pushRoute("ll", "pll", nextId);
                              }
                            : null;
                        })()}
                        visible={visible}
                        onExecution={onExecution}
                        viewerAllowed={viewerAllowed}
                      />
                    ) : (
                      <>
                        {/* Subgroup Filters */}
                        <div className="f2l-filter-bar">
                          {["all", "Adjacent corner swap", "Diagonal corner swap", "Edges only", "Corners only"].map((g) => (
                            <button
                              key={g}
                              className={`filter-btn ${pllSubgroup === g ? "active" : ""}`}
                              onClick={() => setPllSubgroup(g)}
                            >
                              {g === "all" ? "All 21" : g}
                            </button>
                          ))}
                        </div>

                        {/* PLL Grid */}
                        <div className="case-grid">
                          {filteredPllCases.map((c) => (
                            <button
                              key={c.id}
                              className="case-tile"
                              aria-label={`Open ${c.name}`}
                              onClick={() => {
                                pllGridScroll.current = window.scrollY;
                                setSelectedPllCaseId(c.id);
                                pushRoute("ll", "pll", c.id);
                                window.scrollTo({ top: 0, behavior: "instant" });
                              }}
                            >
                              <CaseDiagram entry={c} />
                              <div className="case-tile-body">
                                <h3>{c.name}</h3>
                                <code>{c.variants[0]?.notation ?? "—"}</code>
                              </div>
                            </button>
                          ))}
                        </div>
                      </>
                    )}
                  </>
                )}
              </section>
            )}
          </div>
        )}

        {/* ================= BEGINNER LBL WORKSPACE ================= */}
        {method.id === "lbl" && (
          <div className="lbl-workspace">
            {/* Beginner Situation Detail View */}
            {activeLblSituation ? (
              <div className="case-detail-in-stage">
                <div className="case-detail-top-nav">
                  <button
                    className="text-button back-control"
                    onClick={() => {
                      setSelectedLblSituationId(null);
                      pushRoute(lblStageId, "full");
                    }}
                  >
                    <ArrowLeft size={16} /> Back to {currentLblStage.shortName}
                  </button>
                  <div className="case-paginator">
                    {(() => {
                      const idx = currentLblStage.situations.findIndex((s) => s.id === activeLblSituation.id);
                      return (
                        <>
                          <button
                            className="icon-button"
                            aria-label="Previous technique"
                            disabled={idx <= 0}
                            onClick={() => {
                              if (idx > 0) {
                                const prevId = currentLblStage.situations[idx - 1].id;
                                setSelectedLblSituationId(prevId);
                                pushRoute(lblStageId, "full", prevId);
                              }
                            }}
                          >
                            <ChevronLeft size={20} />
                          </button>
                          <button
                            className="icon-button"
                            aria-label="Next technique"
                            disabled={idx >= currentLblStage.situations.length - 1}
                            onClick={() => {
                              if (idx < currentLblStage.situations.length - 1) {
                                const nextId = currentLblStage.situations[idx + 1].id;
                                setSelectedLblSituationId(nextId);
                                pushRoute(lblStageId, "full", nextId);
                              }
                            }}
                          >
                            <ChevronRight size={20} />
                          </button>
                        </>
                      );
                    })()}
                  </div>
                </div>

                <div className="case-detail-heading">
                  <div>
                    <h2>
                      {activeLblSituation.name}
                      <span className="lbl-stage-badge">{currentLblStage.title}</span>
                    </h2>
                    <span className="mnemonic-pill">{activeLblSituation.mnemonic}</span>
                  </div>
                </div>

                <div className="case-detail-layout">
                  <div className="case-information">
                    <div className="recognition-diagram">
                      <LBLCaseDiagram
                        situationId={activeLblSituation.id}
                        stageId={activeLblSituation.stageId}
                        name={activeLblSituation.name}
                        size={180}
                      />
                      <p>
                        Beginner 2.5D visual recognition diagram
                        <br />
                        White on bottom (D) · Yellow on top (U)
                      </p>
                    </div>

                    <div className="mnemonic-callout-card">
                      <span>Memorable Mnemonic</span>
                      <em>{activeLblSituation.mnemonic}</em>
                    </div>

                    <div className="advice-callout-card" style={{ marginTop: 0, marginBottom: 12 }}>
                      <span>Holding Orientation</span>
                      <p>{activeLblSituation.holding}</p>
                    </div>

                    <div className="advice-callout-card" style={{ marginTop: 0, marginBottom: 12 }}>
                      <span>Pattern Recognition</span>
                      <p>{activeLblSituation.pattern}</p>
                    </div>

                    <div className="algorithm-heading">
                      <h3>Algorithm moves</h3>
                      <button
                        className="text-button"
                        onClick={() => void copyText(activeLblSituation.alg, setLblCopied)}
                        aria-label="Copy algorithm"
                      >
                        {lblCopied ? <Check size={16} /> : <Copy size={16} />}{" "}
                        {lblCopied ? "Copied" : "Copy"}
                      </button>
                    </div>

                    <pre className="case-notation">
                      <code>{activeLblSituation.alg}</code>
                    </pre>

                    <div className="advice-callout-card">
                      <span>How to Execute & Repetition</span>
                      <p>{activeLblSituation.explanation}</p>
                    </div>

                    <div className="advice-callout-card">
                      <span>Expected Outcome</span>
                      <p>{activeLblSituation.expectedResult}</p>
                    </div>

                    {onExecution && (
                      <div style={{ marginTop: 12 }}>
                        <button
                          className="secondary-button"
                          onClick={() =>
                            onExecution({
                              family: "lbl",
                              caseId: activeLblSituation.id,
                              variantId: `${activeLblSituation.id}-primary`,
                            })
                          }
                        >
                          <Zap size={15} /> Practice in Timer
                        </button>
                      </div>
                    )}
                  </div>

                  <div className="case-viewer-container">
                    <Suspense fallback={<p role="status" className="viewer-loading">Loading 3D cube…</p>}>
                      <CubeViewer
                        variant={{
                          id: activeLblSituation.id,
                          notation: activeLblSituation.alg,
                          setup: activeLblSituation.setup,
                          status: "independently-cross-checked",
                          reference: { title: activeLblSituation.name, url: "#" },
                          holding: activeLblSituation.holding,
                        } as unknown as AlgorithmVariant}
                        visible={visible && viewerAllowed}
                        revealOnMount={true}
                      />
                    </Suspense>
                  </div>
                </div>
              </div>
            ) : (
              <section className="method-stage-section">
                <header className="stage-section-header">
                  <h2>{currentLblStage.title}</h2>
                  <p>{currentLblStage.goal}</p>
                </header>

                <div className="lbl-stage-overview-card">
                  <div className="lbl-overview-header">
                    <h3>Stage Objective & Guidelines</h3>
                    <span className="lbl-stage-badge">Stage {currentLblStage.stageNumber} of 7</span>
                  </div>
                  <div className="lbl-overview-meta-grid">
                    <div className="lbl-meta-box">
                      <span>Objective</span>
                      <p>{currentLblStage.objective}</p>
                    </div>
                    <div className="lbl-meta-box">
                      <span>Holding Orientation</span>
                      <p>{currentLblStage.holding}</p>
                    </div>
                    <div className="lbl-meta-box">
                      <span>Completed State</span>
                      <p>{currentLblStage.completedState}</p>
                    </div>
                  </div>
                </div>

                <h3>Recognized Situations & Techniques ({currentLblStage.situations.length})</h3>
                <div className="lbl-situations-grid">
                  {currentLblStage.situations.map((sit) => (
                    <button
                      key={sit.id}
                      className="lbl-situation-card case-tile"
                      aria-label={`Open ${sit.name}`}
                      onClick={() => {
                        lblGridScroll.current = window.scrollY;
                        setSelectedLblSituationId(sit.id);
                        pushRoute(lblStageId, "full", sit.id);
                        window.scrollTo({ top: 0, behavior: "instant" });
                      }}
                    >
                      <div className="lbl-situation-preview">
                        <LBLCaseDiagram
                          situationId={sit.id}
                          stageId={sit.stageId}
                          name={sit.name}
                          size={120}
                        />
                      </div>
                      <div className="lbl-situation-info">
                        <span className="mnemonic-pill">{sit.mnemonic}</span>
                        <span className="lbl-situation-name">{sit.name}</span>
                        <code className="lbl-alg-preview">{sit.alg}</code>
                      </div>
                    </button>
                  ))}
                </div>
              </section>
            )}
          </div>
        )}
      </div>

      {/* 3D Demo Modal for technique demonstrations */}
      <MethodDemoDialog
        demo={active3dDemo}
        onClose={() => setActive3dDemo(null)}
        viewerActive={visible && viewerAllowed}
      />
    </article>
  );
}
