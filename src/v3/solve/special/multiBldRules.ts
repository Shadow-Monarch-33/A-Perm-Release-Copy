/** WCA H1a/H1b/H1d, 9f2 and 9f12c. Pure rules; no timer, DOM or storage. */
export function multiBldLimitMs(attempted: number): number {
  if (!Number.isSafeInteger(attempted) || attempted < 2) throw new RangeError('Attempt at least two cubes.');
  return Math.min(attempted, 6) * 600_000;
}

export function scoreMultiBld(attempted: number, solved: number, elapsedMs: number, plusTwos = 0, disqualified = false) {
  const limit = multiBldLimitMs(attempted);
  if (!Number.isSafeInteger(solved) || solved < 0 || solved > attempted) throw new RangeError('Check the solved count.');
  if (!Number.isFinite(elapsedMs) || elapsedMs < 0) throw new RangeError('Invalid elapsed time.');
  if (!Number.isSafeInteger(plusTwos) || plusTwos < 0 || !Number.isSafeInteger(limit + plusTwos * 2000)) {
    throw new RangeError('Invalid penalty count.');
  }
  const missed = attempted - solved;
  const points = solved - missed;
  const outcome: 'ok' | 'dnf' = (disqualified || solved < 2 || points < 0) ? 'dnf' : 'ok';
  const penaltyMs = plusTwos * 2000;
  const durationMs = Math.floor(Math.min(limit, elapsedMs) / 1000) * 1000 + penaltyMs;
  const reason = outcome === 'ok' ? undefined : disqualified ? 'Attempt marked DNF' : solved < 2 ? 'Fewer than two cubes solved' : 'More missed than solved';
  return { solved, attempted, missed, points, outcome, durationMs, penaltyMs, reason };
}

type Ranked = Pick<ReturnType<typeof scoreMultiBld>, 'outcome' | 'points' | 'durationMs' | 'missed'>;
/** Array.sort order, best first; all DNF results are equal. */
export function compareMultiBld(a: Ranked, b: Ranked): number {
  if (a.outcome !== b.outcome) return a.outcome === 'ok' ? -1 : 1;
  return a.outcome === 'dnf' ? 0 : b.points - a.points || a.durationMs - b.durationMs || a.missed - b.missed;
}

/** Blindfold scrambles include random orientation; never substitute generic 333. */
export async function nextMultiBldScramble(previous: readonly string[], draw: () => Promise<string>) {
  const seen = new Set(previous);
  for (let tries = 0; tries < 8; tries++) {
    const candidate = (await draw()).trim().replace(/\s+/g, ' ');
    if (candidate && !seen.has(candidate)) return candidate;
  }
  throw new Error('Could not generate a new scramble.');
}

export function multiBldClock(ms: number): string {
  const seconds = Math.floor(Math.max(0, ms) / 1000);
  return Math.floor(seconds / 60) + ':' + String(seconds % 60).padStart(2, '0');
}
