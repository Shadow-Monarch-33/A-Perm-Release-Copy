// FMC and Multi-BLD results cannot be ranked as ordinary timed solves.
export type SpecialEventId = "333fm" | "333mbf";
export type SpecialAttemptInput = {
  eventId: SpecialEventId;
  outcome: "ok" | "dnf";
  durationMs: number;
  scrambles: string[];
  moves?: number;
  solution?: string;
  attempted?: number;
  solved?: number;
  points?: number;
  penaltyMs?: number;
  reason?: string;
};
export type SpecialAttempt = SpecialAttemptInput & { id: string; recordedAt: number };
export const SPECIAL_PRACTICE_STORAGE_KEY = "aperm-special-practice-v1";
export const SPECIAL_PRACTICE_CHANGED = "aperm-special-practice-changed";
export const specialEventNames: Record<SpecialEventId, string> = {
  "333fm": "3×3 FMC",
  "333mbf": "3×3 Multi-BLD",
};
export function isSpecialEventId(value: unknown): value is SpecialEventId {
  return value === "333fm" || value === "333mbf";
}
function isAttempt(row: unknown): row is SpecialAttempt {
  if (!row || typeof row !== "object") return false;
  const r = row as Partial<SpecialAttempt>;
  return typeof r.id === "string" && Number.isFinite(r.recordedAt) &&
    isSpecialEventId(r.eventId) && (r.outcome === "ok" || r.outcome === "dnf") &&
    typeof r.durationMs === "number" && Number.isFinite(r.durationMs) && r.durationMs >= 0 &&
    Array.isArray(r.scrambles) && r.scrambles.every((s: unknown) => typeof s === "string");
}
export function readSpecialHistory(storage: Pick<Storage, "getItem">): SpecialAttempt[] {
  const saved = storage.getItem(SPECIAL_PRACTICE_STORAGE_KEY);
  if (saved === null) return [];
  const rows: unknown = JSON.parse(saved);
  if (!Array.isArray(rows) || !rows.every(isAttempt)) {
    throw new Error("Practice history could not be read. It was left unchanged.");
  }
  return rows;
}
export function saveSpecialAttempt(
  input: SpecialAttemptInput,
  storage: Pick<Storage, "getItem" | "setItem">,
): SpecialAttempt[] {
  const attempt: SpecialAttempt = { ...input, id: crypto.randomUUID(), recordedAt: Date.now() };
  if (!isAttempt(attempt)) throw new Error("This practice result could not be saved.");
  const rows = [attempt, ...readSpecialHistory(storage)];
  storage.setItem(SPECIAL_PRACTICE_STORAGE_KEY, JSON.stringify(rows));
  if (typeof window !== "undefined" && storage === window.localStorage) {
    window.dispatchEvent(new Event(SPECIAL_PRACTICE_CHANGED));
  }
  return rows;
}
export function specialDuration(ms: number): string {
  const total = Math.max(0, Math.floor(ms / 1000));
  return `${Math.floor(total / 60)}:${String(total % 60).padStart(2, "0")}`;
}
export function specialResult(row: SpecialAttempt): string {
  if (row.outcome === "dnf") return "DNF";
  if (row.eventId === "333fm") return typeof row.moves === "number" ? `${row.moves} moves` : "Solved";
  return `${row.solved ?? 0}/${row.attempted ?? 0} in ${specialDuration(row.durationMs)}`;
}
