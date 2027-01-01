import { describe, expect, it } from 'vitest';
import { emptyDocument, findCategory, updateDocument, type Flavour, type Task } from '../../src/apps/macaron/model/day';
import { draftFlavour, pickedFlavour, trackDraft } from '../../src/apps/macaron/components/editorDraft';

const categories: Record<string, Flavour> = { Work: 'pistache' };
const task: Task = { id: 'a', title: 'A', flavour: 'framboise', done: false };

describe('categories', () => {
  it('finds a category whatever its case or outer spaces', () => {
    expect(findCategory(categories, ' work ')).toBe('Work');
    expect(findCategory(categories, 'Workshop')).toBeUndefined();
    expect(findCategory(categories, 'constructor')).toBeUndefined();
    expect(findCategory({ Work: 'pistache', work: 'citron' }, 'work')).toBe('work');
  });

  it('joins the existing category instead of creating one in another case', () => {
    let doc = { ...emptyDocument('2026-12-15'), tasks: [task], categories };
    doc = updateDocument(doc, { type: 'edit', id: 'a', title: 'A', category: 'WORK' }) as typeof doc;
    expect(doc.tasks[0].category).toBe('Work');
    expect(doc.categories).toEqual({ Work: 'pistache' });
  });

  it('keeps a picked color when a new name passes through an existing one', () => {
    const draft = { flavour: 'citron' as Flavour };
    expect(draftFlavour(task, { ...draft, category: 'Work' }, categories, 'framboise')).toBe('pistache');
    expect(pickedFlavour(task, { ...draft, category: 'Work' }, categories)).toBeUndefined();
    expect(draftFlavour(task, { ...draft, category: 'Workshop' }, categories, 'framboise')).toBe('citron');
    expect(draftFlavour(task, { category: 'Workshop' }, categories, 'framboise')).toBe('framboise');
  });

  it('recolors a category only when the color is picked while it is named', () => {
    const draft = { category: 'Work', flavour: 'citron' as Flavour, flavourCategory: 'Work' };
    expect(pickedFlavour(task, draft, categories)).toBe('citron');
  });
});

it('keeps a picked color that the task already has when the draft joins a category of another color', () => {
  const task = { id: 'a', title: 'a', done: false, flavour: 'framboise' as Flavour };
  const joined = trackDraft(task, { category: 'Work', flavour: 'framboise', flavourCategory: 'Work' }, 'framboise');
  expect(pickedFlavour(task, joined.changes, { Work: 'citron' })).toBe('framboise');
  // Leaving the category again leaves nothing to save.
  expect(trackDraft(task, { ...joined.changes, category: '' }, 'framboise', joined)).toMatchObject({ changes: {}, base: {} });
});
