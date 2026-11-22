import {useEffect,useRef,useState} from 'react';
import {executionRepository as repo} from './repository';
import type {ExecutionAttempt} from './records';
import type {Penalty} from '../core/penalties';
export function useExecutionHistory(){
 const [rows,setRows]=useState<ExecutionAttempt[]>([]),[loading,setLoading]=useState(true),[pending,setPending]=useState(false),[unsaved,setUnsaved]=useState<ExecutionAttempt|null>(null),[error,setError]=useState(''),[loadFailed,setLoadFailed]=useState(false);const busy=useRef(false);
 useEffect(()=>{const load=()=>void repo.list().then(setRows).catch(()=>{setLoadFailed(true);setError('Execution history could not load. Reload to retry.');}).finally(()=>setLoading(false));load();const onImported=()=>{if(!busy.current&&!unsaved)load();};window.addEventListener('aperm:data-imported',onImported);return()=>window.removeEventListener('aperm:data-imported',onImported);},[unsaved]);
 async function save(a:ExecutionAttempt){if(busy.current)return false;busy.current=true;setPending(true);try{await repo.put(a);setRows(r=>[a,...r]);setUnsaved(null);setError('');return true;}catch{setUnsaved(a);setError('Execution not saved. Keep this page open and retry.');return false;}finally{busy.current=false;setPending(false);}}
 async function penalty(id:string,p:Penalty){if(busy.current)return false;busy.current=true;setPending(true);try{const a=await repo.penalty(id,p);setRows(r=>r.map(old=>old.id===id?a:old));setError('');return true;}catch{setError('Penalty could not be saved. The stored result is unchanged.');return false;}finally{busy.current=false;setPending(false);}}
 async function remove(id:string){if(busy.current)return false;busy.current=true;setPending(true);try{await repo.remove(id);setRows(r=>r.filter(a=>a.id!==id));setError('');return true;}catch{setError('Execution could not be deleted. The stored result is unchanged.');return false;}finally{busy.current=false;setPending(false);}}
 return {rows,loading,loadFailed,pending,unsaved,error,save,penalty,remove};
}
