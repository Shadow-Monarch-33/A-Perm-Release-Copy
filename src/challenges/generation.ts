import { normalize222Scramble } from '../core/scramble222';
import { generatePracticeScramble } from '../core/scramble';
import type {EventId} from '../core/events';
import {challengeAttemptCount,isChallengeTarget,validateScrambles,type Definition,type Ghost,type Kind} from './engine';
export const dailyEvents:EventId[]=['222','333','444','555','666','777'];
export function dailyDefinition(eventId:EventId,date=new Date().toISOString().slice(0,10)):Definition{
 if(!dailyEvents.includes(eventId)||!/^\d{4}-\d{2}-\d{2}$/.test(date)||new Date(`${date}T00:00:00Z`).toISOString().slice(0,10)!==date)throw Error('Invalid daily event/date');
 const seedKey=`daily-v1-${eventId}-${date}`;const id=eventId==='222'?`daily-v2-${eventId}-${date}`:seedKey;let seed=2166136261;for(const c of seedKey)seed=Math.imul(seed^c.charCodeAt(0),16777619);const next=()=>{seed^=seed<<13;seed^=seed>>>17;seed^=seed<<5;return (seed>>>0)/4294967296;};
 const size=Number(eventId[0]),faces=['U','R','F','D','L','B'],suffix=['',"'",'2'];const scrambles=Array.from({length:5},()=>{let previous=-1;return Array.from({length:size===2?11:size===3?25:40+size*10},()=>{let f;do{f=Math.floor(next()*6);}while(f===previous);previous=f;return faces[f]+(size>3&&next()<0.4?'w':'')+suffix[Math.floor(next()*3)];}).join(' ');});
 const createdAt=Date.parse(`${date}T00:00:00Z`);return {version:1,id,kind:'daily',eventId,scrambles:eventId==='222'?scrambles.map(normalize222Scramble):scrambles,createdAt,expiresAt:createdAt+86400000,generator:eventId==='222'?'seeded-legal-moves-v2':'seeded-legal-moves-v1'};
}
export async function createDefinition(kind:Kind,eventId:EventId,ghost?:Ghost,targetMs?:number){
 if(kind==='daily'){const d=dailyDefinition(eventId);await validateScrambles(d);return d;}
 if(kind==='time-call'&&!isChallengeTarget(targetMs))throw Error('Choose a target from 0.10 to 3600 seconds.');
 const d:Definition={version:1,id:crypto.randomUUID(),kind,eventId,createdAt:Date.now(),generator:'cubing-event-generator',scrambles:ghost?[ghost.scramble]:await Promise.all(Array.from({length:challengeAttemptCount(kind)},()=>generatePracticeScramble(eventId))),...(ghost?{ghost}:{}),...(kind==='time-call'?{targetMs}:{})};await validateScrambles(d);return d;
}
