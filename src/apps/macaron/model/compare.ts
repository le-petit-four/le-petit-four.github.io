import { aheadRecord, collectionDays, getDay, rollDay, taskFlavour, type Idea, type MacaronDocument, type Task } from './day';

/** A detail of a task, named as the editor's fields are. */
export type ChangedField = 'title' | 'notes' | 'dueDate' | 'plannedDate' | 'project' | 'category' | 'firstStep' | 'difficulty' | 'estimate' | 'flavour' | 'parent';

type TaskChange =
  | { kind: 'added' | 'removed' | 'reopened' | 'started' | 'notStarted' | 'returned' | 'stepsArranged'; id: string; title: string }
  | { kind: 'completed' | 'planned' | 'bite'; id: string; title: string; date: string }
  | { kind: 'renamed'; id: string; title: string; was: string }
  | { kind: 'edited'; id: string; title: string; fields: ChangedField[] };
type NoteChange = { kind: 'noteAdded' | 'noteEdited' | 'noteRemoved'; id: string; title: string };
type BoxChange = { kind: 'arranged' | 'resized' | 'closed' | 'resumed'; date: string };
/** One difference a person would notice. Its wording is in `messages/`. */
export type Change = TaskChange | NoteChange | BoxChange | { kind: 'category'; name: string };

const isNote = (change: Change): change is NoteChange => change.kind.startsWith('note');
/** The task a change is about, if it is about one. */
export const changedTask = (change: Change): string | undefined => 'id' in change && !isNote(change) ? change.id : undefined;

/** The box that holds an open task, and the part of it. */
function placement(doc: MacaronDocument, task: Task): { date: string; kind: 'planned' | 'bite' } | undefined {
  const inDay = (date: string) => {
    const day = getDay(doc, date);
    return day.slots.includes(task.id) ? { date, kind: 'planned' as const } : day.other.includes(task.id) ? { date, kind: 'bite' as const } : undefined;
  };
  return inDay(doc.day.date) ?? (task.plannedDate && task.plannedDate > doc.day.date ? inDay(task.plannedDate) : undefined);
}

function compareTask(before: MacaronDocument, after: MacaronDocument, old: Task, now: Task): TaskChange[] {
  const changes: TaskChange[] = [];
  const { id, title } = now;
  if (old.title !== title) changes.push({ kind: 'renamed', id, title, was: old.title });
  if (!now.done && !!old.started !== !!now.started) changes.push({ kind: now.started ? 'started' : 'notStarted', id, title });
  const from = placement(before, old), to = placement(after, now);
  const moved = !now.done && (from?.date !== to?.date || from?.kind !== to?.kind);
  if (moved) changes.push(to ? { ...to, id, title } : { kind: 'returned', id, title });
  // A cleared detail is stored as an empty string, one never set is missing.
  const differs = (key: 'notes' | 'dueDate' | 'plannedDate' | 'project' | 'category' | 'firstStep' | 'difficulty' | 'estimateMinutes' | 'parentId') => (old[key] || undefined) !== (now[key] || undefined);
  const fields: ChangedField[] = [];
  if (differs('notes')) fields.push('notes');
  if (differs('dueDate')) fields.push('dueDate');
  // Where the task went already says it.
  if (!moved && old.done === now.done && differs('plannedDate')) fields.push('plannedDate');
  if (differs('project')) fields.push('project');
  if (differs('category')) fields.push('category');
  if (differs('firstStep')) fields.push('firstStep');
  if (differs('difficulty')) fields.push('difficulty');
  if (differs('estimateMinutes')) fields.push('estimate');
  // Its own flavor, not one that came with its category or main task.
  if (old.flavour !== now.flavour && taskFlavour(before, old) !== taskFlavour(after, now)) fields.push('flavour');
  if (differs('parentId')) fields.push('parent');
  if (fields.length) changes.push({ kind: 'edited', id, title, fields });
  return changes;
}

/** The ids both lists hold, in the order of each, are not in the same order. */
function reordered(before: string[], after: string[]): boolean {
  const kept = after.filter(id => before.includes(id));
  return before.filter(id => after.includes(id)).some((id, i) => id !== kept[i]);
}

function compareBoxes(before: MacaronDocument, after: MacaronDocument): BoxChange[] {
  const dates = new Set([after.day.date, ...[before, after].flatMap(doc =>
    [...(doc.plans ?? []), ...doc.collection.filter(box => aheadRecord(doc, box.date))].map(box => box.date))]);
  return [...dates].sort().flatMap(date => {
    const old = getDay(before, date), now = getDay(after, date);
    const changes: BoxChange[] = [];
    if (old.slots.length !== now.slots.length) changes.push({ kind: 'resized', date });
    if (now.slots.some((id, place) => id !== null && old.slots.includes(id) && old.slots[place] !== id)) changes.push({ kind: 'arranged', date });
    if (date === after.day.date && old.closed !== now.closed) changes.push({ kind: now.closed ? 'closed' : 'resumed', date });
    return changes;
  });
}

function compareNotes(before: Idea[], after: Idea[]): NoteChange[] {
  return [
    ...after.flatMap((note): NoteChange[] => {
      const old = before.find(i => i.id === note.id);
      if (!old) return [{ kind: 'noteAdded', id: note.id, title: note.title }];
      const same = old.title === note.title && (old.body ?? '') === (note.body ?? '') && (old.topic ?? '') === (note.topic ?? '');
      return same ? [] : [{ kind: 'noteEdited', id: note.id, title: note.title }];
    }),
    ...before.filter(old => !after.some(i => i.id === old.id)).map((old): NoteChange => ({ kind: 'noteRemoved', id: old.id, title: old.title })),
  ];
}

/** Every accomplishment on record, by its task. */
const accomplished = (doc: MacaronDocument) => new Map(collectionDays(doc).flatMap(day => day.completions.map(c => [c.taskId, { title: c.title, date: day.date }] as const)));

/**
 * What changed between two versions of the document, as a person would see it
 * on the page. It looks only at the two documents, so it says what did change,
 * not what some action was meant to do. The start of a new day is not a
 * change: `before` is first moved to the date of `after`.
 */
export function compareDocuments(before: MacaronDocument, after: MacaronDocument): Change[] {
  if (before.day.date < after.day.date) before = rollDay(before, after.day.date);
  const changes: Change[] = [];
  const oldTasks = new Map(before.tasks.map(t => [t.id, t]));
  const newTasks = new Map(after.tasks.map(t => [t.id, t]));
  const wasDone = accomplished(before), isDone = accomplished(after);
  for (const task of after.tasks) {
    const old = oldTasks.get(task.id);
    if (!old) changes.push({ kind: 'added', id: task.id, title: task.title });
    const done = isDone.get(task.id);
    if (done && done.date !== wasDone.get(task.id)?.date) changes.push({ kind: 'completed', id: task.id, title: task.title, date: done.date });
    if (!done && wasDone.has(task.id)) changes.push({ kind: 'reopened', id: task.id, title: task.title });
    if (old) changes.push(...compareTask(before, after, old, task));
    else {
      const place = task.done ? undefined : placement(after, task);
      if (place) changes.push({ ...place, id: task.id, title: task.title });
    }
    const steps = (tasks: Task[]) => tasks.filter(t => t.parentId === task.id).map(t => t.id);
    if (reordered(steps(before.tasks), steps(after.tasks))) changes.push({ kind: 'stepsArranged', id: task.id, title: task.title });
  }
  for (const task of before.tasks) if (!newTasks.has(task.id)) changes.push({ kind: 'removed', id: task.id, title: task.title });
  // A record can outlive its task, and then only the record is left to lose.
  for (const [id, { title }] of wasDone) if (!isDone.has(id) && !newTasks.has(id) && !oldTasks.has(id)) changes.push({ kind: 'removed', id, title });
  changes.push(...compareBoxes(before, after));
  const names = new Set([...Object.keys(before.categories ?? {}), ...Object.keys(after.categories ?? {})]);
  for (const name of names) if (before.categories?.[name] !== after.categories?.[name]) changes.push({ kind: 'category', name });
  return [...changes, ...compareNotes(before.ideas, after.ideas)];
}

/** Changes of one group about the same thing replace each other; the later one holds. */
const GROUPS: Partial<Record<Change['kind'], string>> = {
  completed: 'done', reopened: 'done', started: 'start', notStarted: 'start',
  planned: 'place', bite: 'place', returned: 'place', closed: 'day', resumed: 'day',
};
/** The second of each pair takes the first back, which leaves nothing to tell. */
const OPPOSITES: Partial<Record<Change['kind'], Change['kind']>> = { completed: 'reopened', reopened: 'completed', started: 'notStarted', notStarted: 'started', closed: 'resumed', resumed: 'closed' };
const about = (change: Change) => 'id' in change ? change.id : 'name' in change ? change.name : change.date;
const group = (change: Change) => GROUPS[change.kind] ?? change.kind;

/** Adds later changes to a list that has not been looked at yet, so each thing is told once, as it ended up. */
export function addChanges(list: Change[], later: Change[]): Change[] {
  let result = list;
  for (const change of later) {
    const same = (c: Change) => about(c) === about(change) && 'id' in c === 'id' in change;
    const added = result.some(c => same(c) && (c.kind === 'added' || c.kind === 'noteAdded'));
    if (change.kind === 'removed' || change.kind === 'noteRemoved') {
      result = result.filter(c => !same(c));
      if (!added) result = [...result, change];
      continue;
    }
    // Every line about a task uses its latest title.
    if ('id' in change) result = result.map(c => same(c) && 'title' in c ? { ...c, title: change.title } : c);
    // Filling in something new is part of adding it.
    if (added && (change.kind === 'renamed' || change.kind === 'edited' || change.kind === 'noteEdited')) continue;
    const earlier = result.find(c => same(c) && group(c) === group(change));
    if (!earlier) { result = [...result, change]; continue; }
    const merged = earlier.kind === 'renamed' && change.kind === 'renamed' ? { ...change, was: earlier.was }
      : earlier.kind === 'edited' && change.kind === 'edited' ? { ...change, fields: [...new Set([...earlier.fields, ...change.fields])] } : change;
    const undone = OPPOSITES[change.kind] === earlier.kind || merged.kind === 'renamed' && merged.was === merged.title;
    result = undone ? result.filter(c => c !== earlier) : result.map(c => c === earlier ? merged : c);
  }
  return result;
}
