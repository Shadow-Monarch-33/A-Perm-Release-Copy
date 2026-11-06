import {lazy,Suspense,useEffect,useState} from 'react';
import {usePractice} from './usePractice';
import {newSession,nextQuestion,answer,type Config} from './session';
import {collection} from './collections';
import {Setup} from './Setup';
import {Question} from './Question';
import {Summary} from './Summary';
import type {ExecutionTarget} from '../execution/exercises';
import type {Preferences} from '../data/preferences';
const Execution=lazy(()=>import('../execution/Execution'));
export default function Practice({visible,blocked,launch,preferences,onActive}: {visible:boolean;blocked:boolean;launch?:{id?:string;serial:number;execution?:ExecutionTarget};preferences:Preferences;onActive:(active:boolean)=>void}){
 const [execution,setExecution]=useState(false),[executionVisited,setExecutionVisited]=useState(false);
 function execute(){setExecutionVisited(true);setExecution(true);}
 const store=usePractice();const [setup,setSetup]=useState(false);const [initial,setInitial]=useState<Partial<Config>>({});const [request,setRequest]=useState('');
 useEffect(()=>{if(!launch||store.loading)return;if(launch.execution){execute();return;}if(!launch.id)return;setExecution(false);setInitial({collectionId:launch.id});setRequest(launch.id);if(store.session?.status!=='active')setSetup(true);},[launch,store.loading]);
 const s=store.session,active=s?.status==='active',disabled=store.pending||!!store.retry;
 const fresh=(config:Config)=>{void store.commit(newSession(config)).then(ok=>{if(ok){setSetup(false);setRequest('');}});};
 if(store.loading)return <p role="status">Loading practice…</p>;

 return <>{executionVisited&&<div hidden={!execution}><Suspense fallback={<p role="status">Loading execution…</p>}><Execution visible={visible&&execution} blocked={blocked} preferences={preferences} onActive={onActive} launch={launch?.execution} changeMode={mode=>{setExecution(false);setSetup(!active);setInitial({mode});}}/></Suspense></div>}<div hidden={execution}><section className="practice-workspace" data-timer-shortcuts="off">{(!active||setup)&&<h1>Practice</h1>}
  {store.error&&<div role="alert" className="practice-error"><p>{store.error}</p>{store.retry&&<button disabled={store.pending} onClick={async()=>{const starting=store.retry?.id!==s?.id;if(await store.retrySave()&&starting){setSetup(false);setRequest('');}}}>Retry saving practice</button>}</div>}
  {request&&active&&<p className="muted">Your current session is paused. End it before switching to {collection(request).name}.</p>}
  {setup||!s?<Setup key={request||'setup'} visible={visible} initial={initial} disabled={disabled} start={fresh} execute={execute}/>:active?<Question key={s.question!.id} session={s} restored={store.restoredId===s.question!.id} visible={visible&&!blocked&&!execution} disabled={disabled} reveal={()=>void store.commit({...s,question:{...s.question!,revealed:true}})} respond={(value,ms,interrupted)=>void store.commit(answer(s,value,ms,interrupted))} next={()=>void store.commit(nextQuestion(s))} end={()=>void store.commit({...s,status:'ended',abandonedQuestion:s.attempts.some(a=>a.id===s.question!.id)?undefined:s.question!,question:null})}/>:<Summary session={s} disabled={disabled} fresh={fresh} configure={()=>setSetup(true)}/>}
 </section></div></>;
}
