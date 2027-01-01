import { describe, expect, it } from 'vitest';
import { collectionDays, emptyDocument, getDay, rollDay, updateDocument, type MacaronDocument } from '../../src/apps/macaron/model/day';
import { readDocument } from '../../src/apps/macaron/model/validate';

/** A document as a device whose date is the 16th left it: one task done that day, one planned for the 18th. */
function fromTheSixteenth(): MacaronDocument {
  let doc = emptyDocument('2026-12-16');
  doc = updateDocument(doc, { type: 'add', id: 'done', title: 'Done on the 16th' });
  doc = updateDocument(doc, { type: 'plan', id: 'done', slot: 0 });
  doc = updateDocument(doc, { type: 'complete', id: 'done', completionId: 'c1' });
  doc = updateDocument(doc, { type: 'add', id: 'later', title: 'For the 18th' });
  return updateDocument(doc, { type: 'forDay', date: '2026-12-18', action: { type: 'plan', id: 'later', slot: 0 } });
}

const recorded = (doc: MacaronDocument) => collectionDays(doc).flatMap(day => day.completions.map(c => `${day.date} ${c.title}`));

it('keeps the record of a day this device has not reached yet, and shows it again when the date arrives', () => {
  // A device a day behind (another time zone, or a backup from one ahead) opens the document.
  const behind = rollDay(fromTheSixteenth(), '2026-12-15');
  expect(behind.day.date).toBe('2026-12-15');
  expect(recorded(behind)).toEqual(['2026-12-16 Done on the 16th']);
  expect(behind.tasks.find(t => t.id === 'done')!.done).toBe(true);
  const arrived = rollDay(behind, '2026-12-16');
  expect(arrived.day.completions.map(c => c.title)).toEqual(['Done on the 16th']);
  expect(arrived.day.closed).toBe(false);
  expect(recorded(arrived)).toEqual(['2026-12-16 Done on the 16th']);
});

it('keeps a plan for a later date through a move to an earlier one', () => {
  const behind = rollDay(fromTheSixteenth(), '2026-12-15');
  expect(getDay(rollDay(behind, '2026-12-17'), '2026-12-18').slots[0]).toBe('later');
});

it('moves a document several days behind to today, keeping its record and the plans still ahead', () => {
  const today = rollDay(fromTheSixteenth(), '2026-12-20');
  expect(today.day.date).toBe('2026-12-20');
  expect(recorded(today)).toEqual(['2026-12-16 Done on the 16th']);
  // The 18th has passed: its plan is dropped and the task waits in the Showcase.
  expect(today.plans ?? []).toEqual([]);
  expect(today.tasks.find(t => t.id === 'later')!.done).toBe(false);
});

describe('a day this device has not reached, with a record', () => {
  const ahead = '2026-12-16';
  const behind = () => rollDay(fromTheSixteenth(), '2026-12-15');

  it('shows the same accomplishments in its box as in the Collection', () => {
    const day = getDay(behind(), ahead);
    expect(day.completions.map(c => c.title)).toEqual(['Done on the 16th']);
    expect(day.slots).toEqual(['done', null, null]);
    expect(day.closed).toBe(false);
  });

  it('can be planned around its record, and keeps both when the date arrives', () => {
    let doc = updateDocument(behind(), { type: 'add', id: 'new', title: 'Planned early' });
    doc = updateDocument(doc, { type: 'forDay', date: ahead, action: { type: 'plan', id: 'new', slot: 2 } });
    expect(getDay(doc, ahead).slots).toEqual(['done', null, 'new']);
    expect(recorded(doc)).toEqual(['2026-12-16 Done on the 16th']);
    expect(readDocument(doc)).toEqual({ doc, repaired: false });
    const arrived = rollDay(doc, ahead);
    expect(arrived.day.slots).toEqual(['done', null, 'new']);
    expect(arrived.day.completions).toHaveLength(1);
    // Skipping the day files it as a past box, with its tasks.
    const later = rollDay(doc, '2026-12-17');
    expect(getDay(later, ahead).snapshot?.map(t => t.id)).toEqual(['done', 'new']);
  });

  it('does not replace a task that is done there', () => {
    const doc = updateDocument(behind(), { type: 'add', id: 'new', title: 'New' });
    expect(updateDocument(doc, { type: 'forDay', date: ahead, action: { type: 'plan', id: 'new', slot: 0 } })).toBe(doc);
  });

  it('lets a task planned there move to today', () => {
    let doc = updateDocument(behind(), { type: 'add', id: 'new', title: 'New' });
    doc = updateDocument(doc, { type: 'forDay', date: ahead, action: { type: 'plan', id: 'new', slot: 1 } });
    doc = updateDocument(doc, { type: 'plan', id: 'new', slot: 0 });
    expect(getDay(doc, ahead).slots).toEqual(['done', null, null]);
    expect(rollDay(doc, ahead).day.slots).toEqual(['done', null, null]);
  });

  it('can have an accomplishment taken back, but none added', () => {
    const doc = behind();
    const undone = updateDocument(doc, { type: 'amend', date: ahead, action: { type: 'undo', completionId: 'c1' } });
    expect(undone.tasks.find(t => t.id === 'done')!.done).toBe(false);
    expect(getDay(undone, ahead)).toMatchObject({ completions: [], slots: ['done', null, null] });
    expect(undone.day).toBe(doc.day);
    expect(updateDocument(doc, { type: 'amend', date: ahead, action: { type: 'complete', id: 'later', completionId: 'c2' } })).toBe(doc);
  });
});

it.each(['plan', 'other'] as const)('keeps the preview on arrival after completing a moved task earlier (%s)', type => {
  const date = '2026-12-16';
  let doc = rollDay(fromTheSixteenth(), '2026-12-15');
  doc = updateDocument(doc, { type: 'forDay', date, action: type === 'plan'
    ? { type, id: 'later', slot: 1 } : { type, id: 'later' } });
  doc = updateDocument(doc, { type: 'plan', id: 'later', slot: 0 });
  doc = updateDocument(doc, { type: 'complete', id: 'later', completionId: 'c2' });
  const preview = getDay(doc, date);
  expect(preview).toMatchObject({ slots: ['done', null, null], other: [] });
  expect(rollDay(doc, date).day).toEqual(preview);
});
