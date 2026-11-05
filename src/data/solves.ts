export type Solve = {
  id: string;
  duration: number;
  scramble: string;
  completedAt: number;
};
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
    Number.isFinite(s.completedAt)
  );
}
export interface SolveRepository {
  list(): Promise<Solve[]>;
  put(solve: Solve): Promise<void>;
  remove(id: string): Promise<void>;
  clear(): Promise<void>;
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
      return rows.filter(isSolve).sort((a, b) => b.completedAt - a.completedAt);
    },
    async put(solve) {
      if (!isSolve(solve)) throw new Error("Invalid solve");
      await run("readwrite", (store) => store.put(solve));
    },
    async remove(id) {
      await run("readwrite", (store) => store.delete(id));
    },
    async clear() {
      await run("readwrite", (store) => store.clear());
    },
  };
}
export const solveRepository = createSolveRepository();
