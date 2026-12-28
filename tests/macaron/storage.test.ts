// @vitest-environment happy-dom
import { afterEach, describe, expect, it, vi } from 'vitest';
import { emptyDocument, migrateDocument, updateDocument } from '../../src/apps/macaron/model/day';
import { ConflictError, isDocument, loadDocument, loadRaw, saveDocument } from '../../src/apps/macaron/model/storage';

afterEach(() => vi.unstubAllGlobals());

/** One stored value; each transaction completes after its last request, or aborts with `failPut`. */
function fakeIndexedDB(initial: unknown, failPut?: Error) {
  const db = { stored: initial };
  const transaction = () => {
    let pending = false, finished = false;
    const finish = (event: 'oncomplete' | 'onabort' | 'onerror') => { if (!finished) { finished = true; tx[event](); } };
    const tx = {
      oncomplete: () => {}, onabort: () => {}, onerror: () => {}, error: null as Error | null,
      abort() { queueMicrotask(() => finish('onabort')); },
      objectStore() { return {
        get() {
          const request = { result: structuredClone(db.stored), onsuccess: () => {} };
          queueMicrotask(() => { request.onsuccess(); queueMicrotask(() => { if (!pending) finish('oncomplete'); }); });
          return request;
        },
        put(value: unknown) {
          pending = true;
          queueMicrotask(() => {
            if (failPut) { tx.error = failPut; finish('onerror'); return; }
            db.stored = structuredClone(value);
            finish('oncomplete');
          });
        },
      }; },
    };
    return tx;
  };
  const database = { close() {}, transaction };
  vi.stubGlobal('indexedDB', { open() {
    const request = { result: database, onsuccess: () => {} };
    queueMicrotask(() => request.onsuccess());
    return request;
  } });
  return db;
}

describe('Macaron storage', () => {
  it('aborts a stale write rather than replacing another tab’s changes', async () => {
    const original = emptyDocument('2026-12-14');
    const newer = updateDocument(original, { type: 'add', id: 'new', title: 'Newer task' });
    const stale = updateDocument(original, { type: 'add', id: 'old', title: 'Stale task' });
    const db = fakeIndexedDB(newer);
    await expect(saveDocument(stale, original)).rejects.toThrow(ConflictError);
    expect(db.stored).toEqual(newer);
  });

  it('loads what it saved', async () => {
    fakeIndexedDB(undefined);
    expect(await loadDocument()).toBeNull();
    const doc = updateDocument(emptyDocument('2026-12-14'), { type: 'add', id: 'a', title: 'Saved task' });
    await saveDocument(doc, null);
    expect(await loadDocument()).toEqual(doc);
  });

  it('rejects a failed write without changing what was stored', async () => {
    const original = emptyDocument('2026-12-14');
    const db = fakeIndexedDB(original, new Error('Quota exceeded'));
    const next = updateDocument(original, { type: 'add', id: 'a', title: 'Unsaved' });
    await expect(saveDocument(next, original)).rejects.toThrow('Quota exceeded');
    expect(db.stored).toEqual(original);
  });

  it('saves a restored backup over whatever is stored', async () => {
    const original = emptyDocument('2026-12-14');
    const db = fakeIndexedDB(updateDocument(original, { type: 'add', id: 'a', title: 'Other tab' }));
    const backup = updateDocument(original, { type: 'add', id: 'b', title: 'Backup' });
    await expect(saveDocument(backup, original)).rejects.toBeInstanceOf(ConflictError);
    await saveDocument(backup, original, true);
    expect(db.stored).toEqual(backup);
  });

  it('refuses to load a document it cannot use, and still hands it over for an export', async () => {
    const original = emptyDocument('2026-12-14');
    const damaged = { ...original, day: { ...original.day, date: '2026/12/14' } };
    const db = fakeIndexedDB(damaged);
    await expect(loadDocument()).rejects.toMatchObject({ problem: 'unreadable' });
    expect(await loadRaw()).toEqual(damaged);
    expect(db.stored).toEqual(damaged);
  });

  it('loads a document that needs a safe repair as it is stored, so the repaired one can be saved over it', async () => {
    const damaged = { ...emptyDocument('2026-12-14'), tasks: [{ id: 'a', title: 'Task', done: false, dueDate: '2026/12/25' }] };
    fakeIndexedDB(damaged);
    expect(await loadDocument()).toEqual(damaged);
  });

  it('accepts older documents and rejects malformed optional fields', () => {
    const original = emptyDocument('2026-12-14');
    expect(isDocument(original)).toBe(true);
    expect(isDocument({...original,lastFlavour:'citron',tasks:[{id:'x',title:'Task',done:false,flavour:'citron'}]})).toBe(true);
    expect(isDocument({...original,lastFlavour:'blue'})).toBe(false);
    expect(isDocument({...original,tasks:[{id:'x',title:'Task',done:false,flavour:'blue'}]})).toBe(false);
    expect(isDocument({ ...original, tasks: [{ id: 'x', title: 'Task', done: false, estimateMinutes: -1 }] })).toBe(false);
    const completion = { id: 'c', taskId: 's', title: 'Step', planned: false };
    expect(isDocument({ ...original, day: { ...original.day, completions: [{ ...completion, startedParent: true }] } })).toBe(true);
    expect(isDocument({ ...original, day: { ...original.day, completions: [{ ...completion, startedParent: 'yes' }] } })).toBe(false);
  });
});

it('migrates a legacy box while retaining completion snapshots', () => {
  const legacy = { version: 1, tasks: [{ id: 'a', title: 'Original', done: true }], collection: [], day: {
    date: '2026-12-14', closed: false, slots: ['a', null, null],
    completions: [{ id: 'c', taskId: 'a', title: 'Original', planned: true }],
  } };
  expect(isDocument(legacy)).toBe(true);
  if (!isDocument(legacy)) throw new Error('Legacy rejected');
  const next = migrateDocument(legacy);
  expect(next.version).toBe(2);
  expect(next.day.other).toEqual([]);
  expect(next.day.completions[0]).toMatchObject({ title: 'Original', place: 0, area: 'focus' });
  expect(isDocument(next)).toBe(true);
});
