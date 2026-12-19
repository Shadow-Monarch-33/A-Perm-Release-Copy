import {puzzles} from 'cubing/puzzles';
import {algorithmCases} from '../algorithms/data/cases';
import {CMLL_42_CASES} from '../algorithms/data/roux';
import {casePattern,validateCase} from '../algorithms/cube';
import {loadImported,asVariant} from '../imports/runtime';
import {goal,prerequisite,signature,type ImportFamily} from '../imports/validation';
import type {AlgorithmVariant} from '../algorithms/types';
import {isExercise,type Exercise} from './records';
export type ExecutionTarget={family:string;caseId:string;variantId:string};
export type ExecutionCase={id:string;name:string;family:ImportFamily;variants:AlgorithmVariant[];signature?:string};
export const executionFamilies=['pll','oll','f2l','cmll','coll'] as const;
function importedExecutionCase(c: Awaited<ReturnType<typeof loadImported>>[number]): ExecutionCase {
 return {id:c.id,name:c.name,family:c.family,variants:[asVariant(c.variants[0])],signature:c.signature};
}
export async function executionCases(family:string, requestedImportedCaseId?:string):Promise<ExecutionCase[]>{
 if(!executionFamilies.some(f=>f===family))throw new Error('Unsupported execution family');
 if(family==='pll'||family==='oll')return algorithmCases.filter(c=>c.familyId===family).map(c=>({id:c.id,name:c.name,family,variants:[c.variants[0]]}));
 if(family==='cmll'){
  const kp=await puzzles['3x3x3'].kpuzzle();
  const cases:ExecutionCase[] = CMLL_42_CASES.map(c=>({id:c.id,name:c.name,family:'cmll',signature:signature('cmll',kp.defaultPattern().applyAlg(c.setup)),variants:[{id:`${c.id}-v1`,notation:c.alg,setup:c.setup,orientation:'Yellow up · White down',reference:{title:'Roux CMLL',url:'https://www.speedsolving.com/wiki/index.php/CMLL'}}]}));
  if(requestedImportedCaseId?.startsWith("import-logiqx-cmll-")){
   const row=(await loadImported("cmll")).find(c=>c.id===requestedImportedCaseId);
   if(row)cases.push(importedExecutionCase(row));
  }
  return cases;
 }
 const imported=await loadImported(family).catch(()=>{throw new Error('Execution collection unavailable');});
 return imported.map(importedExecutionCase);
}
async function digest(text:string){return [...new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(text)))].map(n=>n.toString(16).padStart(2,'0')).join('');}
export async function prepareExercise(c:ExecutionCase,v:AlgorithmVariant):Promise<Exercise>{
 if(!c.variants.some(x=>x.id===v.id&&x.notation===v.notation&&x.setup===v.setup))throw new Error('Unverified variant');
 const kp=await puzzles['3x3x3'].kpuzzle(),start=kp.defaultPattern().applyAlg(v.setup),end=start.applyAlg(v.notation);
 if(!prerequisite(c.family,start)||!goal(c.family,end)||!start.patternData.CENTERS.pieces.every((n,i)=>n===i)||!end.patternData.CENTERS.pieces.every((n,i)=>n===i))throw new Error('Execution setup or stage goal invalid');
 const original=algorithmCases.find(e=>e.id===c.id);
 if((c.family==='oll'||c.family==='pll') && !original)throw new Error('Unknown last-layer case');
 if(original && original.familyId!==c.family)throw new Error('Case family mismatch');
 if(original?.familyId==='oll' && v.id!==original.variants[0].id){
  // Imported OLL setups can permute the last layer or hold it at another AUF.
  // Bind the signature to the numbered case as well as the supplied setup.
  const expected=signature('oll',casePattern(kp,original));
  if(c.signature!==expected || signature('oll',start)!==expected)throw new Error('OLL case mismatch');
 }else if(original)validateCase(kp,{...original,variants:[v]});
 else if(!c.signature||signature(c.family,start)!==c.signature)throw new Error('Imported case signature mismatch');
 const notationHash=await digest(v.notation.trim().replace(/\s+/g,' '));
 const exercise={caseId:c.id,caseName:c.name,family:c.family,variantId:v.id,variantName:v.id===c.variants[0].id?'Primary':`Alternative · ${v.id}`,variantKey:`${c.id}:${v.id}:${notationHash}`,notation:v.notation,setup:v.setup,setupId:await digest(v.setup),orientation:v.orientation,goal:c.family==='f2l'?'Pair inserted; cross and other slots preserved':c.family==='cmll'||c.family==='coll'?'Corners solved; edges may remain':c.family==='oll'?'Last layer oriented; PLL may remain':'Cube solved',source:v.reference.url};
 if(!isExercise(exercise))throw new Error('Execution metadata invalid');return exercise;
}
