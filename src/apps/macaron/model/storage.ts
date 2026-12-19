import { FLAVOURS, type MacaronDocument, type StoredDocument, type Task } from './day';

const DATABASE = 'petit-four';
const STORE = 'documents';
const KEY = 'macaron';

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

export function isDocument(value: unknown): value is StoredDocument {
  if (!value || typeof value !== 'object') return false;
  const doc = value as StoredDocument;
  const validTask = (t: Task) => t && typeof t.id === 'string' && typeof t.title === 'string' &&
      typeof t.done === 'boolean' && (t.parentId === undefined || typeof t.parentId === 'string') &&
      (t.flavour === undefined || FLAVOURS.includes(t.flavour)) &&
      (t.notes === undefined || typeof t.notes === 'string') &&
      (t.dueDate === undefined || typeof t.dueDate === 'string') &&
      (t.project === undefined || typeof t.project === 'string') && (t.category === undefined || typeof t.category === 'string') && (t.started === undefined || typeof t.started === 'boolean') &&
      (t.firstStep === undefined || typeof t.firstStep === 'string') &&
      (t.plannedDate === undefined || typeof t.plannedDate === 'string') &&
      (t.difficulty === undefined || ['Light', 'Medium', 'Demanding'].includes(t.difficulty)) &&
      (t.estimateMinutes === undefined || (Number.isFinite(t.estimateMinutes) && t.estimateMinutes > 0));
  const validDay = (day: StoredDocument['day']) =>
    day && typeof day.date === 'string' && typeof day.closed === 'boolean' &&
    (day.snapshot === undefined || Array.isArray(day.snapshot) && day.snapshot.every(validTask)) &&
    Array.isArray(day.slots) && day.slots.every(id => id === null || typeof id === 'string') &&
    (doc.version === 1 || ('other' in day && Array.isArray(day.other) && day.other.every(id => typeof id === 'string'))) &&
    Array.isArray(day.completions) && day.completions.every(c =>
      c && typeof c.id === 'string' && typeof c.taskId === 'string' &&
      typeof c.title === 'string' && typeof c.planned === 'boolean' &&
      (c.area === undefined || ['focus', 'other', 'unplanned'].includes(c.area)) &&
      (c.place === undefined || Number.isInteger(c.place)) && (c.flavour === undefined || FLAVOURS.includes(c.flavour)) &&
      (c.startedParent === undefined || typeof c.startedParent === 'boolean'));
  return (doc.version === 1 || (doc.version === 2 && Array.isArray(doc.ideas) && doc.ideas.every(i => i && typeof i.id === 'string' && typeof i.title === 'string' && (i.taskId === undefined || typeof i.taskId === 'string') && (i.body === undefined || typeof i.body === 'string') && (i.topic === undefined || typeof i.topic === 'string')))) && Array.isArray(doc.tasks) &&
    doc.tasks.every(validTask) &&
    validDay(doc.day) && Array.isArray(doc.collection) && doc.collection.every(validDay) &&
    (doc.lastFlavour === undefined || FLAVOURS.includes(doc.lastFlavour)) &&
    (doc.version === 1 || ((doc.plans === undefined || Array.isArray(doc.plans) && doc.plans.every(validDay)) &&
      (doc.categories === undefined || !!doc.categories && typeof doc.categories === 'object' && !Array.isArray(doc.categories) && Object.values(doc.categories).every(f => FLAVOURS.includes(f)))));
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
      else if (isDocument(value)) resolve(value);
      else reject(new StorageError('unreadable'));
    };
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

export async function saveDocument(doc: MacaronDocument, expected: StoredDocument | null): Promise<void> {
  const db = await openDatabase();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE, 'readwrite');
    const store = tx.objectStore(STORE);
    const request = store.get(KEY);
    let conflict = false;
    request.onsuccess = () => {
      if (JSON.stringify(request.result ?? null) !== JSON.stringify(expected)) {
        conflict = true;
        tx.abort();
      } else store.put(doc, KEY);
    };
    tx.oncomplete = () => { db.close(); resolve(); };
    tx.onabort = tx.onerror = () => {
      db.close();
      reject(conflict ? new ConflictError() : tx.error ?? new StorageError('save'));
    };
  });
}
