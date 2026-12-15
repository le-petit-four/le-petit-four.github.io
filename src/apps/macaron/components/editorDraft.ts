import type { Flavour, Task } from '../model/day';

/** The editor's fields, as the form shows them. */
export type Fields = {
  title: string; notes: string; dueDate: string; plannedDate: string; project: string;
  category: string; firstStep: string; difficulty: Task['difficulty'] | ''; estimate: string;
};

/**
 * Only the fields the user changed. Untouched fields always show the task's
 * current values, so a change made elsewhere while the panel is open (or
 * while the draft is kept) is neither hidden nor overwritten on save.
 */
export type EditorDraft = Partial<Fields> & { flavour?: Flavour; flavourTouched?: boolean };

/** The colour the editor shows (and the selected macaron previews) for a draft. */
export function draftFlavour(task: Task, draft: EditorDraft | undefined, categories: Record<string, Flavour>, saved: Flavour): Flavour {
  if (!draft) return saved;
  if (draft.flavourTouched && draft.flavour) return draft.flavour;
  const category = draft.category?.trim();
  if (category === undefined || category === (task.category ?? '')) return saved;
  return (Object.hasOwn(categories, category) ? categories[category] : draft.flavour) ?? saved;
}
