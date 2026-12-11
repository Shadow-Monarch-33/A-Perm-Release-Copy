import {isEventId,type EventId,getPuzzle} from '../core/events';
import {isPenalty,effectiveResult,type Penalty} from '../core/penalties';
import {computeWindowAverage,type Statistic} from '../core/statistics';
import {isSolve,type Solve} from '../data/solves';
export type Kind='sprint'|'ao5'|'pb'|'daily'|'ghost'|'negative-split'|'time-call';
export const challengeTitle: Record<Kind, string> = {
  sprint: "Single Sprint", ao5: "Ao5 Duel", pb: "PB Hunt", daily: "Daily Challenge", ghost: "Ghost Race",
  "negative-split": "Negative Split", "time-call": "Call Your Time",
};
export function challengeAttemptCount(kind: Kind): number {
  if (kind === 'pb' || kind === 'ghost') return 1;
  return kind === 'negative-split' || kind === 'time-call' ? 3 : 5;
}
export function isChallengeTarget(value: unknown): value is number {
  return typeof value === 'number' && Number.isInteger(value) && value >= 100 && value <= 3_600_000;
}
export type Result={duration:number;manualPenalty:Penalty;inspectionPenalty:Penalty};
export type Ghost={version:1;eventId:EventId;scramble:string;duration:number;manualPenalty:Penalty;inspectionPenalty:Penalty;effective:number|null;nickname:string;date?:number};
export type Definition={version:1;id:string;kind:Kind;eventId:EventId;scrambles:string[];createdAt:number;expiresAt?:number;generator:string;ghost?:Ghost;targetMs?:number};
export type Attempt={index:number;status:'reserved'|'pending'|'confirmed';startedAt:number;result?:Result;completedAt?:number};
export type Entry={version:1;definition:Definition;revision:number;nickname:string;attempts:Attempt[];completedAt?:number;peer?:{nickname:string;results:Result[]}};
const object=(v:unknown):v is Record<string,unknown>=>!!v&&typeof v==='object'&&!Array.isArray(v);
const finite=(n:unknown):n is number=>typeof n==='number'&&Number.isFinite(n)&&n>=0&&n<=8.64e15;
export const resultTime=(r:Result)=>effectiveResult(r).duration;
export function isResult(v:unknown):v is Result{return object(v)&&finite(v.duration)&&v.duration<=86400000&&isPenalty(v.manualPenalty)&&isPenalty(v.inspectionPenalty);}
export function isGhost(v:unknown):v is Ghost{return object(v)&&v.version===1&&isEventId(v.eventId)&&typeof v.scramble==='string'&&v.scramble.trim().length>0&&v.scramble.length<=5000&&v.effective===resultTime(v as unknown as Result)&&typeof v.nickname==='string'&&v.nickname.length<=40&&(v.date===undefined||finite(v.date))&&isResult(v);}
export function ghostFromSolve(s:Solve,nickname='My ghost'):Ghost{if(!isSolve(s)||!s.scramble.trim())throw Error('This solve has no usable scramble');return {version:1,eventId:s.eventId??'333',scramble:s.scramble,duration:s.duration,manualPenalty:s.manualPenalty??'none',inspectionPenalty:s.inspectionPenalty??'none',effective:effectiveResult(s).duration,nickname:nickname.trim().slice(0,40)||'Guest',date:s.completedAt};}
export function eligible(s:Solve,event:EventId,session='all'){return isSolve(s)&&(s.eventId??'333')===event&&!!s.scramble.trim()&&(session==='all'||(s.sessionId??`default-${event}`)===session);}
export function personalBest(rows:Solve[],event:EventId){return rows.filter(s=>eligible(s,event)&&effectiveResult(s).duration!==null).sort((a,b)=>effectiveResult(a).duration!-effectiveResult(b).duration!)[0];}
export function isDefinition(v:unknown):v is Definition{return object(v)&&v.version===1&&typeof v.id==='string'&&/^[a-zA-Z0-9_-]{1,120}$/.test(v.id)&&(v.kind==='daily'||!v.id.startsWith('daily-'))&&(typeof v.kind==='string'&&Object.hasOwn(challengeTitle,v.kind))&&(v.kind==='time-call'?isChallengeTarget(v.targetMs):v.targetMs===undefined)&&isEventId(v.eventId)&&finite(v.createdAt)&&(v.expiresAt===undefined||finite(v.expiresAt)&&v.expiresAt>v.createdAt)&&typeof v.generator==='string'&&v.generator.length<=100&&Array.isArray(v.scrambles)&&v.scrambles.length===challengeAttemptCount(v.kind as Kind)&&v.scrambles.every(s=>typeof s==='string'&&s.trim().length>0&&s.length<=5000)&&(['pb','ghost'].includes(String(v.kind))?isGhost(v.ghost)&&v.ghost.eventId===v.eventId&&v.ghost.scramble===v.scrambles[0]:v.ghost===undefined);}
export function isEntry(v:unknown):v is Entry{if(!object(v)||v.version!==1||!isDefinition(v.definition)||!Number.isInteger(v.revision)||Number(v.revision)<0||typeof v.nickname!=='string'||v.nickname.length>40||!Array.isArray(v.attempts)||v.attempts.length>v.definition.scrambles.length)return false;
 const attempts=v.attempts as Attempt[];if(!attempts.every((a,i)=>object(a)&&a.index===i&&finite(a.startedAt)&&['reserved','pending','confirmed'].includes(a.status)&&(a.status==='reserved'?a.result===undefined:isResult(a.result)&&finite(a.completedAt))&&(i===attempts.length-1||a.status==='confirmed')))return false;
 const finished=attempts.length===v.definition.scrambles.length&&attempts.every(a=>a.status==='confirmed');if(finished?!finite(v.completedAt):v.completedAt!==undefined)return false;
 return v.peer===undefined||object(v.peer)&&typeof v.peer.nickname==='string'&&v.peer.nickname.length<=40&&Array.isArray(v.peer.results)&&v.peer.results.length===v.definition.scrambles.length&&v.peer.results.every(isResult);
}
export function score(kind:Kind,results:Result[],targetMs?:number):Statistic{
 if(!results.length)return null;
 const times=results.map(resultTime);
 if(kind==='ao5'||kind==='daily')return computeWindowAverage(times,5);
 const valid=times.filter((n):n is number=>n!==null);
 if(kind==='negative-split'||kind==='time-call'){
  if(results.length!==challengeAttemptCount(kind))return null;
  if(valid.length!==results.length)return 'DNF';
  if(kind==='negative-split')return valid.every((time,i)=>i===0||time<valid[i-1])
    ? valid.reduce((sum,time)=>sum+time,0) : 'DNF';
  if(!isChallengeTarget(targetMs))return null;
  return valid.reduce((sum,time)=>sum+Math.abs(time-targetMs),0)/valid.length;
 }
 return valid.length?Math.min(...valid):'DNF';
}
export function compare(you:Statistic,other:Statistic){if(you===null||other===null)return 'Not finished';if(you==='DNF'&&other==='DNF')return 'Both DNF';if(you==='DNF')return 'Loss · DNF';if(other==='DNF')return 'Win · opponent DNF';const delta=you-other;if(delta!==0&&Math.abs(delta)<10)return `${delta<0?'Win':'Loss'} by <0.01s`;return delta===0?'Tie':`${delta<0?'Win':'Loss'} by ${(Math.abs(delta)/1000).toFixed(2)}s`;}
export function reserve(e:Entry,now=Date.now()):Entry{if(e.completedAt||e.definition.expiresAt!==undefined&&now>=e.definition.expiresAt||e.attempts.some(a=>a.status!=='confirmed'))throw Error('No attempt available');return {...e,attempts:[...e.attempts,{index:e.attempts.length,status:'reserved',startedAt:now}]};}
export function stop(e:Entry,index:number,result:Result,now=Date.now()):Entry{if(!isResult(result)||e.attempts[index]?.status!=='reserved'||index!==e.attempts.length-1)throw Error('Attempt already stopped or unavailable');return {...e,attempts:e.attempts.map(a=>a.index===index?{...a,status:'pending',result,completedAt:now}:a)};}
export function confirm(e:Entry,index:number,manualPenalty:Penalty,now=Date.now()):Entry{if(!isPenalty(manualPenalty)||e.attempts[index]?.status!=='pending'||index!==e.attempts.length-1)throw Error('Result already confirmed or unavailable');return {...e,attempts:e.attempts.map(a=>a.index===index?{...a,status:'confirmed',result:{...a.result!,manualPenalty}}:a),...(e.attempts.length===e.definition.scrambles.length?{completedAt:now}:{})};}
export function recover(e:Entry):Entry{const last=e.attempts.at(-1);return last?.status==='reserved'?stop(e,last.index,{duration:0,manualPenalty:'none',inspectionPenalty:'dnf'}):e;}
export function fresh(d:Definition,nickname:string,peer?:Entry['peer']):Entry{return {version:1,definition:d,revision:0,nickname:nickname.trim().slice(0,40)||'Guest',attempts:[],...(peer?{peer}:{})};}
export async function validateScrambles(d:Definition){const {puzzles}=await import('cubing/puzzles');const kp=await puzzles[getPuzzle(d.eventId).cubingPuzzleId].kpuzzle();for(const s of d.scrambles){if(/\d{3,}/.test(s))throw Error('Unsupported scramble repetition');const {Alg,Move,Newline}=await import('cubing/alg');const alg=new Alg(s);let count=0;for(const move of alg.experimentalExpand()){if(move instanceof Newline)continue;if(!(move instanceof Move))throw Error('Only move notation is supported');if(++count>1000)throw Error('Scramble too long');kp.algToTransformation(move.toString());}if(!count)throw Error('Empty scramble');kp.algToTransformation(alg);}}
