import { describe, expect, it } from 'vitest';
import { emptyDocument, getDay, MAX_PLACES, recordPlace, scheduleAction, updateDocument, type MacaronDocument } from '../../src/apps/macaron/model/day';

function withTasks(...ids: string[]): MacaronDocument {
  return ids.reduce((doc, id) => updateDocument(doc, { type: 'add', id, title: id }), emptyDocument('2026-12-14'));
}

describe('scheduling from the Calendar', () => {
  it('puts the task in a focus place of that date, not its small bites', () => {
    const doc = withTasks('a');
    const action = scheduleAction(doc, 'a', '2026-12-16')!;
    const after = updateDocument(doc, action);
    expect(getDay(after, '2026-12-16').slots).toEqual(['a', null, null]);
    expect(getDay(after, '2026-12-16').other).toEqual([]);
  });

  it('plans today in the focus box too', () => {
    const doc = updateDocument(withTasks('a'), scheduleAction(withTasks('a'), 'a', '2026-12-14')!);
    expect(doc.day.slots[0]).toBe('a');
  });

  it('moves a small bite of that date into the focus box', () => {
    let doc = withTasks('a');
    doc = updateDocument(doc, { type: 'forDay', date: '2026-12-16', action: { type: 'other', id: 'a' } });
    doc = updateDocument(doc, scheduleAction(doc, 'a', '2026-12-16')!);
    expect(getDay(doc, '2026-12-16')).toMatchObject({ slots: ['a', null, null], other: [] });
  });

  it('adds a row to a full box, and falls back to a small bite at the largest size', () => {
    let doc = withTasks('a', 'b', 'c', 'd');
    for (const [slot, id] of ['a', 'b', 'c'].entries()) doc = updateDocument(doc, { type: 'plan', id, slot });
    expect(scheduleAction(doc, 'd', '2026-12-14')).toMatchObject({ action: { type: 'plan', slot: 3 } });
    doc = updateDocument(doc, { type: 'capacity', size: MAX_PLACES });
    doc = { ...doc, day: { ...doc.day, slots: doc.day.slots.map((id, i) => id ?? `x${i}`) } };
    expect(scheduleAction(doc, 'd', '2026-12-14')).toMatchObject({ action: { type: 'other', id: 'd' } });
  });

  it('does nothing for a past date, a done task or one already in that box', () => {
    let doc = withTasks('a', 'b');
    expect(scheduleAction(doc, 'a', '2026-12-13')).toBeUndefined();
    doc = updateDocument(doc, { type: 'plan', id: 'a', slot: 0 });
    expect(scheduleAction(doc, 'a', '2026-12-14')).toBeUndefined();
    doc = updateDocument(doc, { type: 'complete', id: 'b', completionId: 'c' });
    expect(scheduleAction(doc, 'b', '2026-12-15')).toBeUndefined();
  });
});

describe('recording a drop on a past box', () => {
  const day = { date: '2026-12-10', slots: ['a', null, null], other: [], completions: [], closed: true };
  it('takes the empty place under the pointer, else the first empty one', () => {
    expect(recordPlace(day, 2)).toBe(2);
    expect(recordPlace(day, 0)).toBe(1);
    expect(recordPlace(day, null)).toBe(1);
  });
  it('gives no place when the box is full', () => {
    expect(recordPlace({ ...day, slots: ['a', 'b', 'c'] }, null)).toBeUndefined();
  });
});
