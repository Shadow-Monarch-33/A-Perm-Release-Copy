import {readFile,writeFile,mkdir} from 'node:fs/promises';
import {createHash} from 'node:crypto';
import {join} from 'node:path';
import {puzzles} from 'cubing/puzzles';
import {literals} from './source-literals';
import {normalize,rotations,referenceStart,signature,validateVariant,prerequisite,type ImportFamily,type ImportedCase} from '../src/imports/validation';
import {algorithmCases} from '../src/algorithms/data/cases';
import {casePattern} from '../src/algorithms/cube';
const config=JSON.parse(await readFile(process.argv[2]??'data/imports/sources.json','utf8'));
const lock=JSON.parse(await readFile('data/imports/source-lock.json','utf8'));
const kp=await puzzles['3x3x3'].kpuzzle(),frames=rotations(kp);
const hash=(s:string)=>createHash('sha256').update(s).digest('hex');
const records:ImportedCase[]=[],issues:{family:string;sourceId:string;status:string;reason:string}[]=[],files:Record<string,string>={};
async function source(root:string,path:string){const s=await readFile(join(root,path),'utf8');const id=Object.keys(config).find(id=>config[id].root===root),key=`${id}:${path}`;if(lock[key]!==hash(s))throw new Error(`Source hash mismatch: ${key}`);files[key]=hash(s);return literals(s);}
const tao=await source(config.tao.root,'js/alg_list.js');
const moishy=await source(config.moishy.root,'packages/algsets/src/f2l/index.ts');
const fixtures:Record<string,Set<string>>={};
for(const [family,set] of [['coll','COLL'],['cmll','CMLL'],['cll','cll_333'],['ell','ELL'],['zbll','zbll_full']] as const){
 const keys=new Set<string>();for(const rows of Object.values(tao[set] as Record<string,string[]>??{}))for(const cell of rows)for(const raw of cell.split('/'))try{const n=normalize(raw),p=referenceStart(kp,n,frames).pattern;if(prerequisite(family,p))keys.add(signature(family,p));}catch{/* Invalid independent reference cannot establish identity. */}fixtures[family]=keys;
}
for(const e of algorithmCases.filter(e=>['pll-aa','pll-ab','pll-t','pll-y'].includes(e.id)))for(const f of ['cmll','coll','cll'] as const)fixtures[f].add(signature(f,casePattern(kp,e)));
const f2lFixtures=new Map<string,string>();
for(const c of (moishy.CASES??[]) as {id:string;algs:{fr:string[]}}[]){try{f2lFixtures.set(c.id,signature('f2l',referenceStart(kp,normalize(c.algs.fr[0]),frames).pattern));}catch{/* No fixture: quarantine. */}}
for(const family of ['f2l','cmll','coll','oll','pll'] as ImportFamily[]){
 const data=await source(config.logiqx.root,`data/${family}.js`),set=data.algSet as {cases:{id:string;name:string;algs:{alg:string;name?:string;vars?:{alg:string}[]}[]}[]};
 for(const c of set.cases){
  if(family==='f2l'&&c.id==='37')continue;
  const f2lNum=family==='f2l'?(parseInt(c.id,10)<=36?c.id:String(parseInt(c.id,10)-1)):c.id;
  const id=family==='oll'?`oll-${c.id}`:family==='pll'?`pll-${c.id.toLowerCase()}`:`import-logiqx-${family}-${f2lNum}`;
  const existing=algorithmCases.find(e=>e.id===id);
  const candidates=c.algs.flatMap(a=>[{raw:a.alg,label:a.name??''},...(a.vars??[]).map(v=>({raw:v.alg,label:a.name??''}))]);
  let start=existing?casePattern(kp,existing):null,setup=existing?.variants[0].setup??'',sig=start?signature(family,start):'';
  if(!start){for(const a of candidates){try{const ref=referenceStart(kp,normalize(a.raw),frames);if(!prerequisite(family,ref.pattern))continue;const k=signature(family,ref.pattern);if(family==='f2l'?f2lFixtures.get(`f2l-${f2lNum}`)!==k:!fixtures[family]?.has(k))continue;start=ref.pattern;setup=ref.setup;sig=k;break;}catch{/* Try another source variant. */}}}
  if(!start){issues.push({family,sourceId:f2lNum,status:'unresolved',reason:'No independently matching case fixture with supported prerequisites'});continue;}
  const num=parseInt(f2lNum,10);
  const f2lCategory=num<=4?'Basic cases':(num<=8||num===15||num===16)?'Same colour on top':num<=14?'Different colours on top':num<=24?'White facing up':num<=30?'Corner in slot':num<=36?'Edge in slot':'Both pieces in slot';
  const entry:ImportedCase={id,sourceId:f2lNum,sourceName:c.name,name:existing?.name??`${family.toUpperCase()} ${f2lNum}`,family,group:family==='f2l'?f2lCategory:c.name.replace(/\s*#\d+.*$/,'')||family.toUpperCase(),signature:sig,variants:[]};
  const exact=new Set(existing?.variants.map(v=>normalize(v.notation))??[]),transforms=new Map<string,string>();
  for(const [i,a] of candidates.entries())try{
   const n=normalize(a.raw);if(exact.has(n)){issues.push({family,sourceId:f2lNum,status:'duplicate',reason:'Exact normalized sequence'});continue;}exact.add(n);
   const notation=validateVariant(family,start,n,frames),transformation=hash(JSON.stringify(kp.algToTransformation(notation).transformationData));
   const v={id:`logiqx-${family}-${f2lNum}-${hash(n).slice(0,16)}`,notation,setup,sourceNotation:a.raw,holding:a.label,sourcePath:`data/${family}.js#${c.id}/${i}`,status:'independently-cross-checked' as const,transformation};
   if(transforms.has(transformation))issues.push({family,sourceId:f2lNum,status:'equivalent',reason:`Same transformation as ${transforms.get(transformation)}; distinct execution retained`});transforms.set(transformation,v.id);entry.variants.push(v);
  }catch(e){issues.push({family,sourceId:f2lNum,status:'rejected',reason:String(e instanceof Error?e.message:e)});}
  if(entry.variants.length)records.push(entry);
 }
}
records.sort((a,b)=>a.id.localeCompare(b.id,'en',{numeric:true}));
const fixtureReport={version:1,f2l:[...f2lFixtures.entries()],families:Object.fromEntries(Object.entries(fixtures).map(([f,keys])=>[f,[...keys].sort()]))};
await writeFile('data/imports/fixtures.json',JSON.stringify(fixtureReport,null,2)+'\n');
const seenSignatures=new Set<string>();for(const c of records){const key=`${c.family}:${c.signature}`;if(seenSignatures.has(key))throw new Error(`Duplicate case signature: ${c.id}`);seenSignatures.add(key);}
await writeFile('src/imports/counts.json',JSON.stringify(Object.fromEntries(['f2l','cmll','coll'].map(f=>[f,records.filter(r=>r.family===f).length])),null,2)+'\n');
const sanitizeMeta=({root:_r,...rest}:{root?:string;[k:string]:unknown})=>rest;
const provenance={version:1,source:sanitizeMeta(config.logiqx),secondary:[sanitizeMeta(config.tao),sanitizeMeta(config.moishy)],files};
// Only reviewed output paths are writable; no input-derived path is used for writes.
await mkdir('public/algorithms',{recursive:true});await writeFile('data/imports/imported-v1.json',JSON.stringify({version:1,provenance,cases:records},null,2)+'\n');
for(const family of ['f2l','cmll','coll','oll','pll'])await writeFile(`public/algorithms/${family}-v1.json`,JSON.stringify({version:1,provenance,cases:records.filter(r=>r.family===family)},null,2)+'\n');
const families=Object.fromEntries(['f2l','cmll','coll','oll','pll'].map(f=>[f,{acceptedCases:records.filter(r=>r.family===f).length,acceptedVariants:records.filter(r=>r.family===f).reduce((n,r)=>n+r.variants.length,0),unresolved:issues.filter(i=>i.family===f&&i.status==='unresolved').length,rejected:issues.filter(i=>i.family===f&&i.status==='rejected').length,duplicates:issues.filter(i=>i.family===f&&i.status==='duplicate').length,equivalent:issues.filter(i=>i.family===f&&i.status==='equivalent').length}]));
await writeFile('data/imports/manifest.json',JSON.stringify({version:1,provenance,families,issues},null,2)+'\n');
console.log(JSON.stringify(families,null,2));
