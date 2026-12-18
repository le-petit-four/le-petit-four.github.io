import { describe, expect, it } from 'vitest';
import { emptyDocument, rollDay, updateDocument, type Action, type MacaronDocument } from '../../src/apps/macaron/model/day';
import { isDocument } from '../../src/apps/macaron/model/storage';

const YESTERDAY = '2026-12-14', TODAY = '2026-12-15';
const run = (doc: MacaronDocument, ...actions: Action[]) => actions.reduce(updateDocument, doc);
const box = (doc: MacaronDocument, date = YESTERDAY) => doc.collection.find(d => d.date === date);

/** Planned yesterday and left unchecked, then planned again today. */
function unchecked() {
  let doc = run(emptyDocument(YESTERDAY), { type: 'add', id: 'a', title: 'A' }, { type: 'plan', id: 'a', slot: 0 });
  doc = rollDay(doc, TODAY);
  return run(doc, { type: 'plan', id: 'a', slot: 1 });
}
const markDone: Action = { type: 'amend', date: YESTERDAY, action: { type: 'complete', id: 'a', completionId: 'c' } };

describe('correcting a past day', () => {
  it('records a task that was left unchecked and clears it from today', () => {
    const doc = run(unchecked(), markDone);
    expect(box(doc)).toMatchObject({ closed: true, completions: [{ taskId: 'a', area: 'focus', place: 0 }], snapshot: [{ id: 'a', done: true }] });
    expect(doc.tasks[0].done).toBe(true);
    expect(doc.day).toMatchObject({ date: TODAY, slots: [null, null, null], completions: [] });
    expect(isDocument(doc)).toBe(true);
  });

  it('takes the record back and keeps the planned place', () => {
    const doc = run(unchecked(), markDone, { type: 'amend', date: YESTERDAY, action: { type: 'undo', completionId: 'c' } });
    expect(box(doc)).toMatchObject({ slots: ['a', null, null], completions: [], snapshot: [{ id: 'a', done: false }] });
    expect(doc.tasks[0].done).toBe(false);
  });

  it('adds to a day that had no box, and removes the box when it is empty again', () => {
    const date = '2026-12-01';
    let doc = run(unchecked(), { type: 'amend', date, place: 2, action: { type: 'already', id: 'n', completionId: 'cn', title: 'New' } });
    expect(box(doc, date)).toMatchObject({ closed: true, slots: [null, null, 'n'], completions: [{ taskId: 'n', area: 'focus', place: 2 }] });
    doc = run(doc, { type: 'amend', date, action: { type: 'undo', completionId: 'cn' } });
    expect(box(doc, date)).toBeUndefined();
    expect(doc.tasks.find(t => t.id === 'n')?.done).toBe(false);
  });

  it('brings back a planned task that was deleted since', () => {
    const doc = run(unchecked(), { type: 'delete', id: 'a' }, markDone);
    expect(doc.tasks).toMatchObject([{ id: 'a', done: true }]);
    expect(box(doc)?.completions).toHaveLength(1);
  });

  it('leaves today, future days and tasks already done alone', () => {
    const doc = unchecked();
    expect(run(doc, { ...markDone, date: TODAY } as Action)).toBe(doc);
    expect(run(doc, { ...markDone, date: '2026-12-16' } as Action)).toBe(doc);
    const done = run(doc, { type: 'complete', id: 'a', completionId: 't' });
    expect(run(done, markDone)).toBe(done);
  });
});
