import type {ExecutionTarget} from './exercises';
const key='cubelab-execution-selection';
export function savedExecutionSelection():ExecutionTarget|undefined{try{const v=JSON.parse(localStorage.getItem(key)??'null');if(v?.version===1&&['oll','pll','f2l','cmll','coll'].includes(v.family)&&typeof v.caseId==='string'&&v.caseId.length<200&&typeof v.variantId==='string'&&v.variantId.length<200)return {family:v.family,caseId:v.caseId,variantId:v.variantId};}catch{/* Default selection remains usable without local preferences. */}return undefined;}
export function rememberExecutionSelection(target:ExecutionTarget){try{localStorage.setItem(key,JSON.stringify({version:1,...target}));}catch{/* Attempt persistence is independent and reports failures. */}}
