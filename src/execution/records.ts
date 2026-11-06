import { isPenalty, effectiveResult, type Penalty } from '../core/penalties';
import { statistics } from '../core/statistics';
export type Exercise={caseId:string;caseName:string;family:string;variantId:string;variantName:string;variantKey:string;notation:string;setup:string;setupId:string;orientation:string;goal:string;source:string};
export type ExecutionAttempt=Exercise&{version:1;id:string;duration:number;completedAt:number;manualPenalty:Penalty};
const text=(v:unknown,max:number)=>typeof v==='string'&&v.length>0&&v.length<=max;
export function isExercise(v:unknown):v is Exercise{
 if(!v||typeof v!=='object')return false;const e=v as Exercise;
 return ['caseId','caseName','family','variantId','variantName','variantKey','setupId','source'].every(k=>text(e[k as keyof Exercise],500))&&text(e.notation,4000)&&text(e.setup,4000)&&text(e.orientation,1000)&&text(e.goal,500)&&e.source.startsWith('https://')&&e.variantKey.startsWith(`${e.caseId}:${e.variantId}:`)&&/^[a-f0-9]{64}$/.test(e.variantKey.slice(`${e.caseId}:${e.variantId}:`.length))&&/^[a-f0-9]{64}$/.test(e.setupId);
}
export function isAttempt(v:unknown):v is ExecutionAttempt{
 if(!isExercise(v))return false;const a=v as ExecutionAttempt;return !('inspectionPenalty' in a)&&a.version===1&&text(a.id,100)&&Number.isFinite(a.duration)&&a.duration>=0&&a.duration<=86400000&&Number.isFinite(a.completedAt)&&Number.isFinite(new Date(a.completedAt).getTime())&&isPenalty(a.manualPenalty);
}
export function variantStatistics(attempts:readonly ExecutionAttempt[],variantKey:string){
 const rows=attempts.filter(a=>a.variantKey===variantKey).sort((a,b)=>b.completedAt-a.completedAt||a.id.localeCompare(b.id));
 const solves=rows.map(a=>({...a,scramble:a.setup}));const valid=rows.map(a=>effectiveResult(a).duration).filter((n):n is number=>n!==null);
 return {...statistics(solves),mean:valid.length?valid.reduce((a,b)=>a+b,0)/valid.length:null,total:rows.length,rows};
}
