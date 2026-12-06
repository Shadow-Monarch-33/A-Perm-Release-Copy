import { describe, expect, it, vi } from 'vitest';
import { multiBldLimitMs, scoreMultiBld as score, compareMultiBld as compare, nextMultiBldScramble as next, multiBldClock } from '../src/v3/solve/special/multiBldRules';

describe('Multi-BLD competition rules in local practice', () => {
  it.each([[2, 20], [3, 30], [4, 40], [5, 50], [6, 60], [7, 60], [80, 60]])('sets the %i-cube limit to %i minutes', (n, m) => {
    expect(multiBldLimitMs(n)).toBe(m * 60000);
  });
  it.each([0, 1, 1.5, -1, Infinity, NaN])('rejects attempted count %s', n => expect(() => multiBldLimitMs(n)).toThrow());
  it.each([[2, 0, -2, 'dnf'], [2, 1, 0, 'dnf'], [3, 2, 1, 'ok'], [4, 2, 0, 'ok'], [5, 2, -1, 'dnf'], [20, 20, 20, 'ok']] as const)(
    '%i attempted / %i solved gives %i points, %s', (a, s, p, outcome) => {
      expect(score(a, s, 12345)).toMatchObject({ points: p, outcome, attempted: a, solved: s, durationMs: 12000 });
    });
  it('scores rather than disqualifies at the cutoff even when the UI woke late', () => {
    expect(score(2, 2, 24 * 60000)).toMatchObject({ outcome: 'ok', durationMs: 20 * 60000 });
  });
  it('adds cumulative penalties after truncation and clamping, including beyond 60:00', () => {
    expect(score(10, 9, 3600999, 2)).toMatchObject({ outcome: 'ok', durationMs: 3604000, penaltyMs: 4000 });
    expect(score(10, 9, 3597999, 2).durationMs).toBe(3601000);
  });
  it('supports an overall disqualification without changing self-reported successes', () => {
    expect(score(3, 3, 999, 0, true)).toMatchObject({ outcome: 'dnf', solved: 3 });
  });
  it.each([[2, -1, 0, 0], [2, 1.5, 0, 0], [2, 3, 0, 0], [2, NaN, 0, 0], [2, 2, Infinity, 0], [2, 2, 0, -1], [2, 2, 0, 1.5], [2, 2, 0, Number.MAX_SAFE_INTEGER]])('rejects malformed inputs', (a, s, ms, p) => {
    expect(() => score(a, s, ms, p)).toThrow();
  });
  it('ranks points first, then whole seconds, then fewer misses, DNF last', () => {
    const perfect = score(2, 2, 120999), moreMisses = score(4, 3, 120001);
    expect(compare(perfect, moreMisses)).toBeLessThan(0);
    expect(compare(moreMisses, score(3, 2, 3001))).toBeLessThan(0);
    expect(compare(score(4, 3, 119999), perfect)).toBeLessThan(0);
    expect(compare(score(3, 1, 100), perfect)).toBeGreaterThan(0);
    expect(compare(score(2, 1, 100), score(4, 0, 99000))).toBe(0);
    expect(compare(score(2, 2, 120000), perfect)).toBe(0);
  });
  it('shows human-readable whole-second times', () => {
    expect(multiBldClock(59999)).toBe('0:59');
    expect(multiBldClock(3604000)).toBe('60:04');
  });
  it('retries duplicates and blanks and normalizes whitespace', async () => {
    const draw = vi.fn().mockResolvedValueOnce(' ').mockResolvedValueOnce('  R   F ').mockResolvedValueOnce("B   D'");
    await expect(next(['R F'], draw)).resolves.toBe("B D'");
    expect(draw).toHaveBeenCalledTimes(3);
  });
  it('bounded retries and generator faults never substitute fake scramble moves', async () => {
    const draw = vi.fn().mockResolvedValue('R');
    await expect(next(['R'], draw)).rejects.toThrow();
    expect(draw).toHaveBeenCalledTimes(8);
    await expect(next([], () => Promise.reject(Error('offline')))).rejects.toThrow('offline');
  });
});
