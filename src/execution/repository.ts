import {isAttempt,type ExecutionAttempt} from './records';
import {isPenalty,type Penalty} from '../core/penalties';
export function createExecutionRepository(name='cubelab-execution'){
 let database:Promise<IDBDatabase>|undefined;
 function open(){return database??=new Promise<IDBDatabase>((resolve,reject)=>{const r=indexedDB.open(name,1);r.onupgradeneeded=()=>{const s=r.result.createObjectStore('attempts',{keyPath:'id'});s.createIndex('variantKey','variantKey');};r.onsuccess=()=>{const db=r.result;db.onversionchange=()=>{db.close();database=undefined;};resolve(db);};r.onerror=()=>{database=undefined;reject(r.error);};r.onblocked=()=>{database=undefined;reject(new Error('Execution storage blocked'));};});}
 async function run<T>(mode:IDBTransactionMode,operation:(s:IDBObjectStore)=>IDBRequest<T>){const db=await open();return new Promise<T>((resolve,reject)=>{const tx=db.transaction('attempts',mode);let r:IDBRequest<T>;try{r=operation(tx.objectStore('attempts'));}catch{tx.abort();}tx.oncomplete=()=>resolve(r.result);tx.onabort=()=>reject(new Error('Execution transaction failed'));tx.onerror=()=>reject(tx.error);});}
 return {
  async list(variantKey?:string){const rows:unknown[]=await run('readonly',s=>variantKey?s.index('variantKey').getAll(variantKey):s.getAll());if(rows.some(a=>!isAttempt(a)))throw new Error('Invalid execution history');return rows as ExecutionAttempt[];},
  async put(a:ExecutionAttempt){if(!isAttempt(a))throw new Error('Invalid execution attempt');await run('readwrite',s=>s.add(a));},
  async upsertMany(attempts:readonly ExecutionAttempt[]){
   if(!attempts.length)return;
   for(const a of attempts){if(!isAttempt(a))throw new Error('Invalid execution attempt');}
   const db=await open();
   return new Promise<void>((resolve,reject)=>{
    const tx=db.transaction('attempts','readwrite'),s=tx.objectStore('attempts');
    try{for(const a of attempts)s.put(a);}catch(err){tx.abort();reject(err);return;}
    tx.oncomplete=()=>resolve();tx.onabort=()=>reject(tx.error??new Error('Execution transaction failed'));tx.onerror=()=>reject(tx.error??new Error('Execution import failed'));
   });
  },
  async remove(id:string){await run('readwrite',s=>s.delete(id));},
  async clear(){await run('readwrite',s=>s.clear());},
  async penalty(id:string,penalty:Penalty){if(!isPenalty(penalty))throw new Error('Invalid penalty');const db=await open();return new Promise<ExecutionAttempt>((resolve,reject)=>{const tx=db.transaction('attempts','readwrite'),s=tx.objectStore('attempts');let result:ExecutionAttempt;const r=s.get(id);r.onsuccess=()=>{if(!isAttempt(r.result)){tx.abort();return;}result={...r.result,manualPenalty:penalty};try{s.put(result);}catch{tx.abort();}};tx.oncomplete=()=>resolve(result);tx.onabort=()=>reject(new Error('Execution edit failed'));tx.onerror=()=>reject(tx.error);});},
 };
}
export const executionRepository=createExecutionRepository();
