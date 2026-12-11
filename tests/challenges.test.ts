import {it,expect,vi} from 'vitest';
import 'fake-indexeddb/auto';
import { PUZZLES } from '../src/core/events';
import {confirm,stop,reserve,fresh,recover,resultTime,score,compare,ghostFromSolve,personalBest,eligible,isGhost,isEntry,isDefinition,validateScrambles,type Definition,type Ghost} from '../src/challenges/engine';
import {createDefinition,dailyDefinition} from '../src/challenges/generation';
import {shareLink,parseShare,exportEntry} from '../src/challenges/sharing';
import {createChallengeRepository,journal} from '../src/challenges/repository';
const d:Definition={version:1,id:'test',kind:'ao5',eventId:'333',scrambles:Array(5).fill("R U R' U'"),createdAt:0,generator:'fixture'};
const result=(duration:number,manualPenalty:'none'|'+2'|'dnf'='none')=>({duration,manualPenalty,inspectionPenalty:'none' as const});
it('scores modes with trimmed Ao5, independent +2 penalties, DNFs and exact differences',()=>{const rows=[10,20,30,40,50].map(n=>result(n*1000));expect(score('sprint',rows)).toBe(10000);expect(score('ao5',rows)).toBe(30000);rows[0]=result(10000,'dnf');expect(score('ao5',rows)).toBe(40000);rows[1]=result(20000,'dnf');expect(score('ao5',rows)).toBe('DNF');expect(resultTime({...result(1000,'+2'),inspectionPenalty:'+2'})).toBe(5000);expect(compare(17850,18420)).toBe('Win by 0.57s');expect(compare('DNF','DNF')).toBe('Both DNF');expect(compare(0,'DNF')).toContain('Win');expect(compare(10,10)).toBe('Tie');expect(compare(1000.1,1000.2)).toBe('Win by <0.01s');});
it('prevents duplicate reservations/submissions, skips and free refresh retries',()=>{let e=fresh(d,'Guest');e=reserve(e,1);expect(()=>reserve(e,2)).toThrow();e=recover(e);e=confirm(e,0,'none',3);expect(resultTime(e.attempts[0].result!)).toBeNull();expect(()=>confirm(e,0,'none')).toThrow();for(let i=1;i<5;i++){e=reserve(e,4);e=stop(e,i,result(2000),5);expect(()=>stop(e,i,result(1))).toThrow();e=confirm(e,i,'none',6);}expect(e.completedAt).toBe(6);expect(isEntry(e)).toBe(true);expect(()=>reserve(e)).toThrow();});
it('chooses a real eligible PB, preserves the exact scramble and validates shared penalties',async()=>{const a={id:'a',duration:1000,completedAt:1,scramble:'R U',manualPenalty:'+2' as const};const b={...a,id:'b',duration:2000,manualPenalty:'none' as const};expect(personalBest([a,b,{...b,id:'bad',scramble:'   '}],'333')?.id).toBe('b');expect(eligible(a,'333','default-333')).toBe(true);expect(eligible(a,'333','other')).toBe(false);const g=ghostFromSolve(a,'Éva');expect(g.scramble).toBe(a.scramble);expect(g.effective).toBe(3000);expect(isGhost({...g,effective:1})).toBe(false);const link=shareLink({version:1,type:'ghost',ghost:g},'https://example.com/');expect(await parseShare(link)).toEqual({version:1,type:'ghost',ghost:g});await expect(parseShare('{"version":99}')).rejects.toThrow();await expect(parseShare('x'.repeat(50001))).rejects.toThrow();});
it('generates deterministic UTC daily definitions for all six supported cube events',async()=>{for(const event of ['222','333','444','555','666','777'] as const){const a=dailyDefinition(event,'2026-11-16');expect(dailyDefinition(event,'2026-11-16')).toEqual(a);expect(dailyDefinition(event,'2026-11-17').scrambles).not.toEqual(a.scrambles);await validateScrambles(a);expect(()=>reserve(fresh(a,'Guest'),a.expiresAt)).toThrow();}const tampered={...dailyDefinition('333','2026-11-16'),scrambles:d.scrambles};await expect(parseShare(JSON.stringify({version:1,type:'challenge',definition:tampered}))).rejects.toThrow();});
it('recovers persisted stopped results and refuses stale writes across repository clients',async()=>{const map=new Map<string,string>();vi.stubGlobal('localStorage',{getItem:(k:string)=>map.get(k)??null,setItem:(k:string,v:string)=>map.set(k,v)});const name=crypto.randomUUID(),repo=createChallengeRepository(name);let e=await repo.save(fresh(d,'Player A'));e=await repo.save(reserve(e));const stopped=stop(e,0,result(1234));journal(stopped);const restored=(await createChallengeRepository(name).list())[0];expect(restored.attempts[0].result?.duration).toBe(1234);await expect(repo.save(stopped)).rejects.toThrow();const shared=await parseShare(shareLink(exportEntry({...restored}), 'https://example.com/'));expect(shared.type).toBe('challenge');vi.unstubAllGlobals();});

it('builds valid Ghost Race definitions for all 16 events (incl. multiline Megaminx) preserving exact event, scramble, and target time',async()=>{const minxSample="R++ D++ R-- D-- R++ D++ R-- D-- R++ D++ U\nR-- D++ R++ D-- R-- D++ R++ D-- R-- D++ U'";const sampleByEvent:Record<string,string>={minx:minxSample,clock:"UR2+ DR1- DL4+ UL0+ U1+ R2- D3+ L4- ALL2+ y2 U1+ R2+ D1- L3+ ALL1-",sq1:"(1, 0) / (3, 0) / (-1, -1) / (-2, 1) / (-3, 0)"};for(const puzzle of PUZZLES){const scramble=sampleByEvent[puzzle.id]??"R U R' U'";const ghost:Ghost={version:1,eventId:puzzle.id,scramble,duration:4200,manualPenalty:'none',inspectionPenalty:'none',effective:4200,nickname:`Ace-${puzzle.id}`};const def=await createDefinition('ghost',puzzle.id,ghost);expect(def.eventId).toBe(puzzle.id);expect(def.scrambles).toEqual([scramble]);expect(def.ghost?.effective).toBe(4200);}});

it('scores Negative Split only when all three effective times strictly descend',()=>{
 const descending=[result(20000),result(18000),result(16000)];
 expect(score('negative-split',descending)).toBe(54000);
 expect(score('negative-split',descending.slice(0,2))).toBeNull();
 expect(score('negative-split',[descending[0],result(18000,'+2'),descending[2]])).toBe('DNF');
 expect(score('negative-split',[descending[0],descending[1],result(16000,'dnf')])).toBe('DNF');
 expect(score('negative-split',[descending[2],descending[1],descending[0]])).toBe('DNF');
});

it('Call Your Time scores average absolute error and shares its fixed target',async()=>{
 const tries=[result(17000),result(19000),result(20000,'+2')];
 expect(score('time-call',tries,20000)).toBe(2000);
 expect(score('time-call',tries.slice(0,1),20000)).toBeNull();
 expect(score('time-call',[tries[0],tries[1],result(20000,'dnf')],20000)).toBe('DNF');
 const call:Definition={...d,kind:'time-call',targetMs:20000,scrambles:d.scrambles.slice(0,3)};
 expect(isDefinition(call)).toBe(true);
 expect(isDefinition({...call,targetMs:0})).toBe(false);
 expect(isDefinition({...call,targetMs:undefined})).toBe(false);
 expect(isDefinition({...call,kind:'negative-split'})).toBe(false);
 expect(isDefinition({...d,kind:'negative-split'})).toBe(false);
 const portable=exportEntry(fresh(call,'Guest'));
 expect(await parseShare(shareLink(portable,'https://example.com/'))).toEqual(portable);
 const split=await createDefinition('negative-split','333');
 expect(isDefinition(split)).toBe(true);
 expect(split.scrambles).toHaveLength(3);
});
