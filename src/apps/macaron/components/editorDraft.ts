import { findCategory, type Flavour, type Task } from '../model/day';

/** The editor's fields, as the form shows them. */
export type Fields = {
  title: string; notes: string; dueDate: string; plannedDate: string; project: string;
  category: string; firstStep: string; difficulty: Task['difficulty'] | ''; estimate: string;
};

export function taskFields(task: Task): Fields {
  return {
    title: task.title, notes: task.notes ?? '', dueDate: task.dueDate ?? '', plannedDate: task.plannedDate ?? '',
    project: task.project ?? '', category: task.category ?? '', firstStep: task.firstStep ?? '',
    difficulty: task.difficulty ?? '', estimate: task.estimateMinutes?.toString() ?? '',
  };
}

/**
 * Only the fields the user changed. Untouched fields always show the task's
 * current values, so a change made elsewhere while the panel is open (or
 * while the draft is kept) is neither hidden nor overwritten on save.
 */
export type EditorDraft = Partial<Fields> & {
  /** A color the user picked, and the existing category it was picked for. */
  flavour?: Flavour; flavourCategory?: string;
};

/**
 * The picked color, unless the draft now names an existing category it was
 * not picked for: joining a category must not recolor it. The pick is kept
 * rather than cleared, as typing "Workshop" passes through "Work".
 */
export function pickedFlavour(task: Task, draft: EditorDraft, categories: Record<string, Flavour>): Flavour | undefined {
  const known = findCategory(categories, draft.category ?? task.category ?? '');
  return known === undefined || known === draft.flavourCategory ? draft.flavour : undefined;
}

/** The color the editor shows (and the selected macaron previews) for a draft. */
export function draftFlavour(task: Task, draft: EditorDraft | undefined, categories: Record<string, Flavour>, saved: Flavour): Flavour {
  if (!draft) return saved;
  const picked = pickedFlavour(task, draft, categories);
  if (picked) return picked;
  const known = findCategory(categories, draft.category ?? '');
  return known !== undefined && known !== task.category ? categories[known] : saved;
}

/** Whether saving the draft would change the task. */
export function hasUnsavedEdits(task: Task, draft: EditorDraft | undefined, categories: Record<string, Flavour>, saved: Flavour): boolean {
  if (!draft) return false;
  const current = taskFields(task);
  return (Object.keys(current) as (keyof Fields)[]).some(key => draft[key] !== undefined && draft[key] !== current[key])
    || (pickedFlavour(task, draft, categories) ?? saved) !== saved;
}
