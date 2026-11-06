import {puzzles} from 'cubing/puzzles';
import {algorithmCases} from '../algorithms/data/cases';
import {casePattern,validateCase} from '../algorithms/cube';
import {loadImported,asVariant} from '../imports/runtime';
import {goal,prerequisite,signature,type ImportFamily,type ImportedCase} from '../imports/validation';
import type {AlgorithmVariant} from '../algorithms/types';
import {isExercise,type Exercise} from './records';
export type ExecutionTarget={family:string;caseId:string;variantId:string};
export type ExecutionCase={id:string;name:string;family:ImportFamily;variants:AlgorithmVariant[];signature?:string};
export const executionFamilies=['pll','oll','f2l','cmll','coll'] as const;
export async function executionCases(family:string):Promise<ExecutionCase[]>{
 if(!executionFamilies.some(f=>f===family))throw new Error('Unsupported execution family');
 let imported:ImportedCase[]|undefined;try{imported=await loadImported(family);}catch{if(family!=='pll'&&family!=='oll')throw new Error('Execution collection unavailable');}
 if(family==='pll'||family==='oll')return algorithmCases.filter(c=>c.familyId===family).map(c=>({id:c.id,name:c.name,family,variants:[...c.variants,...(imported?.find(e=>e.id===c.id)?.variants.map(asVariant)??[])]}));
 return imported!.map(c=>({id:c.id,name:c.name,family:c.family,variants:c.variants.map(asVariant),signature:c.signature}));
}
async function digest(text:string){return [...new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(text)))].map(n=>n.toString(16).padStart(2,'0')).join('');}
export async function prepareExercise(c:ExecutionCase,v:AlgorithmVariant):Promise<Exercise>{
 if(!c.variants.some(x=>x.id===v.id&&x.notation===v.notation&&x.setup===v.setup))throw new Error('Unverified variant');
 const kp=await puzzles['3x3x3'].kpuzzle(),start=kp.defaultPattern().applyAlg(v.setup),end=start.applyAlg(v.notation);
 if(!prerequisite(c.family,start)||!goal(c.family,end)||!start.patternData.CENTERS.pieces.every((n,i)=>n===i)||!end.patternData.CENTERS.pieces.every((n,i)=>n===i))throw new Error('Execution setup or stage goal invalid');
 const original=algorithmCases.find(e=>e.id===c.id);
 if(original){validateCase(kp,{...original,variants:[v]});if(!start.isIdentical(casePattern(kp,original)))throw new Error('Case state mismatch');}
 else if(!c.signature||signature(c.family,start)!==c.signature)throw new Error('Imported case signature mismatch');
 const notationHash=await digest(v.notation.trim().replace(/\s+/g,' '));
 const exercise={caseId:c.id,caseName:c.name,family:c.family,variantId:v.id,variantName:v.id===c.variants[0].id?'Primary':`Alternative · ${v.id}`,variantKey:`${c.id}:${v.id}:${notationHash}`,notation:v.notation,setup:v.setup,setupId:await digest(v.setup),orientation:v.orientation,goal:c.family==='f2l'?'Pair inserted; cross and other slots preserved':c.family==='cmll'||c.family==='coll'?'Corners solved; edges may remain':c.family==='oll'?'Last layer oriented; PLL may remain':'Cube solved',source:v.reference.url};
 if(!isExercise(exercise))throw new Error('Execution metadata invalid');return exercise;
}
