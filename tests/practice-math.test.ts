import {beforeAll,expect,it} from 'vitest';
import {puzzles} from 'cubing/puzzles';
import type {KPuzzle} from 'cubing/kpuzzle';
import {collections,collection,choices,draw,eligibleCases} from '../src/practice/collections';
import {presentation,classify,pllClass} from '../src/practice/presentation';
import {caseStickers,casePattern,f2lSolved} from '../src/algorithms/cube';
let kp:KPuzzle;
beforeAll(async()=>{kp=await puzzles['3x3x3'].kpuzzle();});
it.each(collections.map(c=>[c.id] as const))('%s validates every case at all four actual AUFs',id=>{
 const c=collection(id);
 for(const e of c.entries)for(let auf=0;auf<4;auf++){
  const view=presentation(kp,id,e.id,auf);
  expect(classify(id,view.start)).toBe(e.id);expect(f2lSolved(view.start)).toBe(true);
  expect(casePattern(kp,view.entry).isIdentical(view.start)).toBe(true);expect(kp.defaultPattern().applyAlg(view.variant.setup).isIdentical(view.start)).toBe(true);
  expect(Object.values(caseStickers(view.entry)).flat().filter(s=>s==='U')).toHaveLength(9);
  expect(view.reference.notation).toBe(e.variants[0].notation);expect(view.reference.id).toBe(e.variants[0].id);
  const options=choices(id,e.id);expect(options.length).toBe(Math.min(4,c.entries.length));expect(new Set(options).size).toBe(options.length);expect(options.filter(x=>x===e.id)).toHaveLength(1);
 }
});
it('covers precisely 376 non-skip presentations and rejects invalid pairings/AUFs',()=>{
 expect(collections.map(c=>collection(c.id).entries.length)).toEqual([21,57,3,7,2,4]);
 expect(collections.reduce((n,c)=>n+collection(c.id).entries.length*4,0)).toBe(376);
 expect(()=>presentation(kp,'full-oll','pll-t',0)).toThrow();expect(()=>presentation(kp,'eo','oll-27',0)).toThrow();expect(()=>presentation(kp,'full-pll','pll-t',4)).toThrow();
 for(const c of collections)expect(classify(c.id,kp.defaultPattern())).toBe('skip');
 const t=presentation(kp,'full-pll','pll-t',1);expect(classify('full-pll',t.start)).not.toBe('pll-y');
 expect(pllClass([0,1,2,3],[0,1,2,3])).not.toBe(pllClass([1,0,2,3],[1,0,2,3]));
});
it('draws balanced cycles without adjacent repeats when alternatives exist',()=>{
 let bag:string[]=[],last:string|undefined;const asked:string[]=[];
 for(let i=0;i<30;i++){const next=draw(['a','b','c'],bag,last,()=>0.4);if(last)expect(next.caseId).not.toBe(last);last=next.caseId;bag=next.bag;asked.push(last);}
 for(let i=0;i<30;i+=3)expect(new Set(asked.slice(i,i+3)).size).toBe(3);
 expect(()=>draw([],[],undefined)).toThrow();expect(eligibleCases('full-pll','favorites',['pll-t','bogus'],'')).toEqual(['pll-t']);
});
it('rejects a deliberately incorrect reference sequence and preserves stage recognition across irrelevant pieces',()=>{
 const c=collection('full-oll').entries.find(e=>e.id==='oll-27')!,original=c.variants[0].notation;
 try{c.variants[0].notation='R';expect(()=>presentation(kp,'full-oll',c.id,0)).toThrow('solution mismatch');}finally{c.variants[0].notation=original;}
 const permutations=(a:number[]):number[][]=>a.length?a.flatMap((v,i)=>permutations(a.filter((_,j)=>i!==j)).map(p=>[v,...p])):[[]];
 const perms=permutations([0,1,2,3]);let total=0;
 for(const corners of perms)for(const edges of perms){
  const parity=(p:number[])=>p.reduce((n,v,i)=>n+p.slice(i+1).filter(x=>x<v).length,0)%2;
  if(parity(corners)!==parity(edges))continue;
  const p=casePattern(kp,{...collection('full-pll').entries[0],corners,edges});
  expect(classify('full-pll',p)).toMatch(/^(pll-|skip)/);total++;
 }
 expect(total).toBe(288);
 for(const id of ['eo','co','cp'])for(const e of collection(id).entries)for(let auf=0;auf<4;auf++){
  const base=presentation(kp,id,e.id,auf).entry;
  // A shared odd corner/edge relabeling keeps parity legal; stage CP varies edges only by an even 3-cycle.
  const variant=id==='cp'?{...base,edges:base.edges.map(n=>[1,2,0,3][n])}:{...base,corners:base.corners.map(n=>[1,0,2,3][n]),edges:base.edges.map(n=>[1,0,2,3][n])};
  expect(classify(id,casePattern(kp,variant))).toBe(e.id);
 }
});
