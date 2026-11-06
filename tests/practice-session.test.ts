import {expect,it} from 'vitest';
import {newSession,nextQuestion,answer,summary,isSession} from '../src/practice/session';
it('keeps objective recognition and self-reported recall separate and rejects duplicates',()=>{
 let s=newSession({mode:'recognition',collectionId:'cp',eligibleIds:['pll-t','pll-y'],length:10});
 expect(isSession(s)).toBe(true);const q=s.question!;
 s=answer(s,q.caseId,1234,false);expect(summary(s)).toMatchObject({correct:1,meanResponseMs:1234});expect(isSession(s)).toBe(true);expect(()=>answer(s,q.caseId,1,false)).toThrow();
 s=nextQuestion(s);s=answer(s,s.question!.choices.find(id=>id!==s.question!.caseId)!,null,true);expect(summary(s)).toMatchObject({correct:1,missed:1,timed:1});
 let r=newSession({mode:'recall',collectionId:'ep',eligibleIds:['pll-h'],length:null});expect(()=>answer(r,'got',null,false)).toThrow();r={...r,question:{...r.question!,revealed:true}};r=answer(r,'missed',null,false);expect(summary(r)).toMatchObject({correct:0,missedIds:['pll-h'],timed:0});expect(isSession(r)).toBe(true);
});
it('completes 10/20 sessions and supports endless repeated single-case cycles',()=>{
 for(const length of [10,20,null] as const){let s=newSession({mode:'recognition',collectionId:'full-pll',eligibleIds:['pll-t'],length});const count=length??25;for(let i=0;i<count;i++){s=answer(s,s.question!.caseId,10,false);s=nextQuestion(s);}expect(s.status).toBe(length?'completed':'active');expect(summary(s).answered).toBe(count);expect(isSession(s)).toBe(true);}
});
it('rejects corrupt persisted cases, scores, choices, timings, prerequisites and versions',()=>{
 const s=newSession({mode:'recognition',collectionId:'eo',eligibleIds:['oll-2'],length:10});
 for(const patch of [{version:9},{config:{...s.config,eligibleIds:['pll-t']}},{bag:['pll-y']},{question:{...s.question,auf:4}},{question:{...s.question,choices:['oll-2','oll-2']}},{question:{...s.question,caseId:'oll-27'}}])expect(isSession({...s,...patch})).toBe(false);
 const saved=answer(s,'oll-2',1,false);expect(isSession({...saved,attempts:[{...saved.attempts[0],correct:false}]})).toBe(false);
 expect(()=>answer(s,'oll-2',1,true)).toThrow();expect(()=>newSession({...s.config,eligibleIds:[]})).toThrow();
});
