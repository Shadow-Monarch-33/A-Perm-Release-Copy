import { collection, collections, draw, choices } from './collections';
export type Mode='recognition'|'recall';
export type Config={mode:Mode;collectionId:string;eligibleIds:string[];length:10|20|null};
export type Question={id:string;ordinal:number;caseId:string;auf:number;choices:string[];timestamp:number;revealed:boolean};
type AttemptBase={id:string;sessionId:string;collectionId:string;caseId:string;timestamp:number;auf:number;variantId:string;interrupted:boolean};
export type Attempt=AttemptBase & ({mode:'recognition';answer:string;correctAnswer:string;correct:boolean;responseMs:number|null}|{mode:'recall';revealed:boolean;gradedBy?:'cube';assessment:'got'|'missed'});
export type Session={version:1;id:string;revision:number;config:Config;createdAt:number;updatedAt:number;status:'active'|'completed'|'ended';bag:string[];question:Question|null;attempts:Attempt[];abandonedQuestion?:Question};
export function nextQuestion(s:Session,random=Math.random):Session{
 if(s.status!=='active'||s.question&&!s.attempts.some(a=>a.id===s.question!.id))throw new Error('Finish this question first');
 if(s.config.length&&s.attempts.length>=s.config.length)return {...s,status:'completed',question:null};
 const selection=draw(s.config.eligibleIds,s.bag,s.attempts.at(-1)?.caseId,random);
 const ordinal=s.attempts.length+1;
 return {...s,bag:selection.bag,question:{id:`${s.id}:${ordinal}`,ordinal,caseId:selection.caseId,auf:Math.floor(random()*4),choices:choices(s.config.collectionId,selection.caseId,random),timestamp:Date.now(),revealed:false}};
}
export function newSession(config:Config):Session{
 const now=Date.now();
 const s:Session={version:1,id:crypto.randomUUID(),revision:0,config,createdAt:now,updatedAt:now,status:'active',bag:[],question:null,attempts:[]};
 if(!validConfig(config))throw new Error('Invalid practice configuration');
 return nextQuestion(s);
}
export function answer(s:Session,value:string,responseMs:number|null,interrupted:boolean,gradedBy?:'cube'):Session{
 const q=s.question;
 if(s.status!=='active'||!q||s.attempts.some(a=>a.id===q.id))throw new Error('Question already answered');
 const variant=collection(s.config.collectionId).entries.find(e=>e.id===q.caseId)!.variants[0];
 const base={id:q.id,sessionId:s.id,collectionId:s.config.collectionId,caseId:q.caseId,timestamp:q.timestamp,auf:q.auf,variantId:variant.id,interrupted};
 let attempt:Attempt;
 if(s.config.mode==='recognition'){
  if(!q.choices.includes(value)||responseMs!==null&&(!Number.isFinite(responseMs)||responseMs<0)||interrupted&&responseMs!==null)throw new Error('Invalid recognition answer');
  attempt={...base,mode:'recognition',answer:value,correctAnswer:q.caseId,correct:value===q.caseId,responseMs};
 }else{
  if(gradedBy==='cube'?q.revealed:!q.revealed)throw new Error('Invalid recall grading mode');
  if(value!=='got'&&value!=='missed')throw new Error('Invalid recall assessment');
  attempt={...base,mode:'recall',revealed:q.revealed,...(gradedBy?{gradedBy}:{}),assessment:value};
 }
 return {...s,attempts:[...s.attempts,attempt]};
}
export function summary(s:Session){
 const missed=s.attempts.filter(a=>a.mode==='recognition'?!a.correct:a.assessment==='missed');
 const validTimes=s.attempts.flatMap(a=>a.mode==='recognition'&&a.responseMs!==null?[a.responseMs]:[]);
 return {answered:s.attempts.length,correct:s.attempts.length-missed.length,missed:missed.length,missedIds:[...new Set(missed.map(a=>a.caseId))],percent:s.attempts.length?(s.attempts.length-missed.length)/s.attempts.length*100:null,meanResponseMs:validTimes.length?validTimes.reduce((a,b)=>a+b,0)/validTimes.length:null,timed:validTimes.length};
}
function validConfig(v:unknown):v is Config{
 if(!v||typeof v!=='object')return false;
 const c=v as Config;
 if(!['recognition','recall'].includes(c.mode)||!collections.some(x=>x.id===c.collectionId)||![10,20,null].includes(c.length)||!Array.isArray(c.eligibleIds)||!c.eligibleIds.length)return false;
 const ids=collection(c.collectionId).entries.map(e=>e.id);
 return c.eligibleIds.every(id=>ids.includes(id))&&new Set(c.eligibleIds).size===c.eligibleIds.length;
}
export function isSession(v:unknown):v is Session{
 if(!v||typeof v!=='object')return false;
 const s=v as Session;
 const time=(n:unknown)=>typeof n==='number'&&Number.isFinite(n)&&n>0&&Number.isFinite(new Date(n).getTime());
 if(s.version!==1||typeof s.id!=='string'||!s.id.length||s.id.length>100||!Number.isInteger(s.revision)||s.revision<0||!validConfig(s.config)||!time(s.createdAt)||!time(s.updatedAt)||!['active','completed','ended'].includes(s.status)||!Array.isArray(s.bag)||!Array.isArray(s.attempts))return false;
 const c=collection(s.config.collectionId),ids=c.entries.map(e=>e.id);
 const validQuestion=(q:Question)=>!!q&&typeof q==='object'&&Number.isInteger(q.ordinal)&&q.ordinal>0&&q.id===`${s.id}:${q.ordinal}`&&s.config.eligibleIds.includes(q.caseId)&&Number.isInteger(q.auf)&&q.auf>=0&&q.auf<=3&&time(q.timestamp)&&typeof q.revealed==='boolean'&&Array.isArray(q.choices)&&q.choices.length===Math.min(4,ids.length)&&new Set(q.choices).size===q.choices.length&&q.choices.every(id=>ids.includes(id))&&q.choices.includes(q.caseId);
 if(s.bag.some(id=>!s.config.eligibleIds.includes(id))||new Set(s.bag).size!==s.bag.length||s.question!==null&&!validQuestion(s.question)||s.abandonedQuestion!==undefined&&!validQuestion(s.abandonedQuestion))return false;
 if(s.status==='completed'&&(s.config.length===null||s.attempts.length!==s.config.length)||s.question&&s.config.length!==null&&s.question.ordinal>s.config.length||s.status==='active'&&!s.question||s.status!=='active'&&s.question!==null||s.config.length!==null&&s.attempts.length>s.config.length)return false;
 if(s.attempts.some((a,i)=>{
  if(!a||a.id!==`${s.id}:${i+1}`||a.sessionId!==s.id||a.collectionId!==s.config.collectionId||!s.config.eligibleIds.includes(a.caseId)||!time(a.timestamp)||!Number.isInteger(a.auf)||a.auf<0||a.auf>3||typeof a.interrupted!=='boolean'||a.variantId!==c.entries.find(e=>e.id===a.caseId)?.variants[0].id||a.mode!==s.config.mode)return true;
  return a.mode==='recognition'? !ids.includes(a.answer)||a.correctAnswer!==a.caseId||a.correct!==(a.answer===a.caseId)||a.responseMs!==null&&(!Number.isFinite(a.responseMs)||a.responseMs<0)||a.interrupted&&a.responseMs!==null: (a.gradedBy==='cube'?a.revealed!==false:a.gradedBy!==undefined||a.revealed!==true)||!['got','missed'].includes(a.assessment);
 }))return false;
 const last=s.attempts.at(-1),q=s.question;
 return !q||q.ordinal===s.attempts.length+1||q.ordinal===s.attempts.length&&last?.id===q.id&&last.caseId===q.caseId&&last.auf===q.auf&&last.timestamp===q.timestamp&&(last.mode!=='recognition'||q.choices.includes(last.answer));
}
