import {it,expect} from 'vitest';
import 'fake-indexeddb/auto';
import {createExecutionRepository} from '../src/execution/repository';
import {variantStatistics,isAttempt,type ExecutionAttempt} from '../src/execution/records';
const base:ExecutionAttempt={version:1,id:'a',caseId:'pll-t',caseName:'T',family:'pll',variantId:'primary',variantName:'Primary',variantKey:`pll-t:primary:${'a'.repeat(64)}`,notation:"R U R'",setup:"R U' R'",setupId:'b'.repeat(64),orientation:'Yellow U, white D',goal:'Solved',source:'https://example.com/reference',duration:1000,completedAt:1,manualPenalty:'none'};
it('keeps variant histories, trimmed averages, raw penalties and old snapshots separate',async()=>{
 const name=crypto.randomUUID(),repo=createExecutionRepository(name);for(let i=0;i<12;i++)await repo.put({...base,id:`a${i}`,duration:1000+i*100,completedAt:i});for(let i=0;i<12;i++)await repo.put({...base,id:`b${i}`,variantId:'alt',variantKey:`pll-t:alt:${'c'.repeat(64)}`,duration:500+i*10,completedAt:i});
 let rows=await repo.list();const s=variantStatistics(rows,base.variantKey);expect(s.total).toBe(12);expect(s.pb).toBe(1000);expect(s.ao5).toBe(1900);expect(s.ao12).toBe(1550);const alt=variantStatistics(rows,`pll-t:alt:${'c'.repeat(64)}`);expect(alt.pb).toBe(500);expect(alt.ao5).toBe(590);expect(alt.ao12).toBe(555);
 const updated=await repo.penalty('a11','+2');expect(updated.duration).toBe(2100);await repo.penalty('a10','dnf');await repo.penalty('a9','dnf');rows=await createExecutionRepository(name).list();expect(rows).toHaveLength(24);
 const current=await repo.list(base.variantKey);expect(variantStatistics(current,base.variantKey).ao5).toBe('DNF');await repo.remove('a11');expect((await repo.list(base.variantKey)).length).toBe(11);
 expect(current[0].notation).toBe(base.notation);expect(isAttempt({...base,inspectionPenalty:'+2'})).toBe(false);expect(isAttempt({...base,variantId:'wrong-variant'})).toBe(false);expect(isAttempt({...base,duration:NaN})).toBe(false);expect(isAttempt({...base,manualPenalty:'bad'})).toBe(false);
});
it('retains the original variant snapshot and rejects duplicate/invalid writes',async()=>{
 const repo=createExecutionRepository(crypto.randomUUID());await repo.put(base);await expect(repo.put(base)).rejects.toThrow();await expect(repo.put({...base,duration:Infinity})).rejects.toThrow();expect((await repo.list())[0]).toEqual(base);
});
