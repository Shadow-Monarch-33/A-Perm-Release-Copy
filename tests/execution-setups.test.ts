import {it,expect} from 'vitest';
import {readFileSync} from 'node:fs';
import {algorithmCases} from '../src/algorithms/data/cases';
import {asVariant} from '../src/imports/runtime';
import {prepareExercise} from '../src/execution/exercises';
import type {ImportedCase} from '../src/imports/validation';
it('verifies all 78 primaries and 612 imported setups against their case and stage',async()=>{
 const inputs=JSON.parse(readFileSync('data/imports/imported-v1.json','utf8')).cases as ImportedCase[];let count=0;
 for(const c of algorithmCases)for(const v of c.variants){const e=await prepareExercise({id:c.id,name:c.name,family:c.familyId,variants:c.variants},v);expect(e.variantId).toBe(v.id);count++;}
 for(const c of inputs)for(const v of c.variants){const variant=asVariant(v);const e=await prepareExercise({id:c.id,name:c.name,family:c.family,signature:c.signature,variants:c.variants.map(asVariant)},variant);expect(e.setup).toBe(v.setup);count++;}
 expect(count).toBe(690);
 const c=algorithmCases[0],original=c.variants[0];const before=await prepareExercise({id:c.id,name:c.name,family:c.familyId,variants:[original]},original);const changed={...original,notation:`${original.notation} R R'`};const after=await prepareExercise({id:c.id,name:c.name,family:c.familyId,variants:[changed]},changed);expect(after.variantKey).not.toBe(before.variantKey);expect(after.variantId).toBe(before.variantId);
 const bad={...c.variants[0],setup:'R'};await expect(prepareExercise({id:c.id,name:c.name,family:c.familyId,variants:[bad]},bad)).rejects.toThrow();
});
