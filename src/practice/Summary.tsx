import {collection} from './collections';
import {summary,type Session,type Config} from './session';
export function Summary({session:s,disabled,fresh,configure}:{session:Session;disabled:boolean;fresh:(config:Config)=>void;configure:()=>void}){
 const result=summary(s),recognition=s.config.mode==='recognition',c=collection(s.config.collectionId);
 return <section className="practice-summary" aria-label="Practice results">
  <h2>{s.status==='completed'?'Session complete':'Session ended'}</h2><p>{recognition?'Recognition':'Algorithm Recall'} · {c.name}</p>
  <dl className="practice-results"><div><dt>{recognition?'Answered':'Assessed'}</dt><dd>{result.answered}</dd></div><div><dt>{recognition?'Correct':'Got it'}</dt><dd>{result.correct}</dd></div><div><dt>{recognition?'Accuracy':'Self-reported recall'}</dt><dd>{result.percent===null?'—':`${Math.round(result.percent)}%`}</dd></div>
  {!recognition&&<div><dt>Missed it</dt><dd>{result.missed}</dd></div>}
  {recognition&&<div><dt>Mean valid response</dt><dd>{result.meanResponseMs===null?'—':`${(result.meanResponseMs/1000).toFixed(2)}s`}</dd></div>}</dl>
  {recognition&&<p className="muted">{result.timed} uninterrupted {result.timed===1?'response':'responses'} timed. Paused or refreshed questions do not contribute to speed.</p>}
  {!recognition&&<p className="muted">These are your memory assessments, not verified physical executions.</p>}
  {s.abandonedQuestion&&<p className="muted">The unanswered question was left unscored.</p>}
  {result.missedIds.length>0&&<div className="practice-missed"><h3>Missed cases</h3><p>{result.missedIds.map(c.label).join(' · ')}</p></div>}
  <div className="practice-summary-actions">{result.missedIds.length>0&&<button disabled={disabled} onClick={()=>fresh({...s.config,eligibleIds:result.missedIds})}>Review missed cases</button>}<button disabled={disabled} onClick={configure}>New session</button></div>
 </section>;
}
