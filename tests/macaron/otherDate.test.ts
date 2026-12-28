import { expect, it } from 'vitest';
import { collectionDays, emptyDocument, getDay, rollDay, updateDocument, type MacaronDocument } from '../../src/apps/macaron/model/day';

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
