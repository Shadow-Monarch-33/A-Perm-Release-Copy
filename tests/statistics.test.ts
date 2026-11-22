import {expect,it} from 'vitest';
import {
  average,
  buildHistogramBins,
  computeMeanOf3,
  computeRollingSeries,
  computeSessionMetrics,
  computeTimerSidebarStats,
  downsampleSeries,
  filterSolvesByDateRange,
  formatStatistic,
  statistics,
} from '../src/core/statistics';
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

it('computes mean, median, stdDev, DNF rate, and Ao50/Ao100 with 5% trim rules', () => {
  expect(computeSessionMetrics([])).toMatchObject({
    totalCount: 0,
    validCount: 0,
    dnfCount: 0,
    dnfPercentage: 0,
    pb: null,
    mean: null,
    median: null,
    stdDev: null,
    latestAo50: null,
    latestAo100: null,
  });

  const one = rows([12345]);
  expect(computeSessionMetrics(one)).toMatchObject({
    totalCount: 1,
    validCount: 1,
    pb: 12345,
    worst: 12345,
    mean: 12345,
    median: 12345,
    stdDev: null,
  });

  // 50 solves: 1..50 seconds; 3 fastest and 3 slowest trimmed => mean of 4..47s = 25500ms
  const fifty = rows(Array.from({ length: 50 }, (_, i) => (50 - i) * 1000));
  const m50 = computeSessionMetrics(fifty);
  expect(m50.latestAo50).toBe(25500);
  expect(m50.bestAo50).toBe(25500);
  expect(m50.latestAo100).toBeNull();
  expect(m50.median).toBe(25500);
  expect(m50.mean).toBe(25500);

  // 3 DNFs trim out of Ao50; 4 DNFs yield DNF
  fifty[0].manualPenalty = 'dnf';
  fifty[1].manualPenalty = 'dnf';
  fifty[2].manualPenalty = 'dnf';
  expect(typeof computeSessionMetrics(fifty).latestAo50).toBe('number');
  fifty[3].manualPenalty = 'dnf';
  expect(computeSessionMetrics(fifty).latestAo50).toBe('DNF');
  expect(computeSessionMetrics(fifty).dnfCount).toBe(4);
  expect(computeSessionMetrics(fifty).dnfPercentage).toBeCloseTo(8);

  // 100 solves: 1..100 seconds; 5 fastest and 5 slowest trimmed => mean of 6..95s = 50500ms
  const hundred = rows(Array.from({ length: 100 }, (_, i) => (100 - i) * 1000));
  const m100 = computeSessionMetrics(hundred);
  expect(m100.latestAo100).toBe(50500);
  expect(m100.bestAo100).toBe(50500);
});

it('filters local date boundaries, bins histograms excluding DNFs, and preserves PB on downsampling', () => {
  const now = new Date(2026, 10, 14, 15, 30, 0).getTime();
  const today = new Date(2026, 10, 14, 9, 0, 0).getTime();
  const sixDaysAgo = new Date(2026, 10, 8, 0, 5, 0).getTime();
  const tenDaysAgo = new Date(2026, 10, 4, 12, 0, 0).getTime();
  const fortyDaysAgo = new Date(2026, 9, 1, 12, 0, 0).getTime();

  const dated: Solve[] = [
    { id: '1', duration: 10000, scramble: 'R', completedAt: today },
    { id: '2', duration: 12000, scramble: 'U', completedAt: sixDaysAgo },
    { id: '3', duration: 14000, scramble: 'F', completedAt: tenDaysAgo, manualPenalty: '+2' },
    { id: '4', duration: 16000, scramble: 'L', completedAt: fortyDaysAgo, manualPenalty: 'dnf' },
  ];

  expect(filterSolvesByDateRange(dated, '7d', now).map((s) => s.id)).toEqual(['1', '2']);
  expect(filterSolvesByDateRange(dated, '30d', now).map((s) => s.id)).toEqual(['1', '2', '3']);
  expect(filterSolvesByDateRange(dated, 'all', now)).toHaveLength(4);

  const hist = buildHistogramBins(dated, 5);
  expect(hist.dnfCount).toBe(1);
  expect(hist.bins.reduce((sum, b) => sum + b.count, 0)).toBe(3);

  // Downsampling 1,000 points must retain the exact global PB (5000ms)
  const many = Array.from({ length: 1000 }, (_, i) => ({
    id: `m-${i}`,
    value: i === 417 ? 5000 : 12000 + (i % 7) * 500,
  }));
  const sampled = downsampleSeries(many, (p) => p.value, 120);
  expect(sampled.length).toBeLessThanOrEqual(120);
  expect(sampled.some((p) => p.value === 5000)).toBe(true);
});

it('handles synthetic 1,000 and 10,000 solve histories accurately and fast', () => {
  const makeSynthetic = (count: number): Solve[] =>
    Array.from({ length: count }, (_, i) => ({
      id: `syn-${i}`,
      duration: 10000 + ((i * 73) % 4000),
      scramble: 'R U R\'',
      completedAt: 1700000000000 + (count - i) * 10000,
      manualPenalty: i % 50 === 0 ? 'dnf' : i % 20 === 0 ? '+2' : 'none',
    }));

  for (const size of [12, 100, 1000, 10000]) {
    const data = makeSynthetic(size);
    const t0 = performance.now();
    const metrics = computeSessionMetrics(data);
    const series = computeRollingSeries([...data].reverse());
    const elapsed = performance.now() - t0;
    expect(metrics.totalCount).toBe(size);
    expect(series).toHaveLength(size);
    expect(metrics.pb).not.toBeNull();
    expect(elapsed).toBeLessThan(1500);
  }
});

it('computes WCA Mo3 and newest-first Timer V3 sidebar rows with accurate PB/Ao5/Ao12 flags', () => {
  expect(computeMeanOf3([10000, 12000])).toBeNull();
  expect(computeMeanOf3([10000, 12000, 14000])).toBe(12000);
  expect(computeMeanOf3([10000, null, 14000])).toBe('DNF');

  const solves: Solve[] = [
    // Chronological oldest -> newest: 12s, 10s (PB), 11s(+2 -> 13s), DNF, 14s, 11s
    { id: 's1', duration: 12000, scramble: 'R', completedAt: 1000 },
    { id: 's2', duration: 10000, scramble: 'U', completedAt: 2000 },
    { id: 's3', duration: 11000, scramble: 'F', completedAt: 3000, manualPenalty: '+2' },
    { id: 's4', duration: 9000, scramble: 'D', completedAt: 4000, manualPenalty: 'dnf' },
    { id: 's5', duration: 14000, scramble: 'L', completedAt: 5000 },
    { id: 's6', duration: 11000, scramble: 'B', completedAt: 6000 },
  ];

  const { metrics, rows: sidebarRows } = computeTimerSidebarStats(solves);
  expect(metrics.totalCount).toBe(6);
  expect(metrics.validCount).toBe(5);
  expect(metrics.pb).toBe(10000);
  expect(metrics.latestTime).toBe(11000);
  // Latest 3 are s4 (DNF), s5 (14000), s6 (11000) => Mo3 is DNF
  expect(metrics.latestMo3).toBe('DNF');
  // Best Mo3 is s1..s3: (12000 + 10000 + 13000) / 3 = 11666.666...
  expect(metrics.bestMo3).toBeCloseTo(35000 / 3, 5);
  // Newest-first row numbering
  expect(sidebarRows.map((r) => r.index)).toEqual([6, 5, 4, 3, 2, 1]);
  expect(sidebarRows.find((r) => r.solve.id === 's2')?.isBestSingle).toBe(true);
  expect(sidebarRows.find((r) => r.solve.id === 's4')?.isBestSingle).toBe(false);
  // Row 5 (s5) has first Ao5 over [12, 10, 13, DNF, 14] -> trim 10 & DNF -> avg(12, 13, 14) = 13000
  expect(sidebarRows.find((r) => r.solve.id === 's5')?.ao5).toBe(13000);
  // Row 6 (s6) has Ao5 over [10, 13, DNF, 14, 11] -> trim 10 & DNF -> avg(11, 13, 14) = 12666.666...
  expect(sidebarRows.find((r) => r.solve.id === 's6')?.ao5).toBeCloseTo(38000 / 3, 5);
  expect(sidebarRows.find((r) => r.solve.id === 's6')?.isBestAo5).toBe(true);
});
