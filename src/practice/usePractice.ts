import {useEffect,useRef,useState} from 'react';
import {practiceRepository as repo} from './repository';
import type {Session} from './session';
export function usePractice(){
 const [session,setSession]=useState<Session|null>(null),[loading,setLoading]=useState(true),[pending,setPending]=useState(false),[error,setError]=useState('');
 const [restoredId,setRestoredId]=useState<string|null>(null);
 const [retry,setRetry]=useState<Session|null>(null);const busy=useRef(false);
 useEffect(()=>{let disposed=false;const load=()=>repo.latest().then(s=>{if(!disposed){setSession(s);setRestoredId(s?.question?.id??null);}}).catch(()=>{if(!disposed)setError('Previous practice could not load. Saved records have not been deleted. You can start a new session.');}).finally(()=>{if(!disposed)setLoading(false);});void load();const onImported=()=>{if(!busy.current&&!retry)void load();};window.addEventListener('aperm:data-imported',onImported);return()=>{disposed=true;window.removeEventListener('aperm:data-imported',onImported);};},[retry]);
 async function write(next:Session,expected:number){
  if(busy.current)return false;busy.current=true;setPending(true);
  try{const saved=await repo.save(next,expected);setSession(saved);setRetry(null);setError('');return true;}
  catch(e){setRetry(next);setError(e instanceof Error&&e.message.includes('another tab')?'Practice changed in another tab. Reload to continue.':'Practice has not saved. Keep this page open and retry before continuing.');return false;}
  finally{busy.current=false;setPending(false);}
 }
 return {session,restoredId,loading,pending,error,retry,commit:(s:Session)=>write({...s,revision:s.revision+1,updatedAt:Date.now()},s.revision),retrySave:()=>retry&&write(retry,retry.revision-1)};
}
