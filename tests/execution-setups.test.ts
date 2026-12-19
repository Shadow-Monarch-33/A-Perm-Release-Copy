import {it,expect} from 'vitest';
import {readFileSync} from 'node:fs';
import {algorithmCases} from '../src/algorithms/data/cases';
import {asVariant} from '../src/imports/runtime';
import {executionCases, prepareExercise} from '../src/execution/exercises';
import type {ImportedCase} from '../src/imports/validation';
it('exposes exactly one canonical primary algorithm per OLL/PLL case in Execution',async()=>{
 for(const family of ['pll','oll'] as const){
  const cases=await executionCases(family);
  const expected=algorithmCases.filter(c=>c.familyId===family);
  expect(cases).toHaveLength(expected.length);
  for(const c of cases){
   expect(c.variants).toHaveLength(1);
   expect(c.variants[0].id).toBe(expected.find(x=>x.id===c.id)!.variants[0].id);
  }
 }
});
it('verifies all 78 primaries and 661 imported setups against their case and stage',async()=>{
 const inputs=JSON.parse(readFileSync('data/imports/imported-v1.json','utf8')).cases as ImportedCase[];let count=0;
 for(const c of algorithmCases)for(const v of c.variants){const e=await prepareExercise({id:c.id,name:c.name,family:c.familyId,variants:c.variants},v);expect(e.variantId).toBe(v.id);count++;}
 for(const c of inputs)for(const v of c.variants){const variant=asVariant(v);const e=await prepareExercise({id:c.id,name:c.name,family:c.family,signature:c.signature,variants:c.variants.map(asVariant)},variant);expect(e.setup).toBe(v.setup);count++;}
 expect(count).toBe(739);
 const c=algorithmCases[0],original=c.variants[0];const before=await prepareExercise({id:c.id,name:c.name,family:c.familyId,variants:[original]},original);const changed={...original,notation:`${original.notation} R R'`};const after=await prepareExercise({id:c.id,name:c.name,family:c.familyId,variants:[changed]},changed);expect(after.variantKey).not.toBe(before.variantKey);expect(after.variantId).toBe(before.variantId);
 const bad={...c.variants[0],setup:'R'};await expect(prepareExercise({id:c.id,name:c.name,family:c.familyId,variants:[bad]},bad)).rejects.toThrow();
});

it('binds alternate OLL holds to the numbered case and keeps primary setups exact', async () => {
  const dot = (await executionCases('oll')).find(c => c.id === 'oll-2')!;
  const primary = dot.variants[0];
  const rotated = { ...primary, id: 'alternate', setup: primary.setup + ' U', notation: "U' " + primary.notation };
  const alternate = { ...dot, signature: '11221111', variants: [rotated] };
  await expect(prepareExercise(alternate, rotated)).resolves.toMatchObject({ caseId: 'oll-2' });
  await expect(prepareExercise({ ...alternate, id: 'oll-3' }, rotated)).rejects.toThrow('OLL case mismatch');
  await expect(prepareExercise({ ...alternate, id: 'oll-99' }, rotated)).rejects.toThrow('Unknown last-layer case');
  const mislabeled = { ...rotated, id: primary.id };
  await expect(prepareExercise({ ...alternate, variants: [mislabeled] }, mislabeled)).rejects.toThrow('Setup mismatch');
});
