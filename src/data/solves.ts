import { isPenalty, type Penalty } from "../core/penalties";
import { isEventId, type EventId } from "../core/events";

export type Solve = {
  id: string;
  duration: number;
  scramble: string;
  completedAt: number;
  resultVersion?: 2;
  inspectionPenalty?: Penalty;
  manualPenalty?: Penalty;
  inspectionDuration?: number;
  eventId?: EventId;
  sessionId?: string;
};

export function defaultSessionId(eventId: EventId = "333"): string {
  return `default-${eventId}`;
}

export function isSolve(value: unknown): value is Solve {
  if (!value || typeof value !== "object") return false;
  const s = value as Solve;
  return (
    typeof s.id === "string" &&
    typeof s.duration === "number" &&
    Number.isFinite(s.duration) &&
    s.duration >= 0 &&
    typeof s.scramble === "string" &&
    s.scramble.length > 0 &&
    typeof s.completedAt === "number" &&
    Number.isFinite(s.completedAt) &&
    Number.isFinite(new Date(s.completedAt).getTime()) &&
    (s.resultVersion === undefined || s.resultVersion === 2) &&
    (s.inspectionPenalty === undefined || isPenalty(s.inspectionPenalty)) &&
    (s.manualPenalty === undefined || isPenalty(s.manualPenalty)) &&
    (s.inspectionDuration === undefined ||
      (Number.isFinite(s.inspectionDuration) && s.inspectionDuration >= 0)) &&
    (s.eventId === undefined || isEventId(s.eventId)) &&
    (s.sessionId === undefined || (typeof s.sessionId === "string" && s.sessionId.length > 0))
  );
}

export function normalizeSolve(solve: Solve): Solve {
  const eventId = solve.eventId ?? "333";
  return {
    ...solve,
    resultVersion: 2,
    inspectionPenalty: solve.inspectionPenalty ?? "none",
    manualPenalty: solve.manualPenalty ?? "none",
    eventId,
    sessionId: solve.sessionId ?? defaultSessionId(eventId),
  };
}

export interface SolveRepository {
  list(): Promise<Solve[]>;
  put(solve: Solve): Promise<void>;
  putMany(solves: readonly Solve[]): Promise<void>;
  setManualPenalty(id: string, penalty: Penalty): Promise<Solve>;
  remove(id: string): Promise<void>;
  clear(eventId?: EventId, sessionId?: string): Promise<void>;
}

export function createSolveRepository(name = "cubelab"): SolveRepository {
  let database: Promise<IDBDatabase> | undefined;
  function open() {
    return (database ??= new Promise<IDBDatabase>((resolve, reject) => {
      const request = indexedDB.open(name, 1);
      request.onupgradeneeded = () =>
        request.result.createObjectStore("solves", { keyPath: "id" });
      request.onsuccess = () => {
        request.result.onversionchange = () => {
          request.result.close();
          database = undefined;
        };
        resolve(request.result);
      };
      request.onerror = () => {
        database = undefined;
        reject(request.error);
      };
      request.onblocked = () => {
        database = undefined;
        reject(new Error("Storage blocked"));
      };
    }));
  }
  async function run<T>(
    mode: IDBTransactionMode,
    operation: (store: IDBObjectStore) => IDBRequest<T>,
  ): Promise<T> {
    const db = await open();
    return new Promise((resolve, reject) => {
      const transaction = db.transaction("solves", mode);
      const request = operation(transaction.objectStore("solves"));
      transaction.oncomplete = () => resolve(request.result);
      transaction.onabort = () =>
        reject(transaction.error ?? new Error("Storage transaction aborted"));
      transaction.onerror = () => reject(transaction.error);
    });
  }
  return {
    async list() {
      const rows: unknown[] = await run("readonly", (store) => store.getAll());
      return rows
        .filter(isSolve)
        .map(normalizeSolve)
        .sort((a, b) => b.completedAt - a.completedAt);
    },
    async put(solve) {
      if (!isSolve(solve)) throw new Error("Invalid solve");
      await run("readwrite", (store) => store.put(normalizeSolve(solve)));
    },
    async putMany(solves) {
      if (!solves.length) return;
      const normalized = solves.map((solve) => {
        if (!isSolve(solve)) throw new Error("Invalid solve");
        return normalizeSolve(solve);
      });
      const db = await open();
      return new Promise<void>((resolve, reject) => {
        const tx = db.transaction("solves", "readwrite");
        const store = tx.objectStore("solves");
        try {
          for (const solve of normalized) {
            store.put(solve);
          }
        } catch (err) {
          tx.abort();
          reject(err);
          return;
        }
        tx.oncomplete = () => resolve();
        tx.onabort = () =>
          reject(tx.error ?? new Error("Storage transaction aborted"));
        tx.onerror = () => reject(tx.error ?? new Error("Failed to write solves"));
      });
    },
    async setManualPenalty(id, penalty) {
      if (!isPenalty(penalty)) throw new Error("Invalid penalty");
      const db = await open();
      return new Promise<Solve>((resolve, reject) => {
        const tx = db.transaction("solves", "readwrite");
        const store = tx.objectStore("solves");
        const request = store.get(id);
        let updated: Solve;
        request.onsuccess = () => {
          if (!isSolve(request.result)) {
            tx.abort();
            return;
          }
          updated = {
            ...normalizeSolve(request.result),
            manualPenalty: penalty,
          };
          store.put(updated);
        };
        tx.oncomplete = () => resolve(updated);
        tx.onabort = () =>
          reject(tx.error ?? new Error("Solve no longer available"));
        tx.onerror = () => reject(tx.error);
      });
    },
    async remove(id) {
      await run("readwrite", (store) => store.delete(id));
    },
    async clear(eventId?: EventId, sessionId?: string) {
      if (!eventId && !sessionId) {
        await run("readwrite", (store) => store.clear());
        return;
      }
      const db = await open();
      return new Promise<void>((resolve, reject) => {
        const tx = db.transaction("solves", "readwrite");
        const store = tx.objectStore("solves");
        const req = store.openCursor();
        req.onsuccess = () => {
          const cursor = req.result;
          if (cursor) {
            const row = cursor.value as Solve;
            const rowEvent = row.eventId ?? "333";
            const rowSession = row.sessionId ?? defaultSessionId(rowEvent);
            const matchesEvent = !eventId || rowEvent === eventId;
            const matchesSession = !sessionId || rowSession === sessionId;
            if (matchesEvent && matchesSession) {
              cursor.delete();
            }
            cursor.continue();
          }
        };
        tx.oncomplete = () => resolve();
        tx.onerror = () => reject(tx.error);
        tx.onabort = () => reject(tx.error ?? new Error("Clear aborted"));
      });
    },
  };
}
export const solveRepository = createSolveRepository();
