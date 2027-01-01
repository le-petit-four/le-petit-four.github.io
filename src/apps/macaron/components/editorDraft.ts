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

type DraftValues = Fields & { flavour: Flavour };
type Field = keyof DraftValues;

export interface TrackedDraft {
  /** Last available task, including untouched details needed after a deletion. */
  task: Task;
  changes: EditorDraft;
  base: Partial<DraftValues>;
}

/** Record a field's value when editing that field begins. Matching the live value releases it. */
export function trackDraft(task: Task, changes: EditorDraft, saved: Flavour, previous?: TrackedDraft): TrackedDraft {
  const current = { ...taskFields(task), flavour: saved };
  const base = { ...previous?.base };
  const next = { ...changes };
  function track<K extends Field>(key: K) {
    // Joining a category brings its color, so a pick of the color the task already has still counts.
    const joining = key === 'flavour' && next.category !== undefined;
    if (next[key] === undefined || next[key] === current[key] && !joining) {
      delete next[key];
      delete base[key];
      if (key === 'flavour') delete next.flavourCategory;
    } else if (base[key] === undefined || (key === 'flavour' && previous?.changes.flavourCategory !== next.flavourCategory)) {
      base[key] = current[key];
    }
  }
  for (const key of Object.keys(current) as Field[]) track(key);
  return { task, changes: next, base };
}

/** Dismissing or combining notices cannot settle an outstanding edit. */
export function draftConflicts(task: Task, draft: TrackedDraft, categories: Record<string, Flavour>, saved: Flavour): Field[] {
  const current = { ...taskFields(task), flavour: saved };
  return (Object.keys(draft.base) as Field[]).filter(key => {
    const local = key === 'flavour' ? pickedFlavour(task, draft.changes, categories) : draft.changes[key];
    return local !== undefined && local !== current[key] && current[key] !== draft.base[key];
  });
}
