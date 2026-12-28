import { describe, expect, it } from 'vitest';
import { emptyDocument, updateDocument, type MacaronDocument } from '../../src/apps/macaron/model/day';
import { isDate, readDocument } from '../../src/apps/macaron/model/validate';

function sample(): MacaronDocument {
  let doc = emptyDocument('2026-12-14');
  doc = updateDocument(doc, { type: 'add', id: 'a', title: 'Main' });
  doc = updateDocument(doc, { type: 'step', id: 'b', parentId: 'a', title: 'Step' });
  doc = updateDocument(doc, { type: 'edit', id: 'a', title: 'Main', dueDate: '2026-12-25', plannedDate: '' });
  doc = updateDocument(doc, { type: 'plan', id: 'a', slot: 0 });
  return updateDocument(doc, { type: 'close' });
}
const withTask = (doc: MacaronDocument, id: string, change: object): MacaronDocument =>
  ({ ...doc, tasks: doc.tasks.map(t => t.id === id ? { ...t, ...change } : t) });

describe('reading a Macaron document', () => {
  it('knows a real calendar date from a string that looks like one', () => {
    expect(isDate('2026-12-25')).toBe(true);
    expect(isDate('2028-02-29')).toBe(true);
    for (const date of ['2026/12/25', '2026-02-30', '2026-13-01', '2026-1-5', '', 'tomorrow', '2026-12-25T10:00']) expect(isDate(date)).toBe(false);
  });

  it('returns a sound document as it is, cleared dates included', () => {
    const doc = sample();
    expect(readDocument(doc)).toEqual({ doc, repaired: false });
    expect(readDocument(doc)!.doc).toBe(doc);
  });

  it('gives an equal document back from its exported text', () => {
    const doc = sample();
    expect(readDocument(JSON.parse(JSON.stringify(doc, null, 2)))).toEqual({ doc, repaired: false });
  });

  it('removes a date that is not one, which used to break every render after a restore', () => {
    const read = readDocument(withTask(withTask(sample(), 'a', { dueDate: '2026/12/25' }), 'b', { plannedDate: 'soon' }))!;
    expect(read.repaired).toBe(true);
    expect(read.doc.tasks.map(t => [t.id, t.dueDate, t.plannedDate])).toEqual([['a', undefined, '2026-12-14'], ['b', undefined, undefined]]);
    expect(read.doc.tasks[0].title).toBe('Main');
  });

  it('removes a bad date from the snapshot of a closed box', () => {
    const doc = sample();
    const damaged = { ...doc, day: { ...doc.day, snapshot: doc.day.snapshot!.map(t => ({ ...t, dueDate: 'x' })) } };
    const read = readDocument(damaged)!;
    expect(read.repaired).toBe(true);
    expect(read.doc.day.snapshot![0].dueDate).toBeUndefined();
  });

  it('makes main tasks of a ring of steps and leaves other steps alone', () => {
    let doc = updateDocument(sample(), { type: 'add', id: 'c', title: 'Other' });
    doc = withTask(withTask(doc, 'a', { parentId: 'c' }), 'c', { parentId: 'a' });
    const read = readDocument(doc)!;
    expect(read.repaired).toBe(true);
    expect(read.doc.tasks.map(t => [t.id, t.parentId])).toEqual([['a', undefined], ['b', 'a'], ['c', undefined]]);
    expect(readDocument(withTask(sample(), 'a', { parentId: 'a' }))!.doc.tasks[0].parentId).toBeUndefined();
  });

  it('refuses what it cannot repair safely', () => {
    const doc = sample();
    expect(readDocument({ ...doc, day: { ...doc.day, date: '2026/12/14' } })).toBeNull();
    expect(readDocument({ ...doc, collection: [{ ...doc.day, date: 'yesterday' }] })).toBeNull();
    expect(readDocument({ ...doc, plans: [{ ...doc.day, date: '2026-12-32' }] })).toBeNull();
    expect(readDocument({ ...doc, tasks: [...doc.tasks, doc.tasks[0]] })).toBeNull();
    expect(readDocument({ ...doc, tasks: 'none' })).toBeNull();
    expect(readDocument(null)).toBeNull();
  });

  it('migrates a version 1 document and refuses one whose fields are wrong for the current version', () => {
    const { ideas: _ideas, ...rest } = emptyDocument('2026-12-14');
    const { other: _other, ...day } = rest.day;
    const legacy = { ...rest, version: 1, day, collection: [] };
    const read = readDocument(legacy)!;
    expect(read.doc.version).toBe(2);
    expect(read.doc.ideas).toEqual([]);
    expect(read.doc.day.other).toEqual([]);
    expect(readDocument({ ...legacy, plans: {} })).toBeNull();
    expect(readDocument({ ...legacy, categories: { Work: 'blue' } })).toBeNull();
  });
});
