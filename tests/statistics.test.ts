import {expect,it} from 'vitest';
import {average,statistics,formatStatistic} from '../src/core/statistics';
import type {Solve} from '../src/data/solves';
const rows=(times:number[]):Solve[]=>times.map((duration,i)=>({id:String(i),duration,scramble:'R',completedAt:100-i}));
it('uses full history for PB, exact trimmed windows and insufficient data',()=>{
 expect(statistics([])).toEqual({pb:null,ao5:null,ao12:null});expect(formatStatistic(null)).toBe('—');
 expect(average(rows([10000,20000,30000,40000]),5)).toBe(null);
 expect(average(rows([10000,20000,30000,40000,50000]),5)).toBe(30000);
 expect(average(rows(Array.from({length:12},(_,i)=>(i+1)*1000)),12)).toBe(6500);
 const history=rows([...Array(25).fill(20000),1000]);expect(statistics(history).pb).toBe(1000);expect(statistics(history).ao12).toBe(20000);
});
it('one DNF trims out; two DNFs survive, effective penalties are independent',()=>{
 const s=rows([10000,20000,30000,40000,50000]);s[4].manualPenalty='dnf';expect(average(s,5)).toBe(30000);s[3].inspectionPenalty='dnf';expect(average(s,5)).toBe('DNF');
 const p=rows([10000,10000,10000,10000,10000]);p[2].inspectionPenalty='+2';p[2].manualPenalty='+2';expect(average(p,5)).toBe(10000);p[1].manualPenalty='+2';expect(average(p,5)).toBe(32000/3);expect(p[2].duration).toBe(10000);
 const twelve=rows(Array(12).fill(15000));twelve[0].manualPenalty='dnf';expect(average(twelve,12)).toBe(15000);twelve[1].manualPenalty='dnf';expect(average(twelve,12)).toBe('DNF');
});
it('preserves fractional precision, minute display, changes and deletion',()=>{
 const s=rows([60000.9,60001.1,60002.9,60003.1,60004.9]);expect(average(s,5)).toBeCloseTo(60002.3666667);expect(formatStatistic(average(s,5))).toBe('1:00.00');
 expect(average(s.slice(1),5)).toBe(null);expect(statistics(rows([1000,2000])).pb).toBe(1000);
 const invalid=rows([1000]);invalid[0].manualPenalty='dnf';expect(statistics(invalid).pb).toBe(null);
});
