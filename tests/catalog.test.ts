import { expect, it } from "vitest";
import { methods } from "../src/algorithms/data/methods";
import { families } from "../src/algorithms/data/families";
import { algorithmCases } from "../src/algorithms/data/cases";
import { pllCases } from "../src/algorithms/data/pll";
it("has stable unique method/stage/family relationships and honest coverage", () => {
  expect(pllCases).toHaveLength(21);
  expect(algorithmCases).toHaveLength(78);
  expect(methods).toHaveLength(15);
  expect(new Set(methods.map((m) => m.id)).size).toBe(15);
  const ids = methods.flatMap((m) => m.stages.map((s) => s.id));
  expect(new Set(ids).size).toBe(ids.length);
  for (const m of methods) {
    expect(m.references.length).toBeGreaterThan(0);
    expect(m.stages.length).toBeGreaterThan(0);
    for (const r of m.references)
      expect(new URL(r.url).protocol).toBe("https:");
    for (const id of m.variantFamilyIds ?? [])
      expect(families.some((f) => f.id === id)).toBe(true);
    for (const s of m.stages)
      for (const id of s.familyIds)
        expect(families.some((f) => f.id === id)).toBe(true);
  }
  for (const f of families) {
    for (const id of f.caseIds)
      expect(
        algorithmCases.some((c) => c.id === id && c.familyId === f.id),
      ).toBe(true);
    if (f.availability === "documented") expect(f.caseIds).toEqual([]);
    else expect(f.caseIds).toHaveLength(f.id === "pll" ? 21 : 57);
  }
  expect(
    methods.find((m) => m.id === "cfop")?.stages.map((s) => s.name),
  ).toEqual(["Cross", "F2L", "OLL", "PLL"]);
  expect(
    methods.find((m) => m.id === "cfce")?.stages.map((s) => s.name),
  ).toEqual(["Cross", "F2L", "CLL", "ELL"]);
});

import { collectionRoutes, stageCollections } from '../src/algorithms/collections';
it('only explicitly validated CFOP stages expose populated collections', () => {
  expect(collectionRoutes.map(r=>[r.methodId,r.stageId,r.familyId])).toEqual([
    ['cfop','cfop-oll','oll'],['cfop','cfop-pll','pll'],
  ]);
  for(const route of collectionRoutes){
    const method=methods.find(m=>m.id===route.methodId)!;
    expect(method.stages.find(s=>s.id===route.stageId)?.familyIds).toContain(route.familyId);
    expect(families.find(f=>f.id===route.familyId)?.availability).toBe('available');
    expect(route.prerequisite).toMatch(/F2L solved/);
  }
  for(const method of methods.filter(m=>m.id!=='cfop'))
    for(const stage of method.stages) expect(stageCollections(method,stage.id)).toEqual([]);
  expect(stageCollections(methods.find(m=>m.id==='cfop')!,'belt-orient')).toEqual([]);
  expect(methods.find(m=>m.id==='belt')!.stages.flatMap(s=>s.familyIds)).toEqual(['oll','pll']);
  expect(methods.find(m=>m.id==='belt')!.note).toMatch(/verified Belt solve/);
  expect(methods.find(m=>m.id==='belt')!.note).toMatch(/not a full Belt-specific case library/);
});
it('preserves all fifteen audited ordered stage identities',()=>{
  const expected:Record<string,string[]>={cfop:['cross','f2l','oll','pll'],roux:['first-block','second-block','cmll','lse'],zz:['eo','f2l','corners','edges'],lbl:['cross','corners','middle','ll-orient','ll-permute'],petrus:['222','223','eo','f2l','cp','co','ep'],belt:['belt','separate','orient','permute'],mehta:['fb','3qb','eole','6co','6cp','l5ep'],cfce:['cross','f2l','cll','ell'],waterman:['layer','wcll','lu-r','r-eo','m'],heise:['squares','match-eo','edges-corners','3corners'],lau:['ib-1','if2l','ll'],zb:['f2l-minus','zbls','zbll'],yruru:['cp-line','peo','eobf','f2l','ll'],columns:['columns','corners','centers-edges','ep'],corners:['first-corners','remaining-corners','edges','cap-orientation','equator-permutation','equator-orientation']};
  expect(Object.keys(expected).sort()).toEqual(methods.map(m=>m.id).sort());
  for(const method of methods) expect(method.stages.map(s=>s.id)).toEqual(expected[method.id].map(s=>`${method.id}-${s}`));
});
