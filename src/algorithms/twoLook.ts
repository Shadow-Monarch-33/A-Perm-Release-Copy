import { Alg } from "cubing/alg";
import type { KPattern } from "cubing/kpuzzle";
import type { VisualCase } from "./types";
import { pllSetup } from "./data/oll";
import { algorithmCases } from "./data/cases";
import { casePattern, f2lSolved, lastLayerOriented, permutationParity } from "./cube";
import patterns from "./data/oll-patterns.json" with { type: "json" };
import { cornerPermutationFixtures, edgeOrientationFixtures, edgePermutationFixtures } from "./data/two-look-fixtures";
export type StageId = "eo" | "co" | "cp" | "ep";
export type StageRole = {
    caseId: string;
    name: string;
    recognition: string;
    state?: Pick<VisualCase, "corners" | "edges" | "cornerOrientation" | "edgeOrientation">;
    residualCaseId?: string;
};
export type TwoLookStage = {
    id: StageId;
    familyId: "oll" | "pll";
    name: string;
    prerequisite: string;
    goal: string;
    skip: string;
    roles: StageRole[];
    source: string;
};
const ollSource = "https://jperm.net/algs/2look/oll";
const pllSource = "https://jperm.net/algs/2look/pll";
export const twoLookStages: TwoLookStage[] = [
    { id: "eo", familyId: "oll", name: "Orient edges", prerequisite: "F2L solved. Ignore corner orientation.", goal: "Edges oriented · corners may remain", skip: "Yellow cross already present? Skip to Orient corners.", source: ollSource,
        roles: [
            { caseId: "oll-2", name: "Dot", recognition: "No yellow edge stickers face up. Hold as shown; the two blocks form one edge-stage algorithm.", residualCaseId: "oll-27", state: { corners: [2, 3, 0, 1], edges: [3, 0, 2, 1], cornerOrientation: [0, 1, 2, 0], edgeOrientation: [1, 1, 1, 1] } },
            { caseId: "oll-45", name: "Line", recognition: "Hold the yellow edge line horizontally: left and right edges face up.", residualCaseId: "oll-27", state: { corners: [1, 0, 3, 2], edges: [3, 1, 0, 2], cornerOrientation: [1, 1, 1, 0], edgeOrientation: [1, 0, 1, 0] } },
            { caseId: "oll-44", name: "L-shape", recognition: "Hold the oriented yellow edges at the front and right, as shown. Lowercase f turns the front two layers.", residualCaseId: "oll-27", state: { corners: [1, 0, 3, 2], edges: [2, 3, 0, 1], cornerOrientation: [1, 1, 1, 0], edgeOrientation: [0, 0, 1, 1] } },
        ] },
    { id: "co", familyId: "oll", name: "Orient corners", prerequisite: "F2L solved and all four yellow edges facing up.", goal: "Last layer oriented · PLL remains", skip: "All yellow stickers face up? OLL is complete.", source: ollSource,
        roles: ["H", "Pi", "U / Headlights", "T", "L / Bowtie", "Antisune", "Sune"].map((name, i) => ({ caseId: `oll-${21 + i}`, name: `OLL ${21 + i} · ${name}`, recognition: "Match the yellow corner pattern to the diagram. Any leading U move in the notation is included; permutation can remain unsolved." })) },
    { id: "cp", familyId: "pll", name: "Permute corners", prerequisite: "F2L solved and the entire yellow face oriented.", goal: "Corners permuted · check edges", skip: "All four corners already match their neighbors around the sides? Skip to Permute edges after AUF alignment.", source: pllSource,
        roles: [
            { caseId: "pll-t", name: "Adjacent swap · T", recognition: "One pair of headlights: hold the matching corner side stickers on the left. Match the corner colors relative to each other; edges do not matter." },
            { caseId: "pll-y", name: "Diagonal swap · Y", recognition: "No headlights on any side. Match the diagonal corner arrangement shown; ignore the edges.", residualCaseId: "pll-h", state: { corners: [2, 1, 0, 3], edges: [2, 3, 1, 0] } },
        ] },
    { id: "ep", familyId: "pll", name: "Permute edges", prerequisite: "F2L solved, last layer oriented. Align the solved corners with the side centers using U turns first.", goal: "Solved · replay to watch again", skip: "All edges and corners match? Only a final AUF may be needed.", source: pllSource,
        roles: ["ua", "ub", "h", "z"].map(id => ({ caseId: `pll-${id}`, name: `${id === "ua" ? "Ua" : id === "ub" ? "Ub" : id.toUpperCase()}-perm`, recognition: "With corners aligned, match the side edge colors to the diagram. Turn U to set up the shown pattern; restore the corner alignment with a final U turn afterward if needed." })) },
];
// Keep the original beginner holds and wide-f lessons independent of full OLL.
// These three sequences are from Tao Yu's Alg-Trainer (MIT, cb95945).
const beginnerOll: Partial<Record<string, { notation: string; state?: StageRole["state"] }>> = {
    "oll-2": { notation: "F R U R' U' F' f R U R' U' f'" },
    "oll-44": { notation: "f R U R' U' f'" },
    "oll-23": { notation: "R2 D R' U2 R D' R' U2 R'", state: { corners: [3, 1, 2, 0], edges: [0, 3, 2, 1] } },
};

export function roleCase(role: StageRole): VisualCase {
    const entry = algorithmCases.find(c => c.id === role.caseId);
    if (!entry)
        throw new Error(`Missing shared reference: ${role.caseId}`);
    const lesson = beginnerOll[role.caseId];
    if (!role.state && !lesson) return entry;
    const variant = entry.variants[0];
    const notation = lesson?.notation ?? variant.notation;
    const residual = role.residualCaseId
        ? algorithmCases.find(c => c.id === role.residualCaseId)!.variants[0].notation
        : pllSetup;
    return {
        ...entry,
        ...lesson?.state,
        ...role.state,
        variants: [{
            ...variant,
            notation,
            setup: `${residual} ${new Alg(notation).invert()}`,
            reference: lesson ? {
                title: "Alg-Trainer · MIT move reference",
                url: "https://github.com/tao-yu/Alg-Trainer/blob/cb95945c3e4839ee1e4b058d4a79bc022615b220/js/alg_list.js",
            } : variant.reference,
            orientation: role.residualCaseId
                ? "Yellow U · white D · green F · red R. Start exactly as shown. This partial-stage example leaves work for the next look."
                : variant.orientation,
        }],
    };
}
const zero = (v: number[]) => v.every(n => n === 0);
const cycle = (p: number[]) => p.every((n, i) => (n - i + 4) % 4 === p[0]);
export function stagePrerequisite(stage: StageId, p: KPattern) {
    const corners = p.patternData.CORNERS, edges = p.patternData.EDGES;
    if ([corners, edges].some((o, i) => new Set(o.pieces.slice(0, 4)).size !== 4 || o.pieces.slice(0, 4).some(n => !Number.isInteger(n) || n < 0 || n > 3) || o.orientation.some(n => !Number.isInteger(n) || n < 0 || n >= (i === 0 ? 3 : 2)) || o.orientation.reduce((a, b) => a + b, 0) % (i === 0 ? 3 : 2) !== 0) || permutationParity(corners.pieces) !== permutationParity(edges.pieces))
        return false;
    if (!f2lSolved(p) || !p.patternData.CENTERS.pieces.every((n, i) => n === i))
        return false;
    if (stage === "eo")
        return true;
    if (stage === "co")
        return zero(p.patternData.EDGES.orientation);
    if (!lastLayerOriented(p))
        return false;
    return stage === "cp" || cycle(p.patternData.CORNERS.pieces.slice(0, 4));
}
export function stageGoal(stage: StageId, p: KPattern) {
    if (!stagePrerequisite(stage, p))
        return false;
    if (stage === "eo")
        return zero(p.patternData.EDGES.orientation);
    if (stage === "co")
        return lastLayerOriented(p);
    if (stage === "cp")
        return cycle(p.patternData.CORNERS.pieces.slice(0, 4));
    return p.experimentalIsSolved({ ignorePuzzleOrientation: false, ignoreCenterOrientation: true });
}
// Returns holding AUF from independent geometry, never by trying algorithms for success.
export function recognizeStage(stage: TwoLookStage, p: KPattern): {
    role: StageRole;
    auf: number;
} | "skip" {
    if (!stagePrerequisite(stage.id, p))
        throw new Error(`Prerequisite not met: ${stage.id}`);
    if (stageGoal(stage.id, p) || (stage.id === "ep" && Array.from({ length: 4 }, (_, i) => stageGoal("ep", p.applyAlg(`U${i || 4}`))).some(Boolean)))
        return "skip";
    for (let auf = 0; auf < 4; auf++) {
        const state = p.applyAlg(`U${auf || 4}`).patternData;
        for (const role of stage.roles) {
            const expected = stage.id === "eo" ? edgeOrientationFixtures[role.caseId as keyof typeof edgeOrientationFixtures]
                : stage.id === "co" ? patterns.cases.find(c => `oll-${c.number}` === role.caseId)!.corners
                    : stage.id === "cp" ? cornerPermutationFixtures[role.caseId as keyof typeof cornerPermutationFixtures]
                        : edgePermutationFixtures[role.caseId as keyof typeof edgePermutationFixtures];
            const actual = stage.id === "eo" ? state.EDGES.orientation.slice(0, 4) : stage.id === "co" ? state.CORNERS.orientation.slice(0, 4)
                : (stage.id === "cp" ? state.CORNERS : state.EDGES).pieces.slice(0, 4);
            // Permutation goals allow a final AUF: colors may share a cyclic offset.
            const offset = stage.id === "cp" ? (actual[0] - expected[0] + 4) % 4 : stage.id === "ep" ? state.CORNERS.pieces[0] : 0;
            if (actual.every((n, i) => stage.id === "eo" || stage.id === "co" ? n === expected[i] : (n - offset + 4) % 4 === expected[i]))
                return { role, auf };
        }
    }
    throw new Error(`Unclassified stage state: ${stage.id}`);
}
export function validateStageRole(stage: TwoLookStage, role: StageRole, kp: KPattern["kpuzzle"]) {
    const entry = roleCase(role), start = casePattern(kp, entry), variant = entry.variants[0];
    if (!start.isIdentical(kp.defaultPattern().applyAlg(variant.setup)))
        throw new Error("Stage setup mismatch");
    const identity = recognizeStage(stage, start);
    if (identity === "skip" || identity.role.caseId !== role.caseId || identity.auf !== 0)
        throw new Error("Stage fixture mismatch");
    if (!stageGoal(stage.id, start.applyAlg(variant.notation)))
        throw new Error("Stage goal not reached");
    return true;
}
