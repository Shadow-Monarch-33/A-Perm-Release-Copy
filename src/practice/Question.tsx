import {lazy,Suspense,useEffect,useLayoutEffect,useRef,useState} from 'react';
import {puzzles} from 'cubing/puzzles';
import {CaseDiagram} from '../algorithms/components/CaseDiagram';
import {collection} from './collections';
import {presentation} from './presentation';
import type {Session} from './session';
const Viewer=lazy(()=>import('../algorithms/components/CubeViewer').catch(()=>({default:()=> <p role="status">Cube could not load. The verified notation remains available.</p>})));
type View=ReturnType<typeof presentation>;
export function Question({session,visible,restored,disabled,respond,next,end,reveal}: {
 session:Session;visible:boolean;restored:boolean;disabled:boolean;
 respond:(value:string,ms:number|null,interrupted:boolean)=>void;next:()=>void;end:()=>void;reveal:()=>void;
}){
 const q=session.question!,c=collection(session.config.collectionId),attempt=session.attempts.find(a=>a.id===q.id),recall=session.config.mode==='recall';
 const [view,setView]=useState<View|null>(null),[failed,setFailed]=useState(false),[ready,setReady]=useState(false),[viewer,setViewer]=useState(false),[interrupted,setInterrupted]=useState(restored);
 const started=useRef<number|null>(null),interruption=useRef(restored),committed=useRef(false);
 useEffect(()=>{
  let disposed=false;
  void puzzles['3x3x3'].kpuzzle().then(kp=>presentation(kp,c.id,q.caseId,q.auf)).then(v=>{if(!disposed)setView(v);}).catch(()=>{if(!disposed)setFailed(true);});
  return()=>{disposed=true;};
 },[c.id,q.caseId,q.auf]);
 useLayoutEffect(()=>{if(!view)return;const frame=requestAnimationFrame(()=>{started.current=performance.now();setReady(true);});return()=>cancelAnimationFrame(frame);},[view]);
 useEffect(()=>{
  const mark=()=>{interruption.current=true;setInterrupted(true);};
  if(!visible||document.hidden)mark();
  const hidden=()=>{if(document.hidden)mark();};
  document.addEventListener('visibilitychange',hidden);window.addEventListener('blur',mark);window.addEventListener('pagehide',mark);
  return()=>{document.removeEventListener('visibilitychange',hidden);window.removeEventListener('blur',mark);window.removeEventListener('pagehide',mark);};
 },[visible]);
 function choose(value:string){
  if(!ready||disabled||attempt||committed.current)return;
  committed.current=true;
  respond(value,interruption.current||started.current===null?null:performance.now()-started.current,interruption.current);
 }
 const assessment=!attempt&&recall&&q.revealed?<div className="practice-assessment"><p className="muted">How was your recall? Self-assessment only.</p><div><button disabled={disabled||!ready||!visible} onClick={()=>choose('got')}>Got it</button><button disabled={disabled||!ready||!visible} onClick={()=>choose('missed')}>Missed it</button></div></div>:null;
 const notation=view?<><p className="muted">{view.alignment?`First align with ${view.alignment}, then:`:'Hold as shown. No additional AUF.'}</p><p className="algorithm-notation">{view.reference.notation}</p></>:null;
 const secondary=view?<>{recall&&<div className="practice-reference-diagram"><CaseDiagram entry={view.entry} focus={c.stage?.id==='eo'||c.stage?.id==='cp'?c.stage.id:undefined} label="Reference cube, yellow up, white down, green front at bottom"/></div>}<p className="muted">{view.reference.orientation}</p>{c.stage&&<p className="muted">Goal: {c.stage.goal}.</p>}<a className="practice-source" href={view.reference.reference.url} target="_blank" rel="noreferrer">Algorithm source</a><button className="text-button" onClick={()=>setViewer(v=>!v)}>{viewer?'Hide playback':'Show playback'}</button>{viewer&&visible&&<Suspense fallback={<p role="status">Loading cube…</p>}><Viewer revealOnMount variant={view.variant} visible={visible} completionLabel={c.stage?.goal??(c.family==='oll'?'Last layer oriented · PLL remains':undefined)}/></Suspense>}</>:null;
 return <section className={`practice-question ${recall&&q.revealed?'recall-revealed':''}`} aria-label="Practice question">
  <div className="practice-question-heading"><div><h1>{c.name}</h1><p>Question {q.ordinal}{session.config.length?` of ${session.config.length}`:''}</p></div><button className="text-button" disabled={disabled} onClick={end}>End session</button></div>
  {failed?<p role="alert">This case could not be prepared. End this session and try again; it has not been scored.</p>:!view?<p role="status" className="practice-loading">Preparing case…</p>:<>
   {recall&&<h2 className="practice-case-title">{c.label(q.caseId)}{c.id==='full-pll'?' perm':''}</h2>}
   <div className="practice-diagram"><CaseDiagram entry={view.entry} focus={c.stage?.id==='eo'||c.stage?.id==='cp'?c.stage.id:undefined} label="Practice cube, yellow up, white down, green front at bottom"/></div>
   {!attempt?(recall?<div className="practice-recall-actions">{!q.revealed&&<button disabled={disabled||!ready||!visible} onClick={reveal}>Reveal algorithm</button>}</div>:<div className="practice-answers">{q.choices.map(id=><button key={id} disabled={disabled||!ready||!visible} onClick={()=>choose(id)}>{c.label(id)}{c.id==='full-pll'?' perm':''}</button>)}</div>):<div className={`practice-feedback ${(attempt.mode==='recognition'?attempt.correct:attempt.assessment==='got')?'correct':'incorrect'}`} role="status">
    <h3>{attempt.mode==='recognition'?(attempt.correct?'Correct':'Not this time'):(attempt.assessment==='got'?'Marked Got it':'Marked Missed it')}</h3><p>{c.label(q.caseId)}{c.id==='full-pll'?' perm':''}</p>{attempt.mode==='recognition'&&<p className="muted">You chose {c.label(attempt.answer)}{attempt.responseMs===null?' · Interrupted timing':` · ${(attempt.responseMs/1000).toFixed(2)}s`}</p>}
   </div>}
   {interrupted&&!attempt&&!recall&&<p className="practice-timing-note">This question was paused. Its response time will not be scored.</p>}
   {(attempt||recall&&q.revealed)&&<>
    <div className="practice-solution">{recall?<><h3>Reference algorithm</h3>{notation}{assessment}<details className="practice-reference" onToggle={e=>{if(!e.currentTarget.open)setViewer(false);}}><summary>Holding & playback</summary>{secondary}</details></>:<details onToggle={e=>{if(!e.currentTarget.open)setViewer(false);}}><summary>Verified algorithm</summary>{notation}{secondary}</details>}</div>
    {attempt&&<button className="practice-next" disabled={disabled} onClick={next}>{session.config.length===session.attempts.length?'View results':'Next question'}</button>}
   </>}
  </>}
 </section>;
}
