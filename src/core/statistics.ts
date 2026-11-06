import type { Solve } from '../data/solves';
import { effectiveResult } from './penalties';
import { formatTime } from './timer';
export type Statistic = number | 'DNF' | null;
// Input is chronological newest first. Average unrounded raw effective milliseconds;
// truncate only at display, consistently with the timer's centiseconds.
export function average(solves: readonly Solve[], count: 5 | 12): Statistic {
  if (solves.length < count) return null;
  const values = solves.slice(0,count).map(s=>effectiveResult(s).duration ?? Infinity).sort((a,b)=>a-b);
  const middle=values.slice(1,-1);
  return middle.some(v=>!Number.isFinite(v)) ? 'DNF' : middle.reduce((a,b)=>a+b,0)/middle.length;
}
export function statistics(solves: readonly Solve[]) {
  const valid=solves.map(s=>effectiveResult(s).duration).filter((n):n is number=>n!==null);
  return {pb:valid.length?valid.reduce((best,time)=>Math.min(best,time),Infinity):null,ao5:average(solves,5),ao12:average(solves,12)};
}
export function formatStatistic(value:Statistic) {return value===null?'—':value==='DNF'?'DNF':formatTime(value);}
