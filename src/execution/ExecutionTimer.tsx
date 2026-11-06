import {useEffect,useRef,useState} from 'react';
import {useTimer} from '../hooks/useTimer';
import {TimerFace} from '../components/TimerFace';
import {effectiveResult} from '../core/penalties';
import type {Preferences} from '../data/preferences';
import type {Exercise,ExecutionAttempt} from './records';
export function ExecutionTimer({exercise,enabled,preferences,onActive,save,last}: {exercise:Exercise;enabled:boolean;preferences:Preferences;onActive:(active:boolean)=>void;save:(a:ExecutionAttempt)=>void;last?:ExecutionAttempt}){
 const scope=useRef<HTMLDivElement>(null),[latest,setLatest]=useState<string|null>(null);
 const timer=useTimer(exercise.setup,enabled,(duration)=>{const a:ExecutionAttempt={...exercise,version:1,id:crypto.randomUUID(),duration,completedAt:Date.now(),manualPenalty:'none'};setLatest(a.id);save(a);},{...preferences,inspectionEnabled:false,warningSound:false},onActive,scope);
 useEffect(()=>{if(!enabled)timer.controls.cancel();},[enabled,timer.controls]);
 useEffect(()=>{scope.current?.querySelector<HTMLElement>('#execution-timer')?.focus({preventScroll:true});return()=>timer.controls.cancel();},[timer.controls]);
 return <div ref={scope} className="execution-timer">
  <TimerFace kind="execution" state={timer.state} enabled={enabled} controls={timer.controls} notice={timer.notice.replace('No solve was saved.','No execution was saved.')} inspectionEnabled={false} hideRunningTime={preferences.hideRunningTime} warnings={false} stoppedResult={last?.id===latest?effectiveResult(last).label:undefined}/>
 </div>;
}
