import { isEntry, recover, type Entry } from "./engine";

const journalKey = "aperm-challenge-stop-v1";

export function journal(e: Entry) {
  localStorage.setItem(journalKey, JSON.stringify(e));
}

export function createChallengeRepository(name = "aperm-challenges") {
  let database: Promise<IDBDatabase> | undefined;

  function open() {
    return (database ??= new Promise<IDBDatabase>((resolve, reject) => {
      const r = indexedDB.open(name, 1);
      r.onupgradeneeded = () => {
        if (!r.result.objectStoreNames.contains("entries")) {
          r.result.createObjectStore("entries", { keyPath: "definition.id" });
        }
      };
      r.onsuccess = () => {
        r.result.onversionchange = () => {
          r.result.close();
          database = undefined;
        };
        resolve(r.result);
      };
      r.onerror = () => {
        database = undefined;
        reject(r.error);
      };
      r.onblocked = () => reject(Error("Challenge storage blocked"));
    }));
  }

  async function save(e: Entry) {
    if (!isEntry(e)) throw Error("Invalid challenge record");
    const db = await open();
    return new Promise<Entry>((resolve, reject) => {
      const tx = db.transaction("entries", "readwrite");
      const s = tx.objectStore("entries");
      const r = s.get(e.definition.id);
      const next = { ...e, revision: e.revision + 1 };
      r.onsuccess = () => {
        if (
          r.result
            ? !isEntry(r.result) || r.result.revision !== e.revision
            : e.revision !== 0
        ) {
          tx.abort();
          return;
        }
        try {
          s.put(next);
        } catch {
          tx.abort();
        }
      };
      tx.oncomplete = () => resolve(next);
      tx.onabort = () =>
        reject(
          Error(
            "Challenge changed in another tab or could not save. Reload to recover.",
          ),
        );
      tx.onerror = () => reject(tx.error);
    });
  }

  return {
    save,
    async listRaw(): Promise<Entry[]> {
      const db = await open();
      const rawEntries = await new Promise<unknown[]>((resolve, reject) => {
        const tx = db.transaction("entries");
        const r = tx.objectStore("entries").getAll();
        tx.oncomplete = () => resolve(Array.isArray(r.result) ? r.result : []);
        tx.onabort = () => reject(tx.error ?? Error("Challenge read aborted"));
        tx.onerror = () => reject(tx.error ?? Error("Challenge read failed"));
      });
      return rawEntries
        .filter(isEntry)
        .sort((a, b) => b.definition.createdAt - a.definition.createdAt);
    },
    async importEntries(entries: readonly Entry[]): Promise<void> {
      if (!entries.length) return;
      for (const e of entries) {
        if (!isEntry(e)) throw Error("Invalid challenge record");
      }
      const db = await open();
      return new Promise<void>((resolve, reject) => {
        const tx = db.transaction("entries", "readwrite");
        const s = tx.objectStore("entries");
        try {
          for (const e of entries) {
            s.put(e);
          }
        } catch (err) {
          tx.abort();
          reject(err);
          return;
        }
        tx.oncomplete = () => resolve();
        tx.onabort = () =>
          reject(tx.error ?? Error("Challenge import transaction aborted"));
        tx.onerror = () => reject(tx.error ?? Error("Challenge import failed"));
      });
    },
    async list(): Promise<Entry[]> {
      const db = await open();
      const rawEntries = await new Promise<unknown[]>((resolve, reject) => {
        const tx = db.transaction("entries");
        const r = tx.objectStore("entries").getAll();
        tx.oncomplete = () => resolve(Array.isArray(r.result) ? r.result : []);
        tx.onabort = () => reject(tx.error);
        tx.onerror = () => reject(tx.error);
      });

      const entries = rawEntries.filter(isEntry);

      let rawJournal: unknown = null;
      try {
        rawJournal = JSON.parse(localStorage.getItem(journalKey) ?? "null");
      } catch {
        // No usable journal; committed reservations still recover as DNF.
      }

      for (let i = 0; i < entries.length; i++) {
        const e = entries[i];
        let next = e;
        if (
          isEntry(rawJournal) &&
          rawJournal.definition.id === e.definition.id &&
          rawJournal.revision === e.revision &&
          JSON.stringify(rawJournal.definition) === JSON.stringify(e.definition) &&
          JSON.stringify(rawJournal.attempts.slice(0, -1)) ===
            JSON.stringify(e.attempts.slice(0, -1)) &&
          rawJournal.attempts.at(-1)?.startedAt ===
            e.attempts.at(-1)?.startedAt &&
          rawJournal.attempts.length === e.attempts.length &&
          e.attempts.at(-1)?.status === "reserved" &&
          rawJournal.attempts.at(-1)?.status === "pending"
        ) {
          next = rawJournal;
        } else {
          next = recover(e);
        }
        if (next !== e) {
          entries[i] = await save(next);
        }
      }

      return entries.sort(
        (a, b) => b.definition.createdAt - a.definition.createdAt,
      );
    },
    async clear(): Promise<void> {
      try {
        localStorage.removeItem(journalKey);
      } catch {
        // ignore storage errors
      }
      const db = await open();
      return new Promise<void>((resolve, reject) => {
        const tx = db.transaction("entries", "readwrite");
        try {
          tx.objectStore("entries").clear();
        } catch (err) {
          tx.abort();
          reject(err);
          return;
        }
        tx.oncomplete = () => resolve();
        tx.onabort = () =>
          reject(tx.error ?? Error("Challenge clear transaction aborted"));
        tx.onerror = () => reject(tx.error ?? Error("Challenge clear failed"));
      });
    },
  };
}

export const challengeRepository = createChallengeRepository();
