import { expect, it } from 'vitest';
import { emptyDocument, mainTask, taskFlavour, updateDocument, type Action } from '../../src/apps/macaron/model/day';
import { taskTitle } from '../../src/apps/macaron/components/taskTitle';

function build(...actions: Action[]) {
  return actions.reduce(updateDocument, emptyDocument('2026-12-15'));
}
const withStep: Action[] = [
  { type: 'add', id: 'main', title: 'Report', flavour: 'citron' },
  { type: 'step', id: 'step', parentId: 'main', title: 'Outline' },
];

it('keeps a step in the color of its main task, including one already done', () => {
  let doc = build(...withStep, { type: 'complete', id: 'step', completionId: 'c' });
  doc = updateDocument(doc, { type: 'edit', id: 'main', title: 'Report', flavour: 'myrtille' });
  expect(taskFlavour(doc, doc.tasks[1])).toBe('myrtille');
  expect(doc.day.completions[0].flavour).toBe('myrtille');
  doc = updateDocument(doc, { type: 'edit', id: 'main', title: 'Report', category: 'Work', flavour: 'pistache' });
  doc = updateDocument(doc, { type: 'categoryFlavour', category: 'Work', flavour: 'lavande' });
  expect(doc.day.completions[0].flavour).toBe('lavande');
});

it('leaves a closed day as it was recorded', () => {
  let doc = build(...withStep, { type: 'complete', id: 'step', completionId: 'c' }, { type: 'close' });
  doc = updateDocument(doc, { type: 'edit', id: 'main', title: 'Report', flavour: 'myrtille' });
  expect(doc.day.completions[0].flavour).toBe('citron');
});

it('keeps the color of a step whose main task is deleted', () => {
  let doc = build(...withStep);
  doc = updateDocument(doc, { type: 'edit', id: 'main', title: 'Report', flavour: 'myrtille' });
  doc = updateDocument(doc, { type: 'delete', id: 'main' });
  expect(doc.tasks[0]).toMatchObject({ id: 'step', parentId: undefined, flavour: 'myrtille' });
});

it('shows names with a capital first letter, except names with their own capitals', () => {
  expect(['write report', 'Write report', 'écrire', 'iPhone backup', '2 eggs', ''].map(taskTitle))
    .toEqual(['Write report', 'Write report', 'Écrire', 'iPhone backup', '2 eggs', '']);
});

it('stops at a cycle of parent links instead of following it forever', () => {
  const a = { id: 'a', title: 'A', parentId: 'b', done: false };
  const b = { id: 'b', title: 'B', parentId: 'a', done: false };
  expect([a, b]).toContain(mainTask([a, b], a));
  expect(mainTask([a, b], { id: 'c', title: 'C', parentId: 'a', done: false }).id).not.toBe('c');
});
