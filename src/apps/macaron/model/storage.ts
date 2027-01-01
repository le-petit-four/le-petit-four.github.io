import type { MacaronDocument, StoredDocument } from './day';
import { isDocument, readDocument } from './validate';

export { isDocument };

const DATABASE = 'petit-four';
const STORE = 'documents';
const KEY = 'macaron';

/** Open while this tab watches the store. Its own messages do not come back to it. */
let channel: BroadcastChannel | null = null;

/** Calls `changed` when another tab has saved, also while this one is in the background. */
export function watchStore(changed: () => void): () => void {
  if (typeof BroadcastChannel === 'undefined') return () => {};
  const opened = new BroadcastChannel(`${DATABASE}/${KEY}`);
  opened.onmessage = () => changed();
  channel = opened;
  return () => {
    opened.close();
    if (channel === opened) channel = null;
  };
}

/** What went wrong with the store. Its wording is in `messages/`. */
export type StorageProblem = 'load' | 'blocked' | 'unreadable' | 'save' | 'conflict';

export class StorageError extends Error {
  readonly problem: StorageProblem;
  constructor(problem: StorageProblem) {
    super(problem);
    this.name = 'StorageError';
    this.problem = problem;
  }
}

function openDatabase(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open(DATABASE, 1);
    request.onupgradeneeded = () => {
      if (!request.result.objectStoreNames.contains(STORE)) request.result.createObjectStore(STORE);
    };
    request.onsuccess = () => {
      const db = request.result;
      db.onversionchange = () => db.close();
      resolve(db);
    };
    request.onerror = () => reject(request.error ?? new StorageError('load'));
    request.onblocked = () => reject(new StorageError('blocked'));
  });
}

export async function loadDocument(): Promise<StoredDocument | null> {
  const db = await openDatabase();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE, 'readonly');
    const request = tx.objectStore(STORE).get(KEY);
    tx.oncomplete = () => {
      db.close();
      const value: unknown = request.result;
      if (value === undefined) resolve(null);
      // The stored value itself: the next save is checked against it.
      else if (isDocument(value) && readDocument(value)) resolve(value);
      else reject(new StorageError('unreadable'));
    };
    tx.onabort = tx.onerror = () => {
      db.close();
      reject(tx.error ?? new StorageError('load'));
    };
  });
}

/** What is stored, unchecked, for an export when it cannot be shown. */
export async function loadRaw(): Promise<unknown> {
  const db = await openDatabase();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE, 'readonly');
    const request = tx.objectStore(STORE).get(KEY);
    tx.oncomplete = () => { db.close(); resolve(request.result); };
    tx.onabort = tx.onerror = () => {
      db.close();
      reject(tx.error ?? new StorageError('load'));
    };
  });
}

/** The stored document is no longer the one this page last loaded or saved. */
export class ConflictError extends StorageError {
  constructor() {
    super('conflict');
    this.name = 'ConflictError';
  }
}

/**
 * Saves over the stored document if it is still `expected`. `overwrite` saves
 * over whatever is stored: a restored backup replaces everything by request.
 */
export async function saveDocument(doc: MacaronDocument, expected: StoredDocument | null, overwrite = false): Promise<void> {
  const db = await openDatabase();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE, 'readwrite');
    const store = tx.objectStore(STORE);
    const request = store.get(KEY);
    let conflict = false;
    request.onsuccess = () => {
      if (!overwrite && JSON.stringify(request.result ?? null) !== JSON.stringify(expected)) {
        conflict = true;
        tx.abort();
      } else store.put(doc, KEY);
    };
    tx.oncomplete = () => { db.close(); channel?.postMessage('saved'); resolve(); };
    tx.onabort = tx.onerror = () => {
      db.close();
      reject(conflict ? new ConflictError() : tx.error ?? new StorageError('save'));
    };
  });
}
