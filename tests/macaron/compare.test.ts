import { describe, expect, it } from 'vitest';
import { addChanges, compareDocuments, type Change } from '../../src/apps/macaron/model/compare';
import { emptyDocument, rollDay, updateDocument, type Action, type MacaronDocument } from '../../src/apps/macaron/model/day';

const TODAY = '2026-12-15', TOMORROW = '2026-12-16', YESTERDAY = '2026-12-14';
const run = (doc: MacaronDocument, ...actions: Action[]) => actions.reduce(updateDocument, doc);
const changes = (doc: MacaronDocument, ...actions: Action[]) => compareDocuments(doc, run(doc, ...actions));
const add = (id: string): Action => ({ type: 'add', id, title: id });

/** `a` and `b` in the box, `c` with two steps, `n` a note, `p` done yesterday. */
const start = run(rollDay(run(emptyDocument(YESTERDAY), { type: 'already', id: 'p', completionId: 'cp', title: 'p' }), TODAY),
  add('a'), add('b'), add('c'),
  { type: 'plan', id: 'a', slot: 0 }, { type: 'plan', id: 'b', slot: 1 },
  { type: 'step', id: 's1', parentId: 'c', title: 's1' }, { type: 'step', id: 's2', parentId: 'c', title: 's2' },
  { type: 'idea', id: 'n', title: 'n' });

describe('comparing two versions', () => {
  it('finds nothing in the same document, or in the start of a new day', () => {
    expect(compareDocuments(start, structuredClone(start))).toEqual([]);
    expect(compareDocuments(start, rollDay(start, TOMORROW))).toEqual([]);
  });

  const cases: [string, Action[], Change[]][] = [
    ['a new task', [add('x')], [{ kind: 'added', id: 'x', title: 'x' }]],
    ['a task deleted from the box', [{ type: 'delete', id: 'a' }], [{ kind: 'removed', id: 'a', title: 'a' }]],
    ['a main task deleted from its steps', [{ type: 'delete', id: 'c' }], [
      { kind: 'edited', id: 's1', title: 's1', fields: ['parent'] }, { kind: 'edited', id: 's2', title: 's2', fields: ['parent'] }, { kind: 'removed', id: 'c', title: 'c' }]],
    ['a completion', [{ type: 'complete', id: 'a', completionId: '1' }], [{ kind: 'completed', id: 'a', title: 'a', date: TODAY }]],
    ['a finished step, which starts its main task', [{ type: 'complete', id: 's1', completionId: '1' }], [
      { kind: 'started', id: 'c', title: 'c' }, { kind: 'completed', id: 's1', title: 's1', date: TODAY }]],
    ['something already done', [{ type: 'already', id: 'x', completionId: '1', title: 'x' }], [
      { kind: 'added', id: 'x', title: 'x' }, { kind: 'completed', id: 'x', title: 'x', date: TODAY }]],
    ['a past record taken back', [{ type: 'amend', date: YESTERDAY, action: { type: 'undo', completionId: 'cp' } }], [{ kind: 'reopened', id: 'p', title: 'p' }]],
    ['a task recorded on a past day', [{ type: 'amend', date: YESTERDAY, action: { type: 'complete', id: 'a', completionId: '1' } }], [{ kind: 'completed', id: 'a', title: 'a', date: YESTERDAY }]],
    ['a new title', [{ type: 'edit', id: 'a', title: 'A' }], [{ kind: 'renamed', id: 'a', title: 'A', was: 'a' }]],
    ['new details, each named', [{ type: 'edit', id: 'a', title: 'a', notes: 'x', dueDate: TOMORROW, estimateMinutes: 5, firstStep: '' }], [{ kind: 'edited', id: 'a', title: 'a', fields: ['notes', 'dueDate', 'estimate'] }]],
    ['a started task', [{ type: 'start', id: 'a', started: true }], [{ kind: 'started', id: 'a', title: 'a' }]],
    ['a task put in the box', [{ type: 'plan', id: 'c', slot: 2 }], [{ kind: 'planned', id: 'c', title: 'c', date: TODAY }]],
    ['a task moved to small bites', [{ type: 'other', id: 'a' }], [{ kind: 'bite', id: 'a', title: 'a', date: TODAY }]],
    ['a task moved to another day', [{ type: 'forDay', date: TOMORROW, action: { type: 'plan', id: 'a', slot: 0 } }], [{ kind: 'planned', id: 'a', title: 'a', date: TOMORROW }]],
    ['a task returned', [{ type: 'return', id: 'a' }], [{ kind: 'returned', id: 'a', title: 'a' }]],
    ['places swapped', [{ type: 'move', from: 0, to: 1 }], [{ kind: 'arranged', date: TODAY }]],
    ['a larger box', [{ type: 'capacity', size: 6 }], [{ kind: 'resized', date: TODAY }]],
    ['steps in another order', [{ type: 'stepMove', id: 's1', direction: 1 }], [{ kind: 'stepsArranged', id: 'c', title: 'c' }]],
    ['a closed day', [{ type: 'close' }], [{ kind: 'closed', date: TODAY }]],
    ['a category', [{ type: 'categoryFlavour', category: 'Home', flavour: 'citron' }], [{ kind: 'category', name: 'Home' }]],
    ['a new note', [{ type: 'idea', id: 'm', title: 'm' }], [{ kind: 'noteAdded', id: 'm', title: 'm' }]],
    ['an edited note', [{ type: 'ideaEdit', id: 'n', title: 'n', body: 'x', topic: '' }], [{ kind: 'noteEdited', id: 'n', title: 'n' }]],
    ['a removed note', [{ type: 'removeIdea', id: 'n' }], [{ kind: 'noteRemoved', id: 'n', title: 'n' }]],
    ['a note made into a task', [{ type: 'promoteIdea', id: 'n', taskId: 't' }], [{ kind: 'added', id: 't', title: 'n' }]],
  ];
  it.each(cases)('finds %s', (_name, actions, expected) => {
    const found = changes(start, ...actions);
    expect(found).toHaveLength(expected.length);
    expect(found).toEqual(expect.arrayContaining(expected));
  });

  it('finds a flavor picked for one task, but not one that came with its category', () => {
    const other = start.tasks.find(t => t.id === 'a')!.flavour === 'citron' ? 'lavande' : 'citron';
    expect(changes(start, { type: 'edit', id: 'a', title: 'a', flavour: other })).toEqual([{ kind: 'edited', id: 'a', title: 'a', fields: ['flavour'] }]);
    const grouped = run(start, { type: 'categoryFlavour', category: 'Home', flavour: 'citron' }, { type: 'edit', id: 'a', title: 'a', category: 'Home' });
    expect(changes(grouped, { type: 'categoryFlavour', category: 'Home', flavour: 'lavande' })).toEqual([{ kind: 'category', name: 'Home' }]);
  });
});

describe('adding later changes to a list not looked at yet', () => {
  /** The list after another tab saved each of these in turn. */
  const list = (...actions: Action[]) => actions.reduce(({ doc, found }, action) => {
    const next = updateDocument(doc, action);
    return { doc: next, found: addChanges(found, compareDocuments(doc, next)) };
  }, { doc: start, found: [] as Change[] }).found;

  it('tells typing in a note once', () => {
    expect(list(...['x', 'xy', 'xyz'].map((body): Action => ({ type: 'ideaEdit', id: 'n', title: 'n', body, topic: '' })))).toEqual([{ kind: 'noteEdited', id: 'n', title: 'n' }]);
    expect(list({ type: 'idea', id: 'm', title: 'Untitled' }, { type: 'ideaEdit', id: 'm', title: 'Trip', body: '', topic: '' })).toEqual([{ kind: 'noteAdded', id: 'm', title: 'Trip' }]);
  });

  it('leaves out what was taken back', () => {
    expect(list(add('x'), { type: 'plan', id: 'x', slot: 2 }, { type: 'delete', id: 'x' })).toEqual([]);
    expect(list({ type: 'complete', id: 'a', completionId: '1' }, { type: 'undo', completionId: '1' })).toEqual([]);
    expect(list({ type: 'edit', id: 'a', title: 'A' }, { type: 'edit', id: 'a', title: 'a' })).toEqual([]);
    expect(list({ type: 'close' }, { type: 'reopen' })).toEqual([]);
  });

  it('keeps where a task ended up, its first title and every detail that changed', () => {
    expect(list({ type: 'other', id: 'a' }, { type: 'return', id: 'a' })).toEqual([{ kind: 'returned', id: 'a', title: 'a' }]);
    expect(list({ type: 'start', id: 'a', started: true }, { type: 'edit', id: 'a', title: 'A', notes: 'x' }, { type: 'edit', id: 'a', title: 'AA', dueDate: TOMORROW })).toEqual([
      { kind: 'started', id: 'a', title: 'AA' },
      { kind: 'renamed', id: 'a', title: 'AA', was: 'a' },
      { kind: 'edited', id: 'a', title: 'AA', fields: ['notes', 'dueDate'] },
    ]);
  });
});
