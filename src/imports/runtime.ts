import type { ImportedCase, ImportedVariant } from './validation';
export const importedFamilies=['f2l','cmll','coll'] as const;
export const importedRoutes=[
 {method:'cfop',stage:'cfop-f2l',family:'f2l',label:'F2L · front-right slot'},
 {method:'roux',stage:'roux-cmll',family:'cmll',label:'CMLL'},
 {method:'zz',stage:'zz-corners',family:'coll',label:'COLL'},
] as const;
export {default as importedCounts} from './counts.json';
export function readImported(value:unknown):ImportedCase[]{
 if(!value||typeof value!=='object'||!('version' in value)||value.version!==1||!('cases' in value)||!Array.isArray(value.cases)||value.cases.length>5000)throw new Error('Unsupported collection');
 const seen=new Set<string>();
 return value.cases.map((c:ImportedCase)=>{
  if(!c||typeof c.id!=='string'||seen.has(c.id)||!Array.isArray(c.variants)||!c.variants.length||c.variants.length>100||!['f2l','cmll','coll','oll','pll'].includes(c.family)||typeof c.name!=='string'||c.name.length>200||typeof c.signature!=='string'||typeof c.group!=='string'||typeof c.sourceId!=='string')throw new Error('Invalid imported case');seen.add(c.id);
  for(const v of c.variants)if(!v||typeof v.id!=='string'||typeof v.notation!=='string'||v.notation.length>4000||typeof v.setup!=='string'||v.setup.length>4000||v.status!=='independently-cross-checked')throw new Error('Invalid imported variant');
  return c;
 });
}
const requests=new Map<string,Promise<ImportedCase[]>>();
export function loadImported(family:string,force=false){
 if(!['f2l','cmll','coll','oll','pll'].includes(family))return Promise.reject(new Error('Unsupported family'));
 if(force)requests.delete(family);
 if(!requests.has(family))requests.set(family,fetch(`/algorithms/${family}-v1.json`).then(async r=>{if(!r.ok)throw new Error('Collection unavailable');const text=await r.text();if(text.length>1_000_000)throw new Error('Collection too large');return readImported(JSON.parse(text));}).catch(e=>{requests.delete(family);throw e;}));
 return requests.get(family)!;
}
export function asVariant(v:ImportedVariant){return {id:v.id,notation:v.notation,setup:v.setup,reference:{title:'Logiqx · GPL-3.0 data · cross-source checked',url:'https://github.com/Logiqx/cubing-algs'},orientation:'Yellow U · white D · green F · red R. Alignment and final frame/AUF are included. Source sequence is preserved in the import data.'};}
