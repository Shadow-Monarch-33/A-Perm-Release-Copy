import { beforeAll, expect, it } from "vitest";
import { puzzles } from "cubing/puzzles";
import type { KPuzzle, KPattern } from "cubing/kpuzzle";
import { twoLookStages, roleCase, recognizeStage, stageGoal, stagePrerequisite, validateStageRole, type TwoLookStage } from "../src/algorithms/twoLook";
import { algorithmCases } from "../src/algorithms/data/cases";
import { casePattern, f2lSolved, lastLayerOriented, permutationParity, caseStickers } from "../src/algorithms/cube";
let kp: KPuzzle;
beforeAll(async () => { kp = await puzzles['3x3x3'].kpuzzle(); });
const permutations = (a: number[]): number[][] => a.length ? a.flatMap((v, i) => permutations(a.filter((_, j) => i !== j)).map(rest => [v, ...rest])) : [[]];
const perms = permutations([0, 1, 2, 3]);
const legalPerms = perms.flatMap(c => perms.filter(e => permutationParity(c) === permutationParity(e)).map(e => [c, e]));
function state(c: number[], e: number[], co = [0, 0, 0, 0], eo = [0, 0, 0, 0]) {
    return casePattern(kp, { ...algorithmCases[0], corners: c, edges: e, cornerOrientation: co, edgeOrientation: eo });
}
function apply(stage: TwoLookStage, p: KPattern) {
    const match = recognizeStage(stage, p);
    if (match === 'skip')
        return p;
    return p.applyAlg(`U${match.auf || 4}`).applyAlg(roleCase(match.role).variants[0].notation);
}
function align(p: KPattern) {
    for (let i = 0; i < 4; i++) {
        const next = p.applyAlg(`U${i || 4}`);
        if (next.patternData.CORNERS.pieces.slice(0, 4).every((n, j) => n === j))
            return next;
    }
    throw new Error('Corners cannot align');
}
it('16 stage roles retain their case IDs and beginner sequences', () => {
    expect(twoLookStages.map(s => s.roles.length)).toEqual([3, 7, 2, 4]);
    const ids = twoLookStages.flatMap(s => s.roles.map(r => r.caseId));
    expect(new Set(ids).size).toBe(16);
    for (const s of twoLookStages)
        for (const r of s.roles) {
            const base = algorithmCases.find(c => c.id === r.caseId)!;
            const entry = roleCase(r);
            const lessons: Record<string, string> = {
                "oll-2": "F R U R' U' F' f R U R' U' f'",
                "oll-44": "f R U R' U' f'",
                "oll-23": "R2 D R' U2 R D' R' U2 R'",
            };
            expect(entry.variants[0].notation).toBe(lessons[r.caseId] ?? base.variants[0].notation);
            if (lessons[r.caseId]) expect(entry.variants[0].reference.url).toContain("cb95945");
            else expect(entry.variants[0].reference).toBe(base.variants[0].reference);
            expect(s.source).toMatch(/^https:\/\/jperm.net/);
        }
});
for (const stage of twoLookStages)
    for (const role of stage.roles)
        it(`${stage.id}: ${role.name} matches independent fixtures, setup and partial goal`, () => {
            expect(validateStageRole(stage, role, kp)).toBe(true);
            const entry = roleCase(role), start = casePattern(kp, entry), end = start.applyAlg(entry.variants[0].notation);
            expect(stagePrerequisite(stage.id, start)).toBe(true);
            expect(stageGoal(stage.id, end)).toBe(true);
            expect(f2lSolved(start) && f2lSolved(end)).toBe(true);
            if (stage.id === 'eo')
                expect(lastLayerOriented(end)).toBe(false);
            if (stage.id === 'cp')
                expect(stageGoal('ep', end)).toBe(role.caseId === 'pll-t');
            const stickers = caseStickers(entry);
            expect(stickers.U[4]).toBe('U');
        });
it('all 288 oriented LL permutations resolve via corner then edge stages, including four AUFs', () => {
    const cp = twoLookStages[2], ep = twoLookStages[3];
    let total = 0;
    const seen = new Set<string>();
    for (const [c, e] of legalPerms)
        for (let auf = 0; auf < 4; auf++) {
            let p = state(c, e).applyAlg(`U${auf || 4}`);
            const match = recognizeStage(cp, p);
            seen.add(match === 'skip' ? 'cp-skip' : match.role.caseId);
            p = apply(cp, p);
            expect(stageGoal('cp', p)).toBe(true);
            p = align(p);
            const next = recognizeStage(ep, p);
            seen.add(next === 'skip' ? 'ep-skip' : next.role.caseId);
            p = align(apply(ep, p));
            expect(stageGoal('ep', p)).toBe(true);
            total++;
        }
    expect(total).toBe(1152);
    expect(seen.size).toBe(8);
});
it('all 216 legal orientations × all 288 legal permutations resolve edge then corner orientation', () => {
    const eo = twoLookStages[0], co = twoLookStages[1];
    let total = 0;
    const seen = new Set<string>();
    for (let a = 0; a < 3; a++)
        for (let b = 0; b < 3; b++)
            for (let c = 0; c < 3; c++)
                for (let d = 0; d < 2; d++)
                    for (let e = 0; e < 2; e++)
                        for (let f = 0; f < 2; f++) {
                            for (const [cp, ep] of legalPerms) {
                                let p = state(cp, ep, [a, b, c, (9 - a - b - c) % 3], [d, e, f, (d + e + f) % 2]);
                                const first = recognizeStage(eo, p);
                                seen.add(first === 'skip' ? 'eo-skip' : first.role.caseId);
                                p = apply(eo, p);
                                expect(stageGoal('eo', p)).toBe(true);
                                const second = recognizeStage(co, p);
                                seen.add(second === 'skip' ? 'co-skip' : second.role.caseId);
                                p = apply(co, p);
                                expect(stageGoal('co', p)).toBe(true);
                                expect(f2lSolved(p)).toBe(true);
                                total++;
                            }
                        }
    expect(total).toBe(62208);
    expect(seen.size).toBe(12);
}, 30000);
it('rejects missing prerequisites, wrong setup, wrong stage algorithm and mismatched fixtures', () => {
    const co = twoLookStages[1], ep = twoLookStages[3];
    expect(() => recognizeStage(co, state([0, 1, 2, 3], [0, 1, 2, 3], [0, 0, 0, 0], [1, 0, 1, 0]))).toThrow('Prerequisite');
    expect(() => recognizeStage(ep, casePattern(kp, algorithmCases.find(c => c.id === 'pll-t')!))).toThrow('Prerequisite');
    for (const stage of twoLookStages) {
        const role = stage.roles[stage.id === "eo" ? 1 : 0], original = algorithmCases.find(c => c.id === role.caseId)!.variants[0];
        const notation = original.notation;
        try {
            original.notation = 'R';
            expect(() => validateStageRole(stage, role, kp)).toThrow();
        }
        finally {
            original.notation = notation;
        }
    }
    expect(() => validateStageRole(twoLookStages[0], { ...twoLookStages[0].roles[1], state: { corners: [0, 1, 2, 3], edges: [0, 1, 2, 3] } }, kp)).toThrow();
});
it('recognizes solved skips and final AUF skips without counting them as algorithm cases', () => {
    for (const stage of twoLookStages)
        expect(recognizeStage(stage, kp.defaultPattern())).toBe('skip');
    for (let i = 1; i < 4; i++)
        expect(recognizeStage(twoLookStages[3], kp.defaultPattern().applyAlg(`U${i}`))).toBe('skip');
});
it('rejects illegal twists, flips, parity and broken F2L instead of accepting a stage goal',()=>{
 const valid=[0,1,2,3],eo=twoLookStages[0];
 for(const p of [state(valid,valid,[1,0,0,0]),state(valid,valid,[0,0,0,0],[1,0,0,0]),state(valid,[1,0,2,3]),kp.defaultPattern().applyAlg('R')]){
  expect(stagePrerequisite('eo',p)).toBe(false);expect(()=>recognizeStage(eo,p)).toThrow('Prerequisite');
 }
 for(const stage of twoLookStages){const start=casePattern(kp,roleCase(stage.roles[0]));expect(stageGoal(stage.id,start.applyAlg('R'))).toBe(false);}
 expect(()=>roleCase({caseId:'missing',name:'invalid',recognition:''})).toThrow('Missing shared reference');
});
it('corner headlights and EO edge shapes are actual side-sticker geometry',()=>{
 const t=caseStickers(roleCase(twoLookStages[2].roles[0]));expect(t.L[0]).toBe(t.L[2]);
 const y=caseStickers(roleCase(twoLookStages[2].roles[1]));for(const face of ['F','R','B','L'] as const)expect(y[face][0]).not.toBe(y[face][2]);
 const dot=caseStickers(roleCase(twoLookStages[0].roles[0]));for(const i of [1,3,5,7])expect(dot.U[i]).not.toBe('U');
 const line=caseStickers(roleCase(twoLookStages[0].roles[1]));expect([line.U[3],line.U[5]]).toEqual(['U','U']);
 const l=caseStickers(roleCase(twoLookStages[0].roles[2]));expect([l.U[5],l.U[7]]).toEqual(['U','U']);
});
