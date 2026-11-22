import {it,expect,vi} from 'vitest';
import {readFileSync} from 'node:fs';
import {puzzles} from 'cubing/puzzles';
import {literals} from '../scripts/source-literals';
import {loadImported,readImported} from '../src/imports/runtime';
import {goal,prerequisite,rotations,signature,validateVariant} from '../src/imports/validation';
const read=(name:string)=>JSON.parse(readFileSync(`public/algorithms/${name}`,'utf8'));
it('validates every shipped variant, unique IDs and immutable reference setups',async()=>{
 const kp=await puzzles['3x3x3'].kpuzzle(),frames=rotations(kp),ids=new Set<string>();
 const rows=readImported(JSON.parse(readFileSync('data/imports/imported-v1.json','utf8')));
 expect(rows.reduce((n,c)=>n+c.variants.length,0)).toBe(661);
 for(const c of rows)for(const v of c.variants){expect(ids.has(v.id)).toBe(false);ids.add(v.id);const p=kp.defaultPattern().applyAlg(v.setup);expect(prerequisite(c.family,p)).toBe(true);expect(signature(c.family,p)).toBe(c.signature);expect(goal(c.family,p.applyAlg(v.notation))).toBe(true);expect(validateVariant(c.family,p,v.notation,frames)).toBeTruthy();}
 for(const f of ['f2l','cmll','coll','oll','pll'])expect(readImported(read(`${f}-v1.json`))).toEqual(rows.filter(c=>c.family===f));
});
it('literal adapters refuse executable input and prototype keys',()=>{
 expect(literals('var a = (()=>{throw Error("executed")})(); var b = {x:["R",2]};').b).toEqual({x:['R',2]});
 expect(literals('var a = {"__proto__": {bad:true}}')).not.toHaveProperty('a');
 expect(()=>readImported({version:1,cases:[{id:'bad'}]})).toThrow();
 const data=read('f2l-v1.json');data.cases[0].variants[0].status='mechanically-validated';expect(()=>readImported(data)).toThrow();
});
it('stage checks reject whole-cube inverses without genuine prerequisites',async()=>{
 const kp=await puzzles['3x3x3'].kpuzzle(),frames=rotations(kp);
 for(const f of ['f2l','cmll','coll','ell','zbll'] as const)expect(()=>validateVariant(f,kp.defaultPattern().applyAlg('D'),'D\'',frames)).toThrow();
});
it('matches separate fixtures and preserves goals with irrelevant last-layer permutations',async()=>{
 const kp=await puzzles['3x3x3'].kpuzzle();
 const fixtures=JSON.parse(readFileSync('data/imports/fixtures.json','utf8'));
 const rows=readImported(JSON.parse(readFileSync('data/imports/imported-v1.json','utf8')));
 for(const c of rows.filter(c=>['f2l','cmll','coll'].includes(c.family))){
  if(c.family==='f2l')expect(new Map(fixtures.f2l).get(`f2l-${c.sourceId}`)).toBe(c.signature);
  else expect(fixtures.families[c.family]).toContain(c.signature);
  // An edge-only LL cycle varies irrelevant permutation without disturbing the target pair/corners.
  for(const witness of ['M2 U M U2 M\' U M2','M2 U\' M U2 M\' U\' M2'])for(const v of c.variants){
   const state=kp.defaultPattern().applyAlg(`${witness} ${v.setup}`);
   expect(prerequisite(c.family,state)).toBe(true);
   expect(goal(c.family,state.applyAlg(v.notation))).toBe(true);
  }
 }
});
it('loadImported retries after failure and supports force refresh without stale cache',async()=>{
 const validJson=readFileSync('public/algorithms/f2l-v1.json','utf8');
 const fetchMock=vi.fn()
  .mockResolvedValueOnce({ok:false,text:async()=>''})
  .mockResolvedValueOnce({ok:true,text:async()=>validJson})
  .mockResolvedValueOnce({ok:true,text:async()=>validJson});
 vi.stubGlobal('fetch',fetchMock);
 try{
  await expect(loadImported('f2l',true)).rejects.toThrow('Collection unavailable');
  const first=await loadImported('f2l');
  expect(first).toHaveLength(41);
  const cached=await loadImported('f2l');
  expect(cached).toBe(first);
  expect(fetchMock).toHaveBeenCalledTimes(2);
  const forced=await loadImported('f2l',true);
  expect(forced).toHaveLength(41);
  expect(fetchMock).toHaveBeenCalledTimes(3);
 }finally{
  vi.unstubAllGlobals();
 }
});
