import { INDEXEDDB_VERSION, type WorkspaceData } from "../types";
import { previewImport } from "./validate";

export const DATABASE_NAME = "optko";
export const STORE_NAME = "workspace";
export const RECORD_KEY = "state";

export class UnreadableWorkspaceError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "UnreadableWorkspaceError";
  }
}

export interface WorkspaceStore {
  load(): Promise<WorkspaceData | null>;
  save(data: WorkspaceData): Promise<void>;
}

export function createMemoryStore(initial: WorkspaceData | null = null): WorkspaceStore {
  let current = initial;
  return {
    async load() {
      return current;
    },
    async save(data) {
      current = data;
    },
  };
}

export function createIndexedDbStore(): WorkspaceStore {
  let opening: Promise<IDBDatabase> | null = null;

  function open(): Promise<IDBDatabase> {
    if (typeof indexedDB === "undefined") {
      return Promise.reject(new Error("This browser does not provide local storage."));
    }
    if (!opening) {
      opening = new Promise((resolve, reject) => {
        const request = indexedDB.open(DATABASE_NAME, INDEXEDDB_VERSION);
        request.onupgradeneeded = () => {
          const db = request.result;
          if (!db.objectStoreNames.contains(STORE_NAME)) db.createObjectStore(STORE_NAME);
        };
        request.onsuccess = () => resolve(request.result);
        request.onerror = () => reject(request.error ?? new Error("Could not open local storage."));
      });
      opening.catch(() => {
        opening = null;
      });
    }
    return opening;
  }

  return {
    async load() {
      const db = await open();
      const raw = await getRecord(db);
      if (raw === undefined) return null;
      const preview = previewImport(raw);
      if (!preview.ok) {
        throw new UnreadableWorkspaceError(preview.errors[0] ?? "Saved data could not be read.");
      }
      return preview.data;
    },
    async save(data) {
      const db = await open();
      await putRecord(db, data);
    },
  };
}

function getRecord(db: IDBDatabase): Promise<unknown> {
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE_NAME, "readonly");
    const request = tx.objectStore(STORE_NAME).get(RECORD_KEY);
    request.onsuccess = () => resolve(request.result as unknown);
    request.onerror = () => reject(request.error ?? new Error("Could not read local storage."));
    tx.onabort = () => reject(tx.error ?? new Error("Read was aborted."));
  });
}

function putRecord(db: IDBDatabase, data: WorkspaceData): Promise<void> {
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE_NAME, "readwrite");
    tx.objectStore(STORE_NAME).put(data, RECORD_KEY);
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error ?? new Error("Could not save."));
    tx.onabort = () => reject(tx.error ?? new Error("Save was aborted."));
  });
}
