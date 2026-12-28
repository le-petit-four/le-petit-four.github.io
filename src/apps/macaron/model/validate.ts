import { FLAVOURS, migrateDocument, type Day, type MacaronDocument, type StoredDocument, type Task } from './day';

/** The right shape and types. A document can pass and still not be sound: see `readDocument`. */
export function isDocument(value: unknown): value is StoredDocument {
  if (!value || typeof value !== 'object') return false;
  const doc = value as StoredDocument;
  const validTask = (t: Task) => t && typeof t.id === 'string' && typeof t.title === 'string' &&
      typeof t.done === 'boolean' && (t.parentId === undefined || typeof t.parentId === 'string') &&
      (t.flavour === undefined || FLAVOURS.includes(t.flavour)) &&
      (t.notes === undefined || typeof t.notes === 'string') &&
      (t.dueDate === undefined || typeof t.dueDate === 'string') &&
      (t.project === undefined || typeof t.project === 'string') && (t.category === undefined || typeof t.category === 'string') && (t.started === undefined || typeof t.started === 'boolean') &&
      (t.firstStep === undefined || typeof t.firstStep === 'string') &&
      (t.plannedDate === undefined || typeof t.plannedDate === 'string') &&
      (t.difficulty === undefined || ['Light', 'Medium', 'Demanding'].includes(t.difficulty)) &&
      (t.estimateMinutes === undefined || (Number.isFinite(t.estimateMinutes) && t.estimateMinutes > 0));
  const validDay = (day: StoredDocument['day']) =>
    day && typeof day.date === 'string' && typeof day.closed === 'boolean' &&
    (day.snapshot === undefined || Array.isArray(day.snapshot) && day.snapshot.every(validTask)) &&
    Array.isArray(day.slots) && day.slots.every(id => id === null || typeof id === 'string') &&
    (doc.version === 1 || ('other' in day && Array.isArray(day.other) && day.other.every(id => typeof id === 'string'))) &&
    Array.isArray(day.completions) && day.completions.every(c =>
      c && typeof c.id === 'string' && typeof c.taskId === 'string' &&
      typeof c.title === 'string' && typeof c.planned === 'boolean' &&
      (c.area === undefined || ['focus', 'other', 'unplanned'].includes(c.area)) &&
      (c.place === undefined || Number.isInteger(c.place)) && (c.flavour === undefined || FLAVOURS.includes(c.flavour)) &&
      (c.startedParent === undefined || typeof c.startedParent === 'boolean'));
  return (doc.version === 1 || (doc.version === 2 && Array.isArray(doc.ideas) && doc.ideas.every(i => i && typeof i.id === 'string' && typeof i.title === 'string' && (i.taskId === undefined || typeof i.taskId === 'string') && (i.body === undefined || typeof i.body === 'string') && (i.topic === undefined || typeof i.topic === 'string')))) && Array.isArray(doc.tasks) &&
    doc.tasks.every(validTask) &&
    validDay(doc.day) && Array.isArray(doc.collection) && doc.collection.every(validDay) &&
    (doc.lastFlavour === undefined || FLAVOURS.includes(doc.lastFlavour)) &&
    (doc.version === 1 || ((doc.plans === undefined || Array.isArray(doc.plans) && doc.plans.every(validDay)) &&
      (doc.categories === undefined || !!doc.categories && typeof doc.categories === 'object' && !Array.isArray(doc.categories) && Object.values(doc.categories).every(f => FLAVOURS.includes(f)))));
}

/** A real calendar date written `YYYY-MM-DD`. */
export function isDate(value: string): boolean {
  const parts = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value);
  if (!parts) return false;
  const date = new Date(Number(parts[1]), Number(parts[2]) - 1, Number(parts[3]));
  return date.getFullYear() === Number(parts[1]) && date.getMonth() === Number(parts[2]) - 1 && date.getDate() === Number(parts[3]);
}

/** A cleared date is stored as an empty string. */
const badDate = (date: string | undefined) => !!date && !isDate(date);

/** The task is one of a ring of tasks that are each other's steps. */
function inCycle(tasks: Task[], task: Task): boolean {
  const seen = new Set<string>();
  for (let current: Task | undefined = task; current?.parentId && !seen.has(current.id);) {
    seen.add(current.id);
    if (current.parentId === task.id) return true;
    const parentId: string = current.parentId;
    current = tasks.find(t => t.id === parentId);
  }
  return false;
}

const days = (doc: MacaronDocument): Day[] => [doc.day, ...doc.collection, ...(doc.plans ?? [])];

/** Nothing in the document can break the page: its dates are real, its task ids unique, its steps a tree. */
function isSound(doc: MacaronDocument): boolean {
  const tasks = [...doc.tasks, ...days(doc).flatMap(day => day.snapshot ?? [])];
  return days(doc).every(day => isDate(day.date)) &&
    tasks.every(t => !badDate(t.dueDate) && !badDate(t.plannedDate)) &&
    new Set(doc.tasks.map(t => t.id)).size === doc.tasks.length &&
    !doc.tasks.some(t => inCycle(doc.tasks, t));
}

/**
 * The repairs that lose nothing a person could use: a date that is not a date
 * is removed, and the tasks of a ring of steps become main tasks. Anything
 * else (a day without a date, two tasks with one id) is left for the person.
 */
function repairDocument(doc: MacaronDocument): MacaronDocument {
  const fixDates = (task: Task): Task => {
    if (!badDate(task.dueDate) && !badDate(task.plannedDate)) return task;
    const { dueDate, plannedDate, ...rest } = task;
    return { ...rest, ...(badDate(dueDate) || dueDate === undefined ? {} : { dueDate }), ...(badDate(plannedDate) || plannedDate === undefined ? {} : { plannedDate }) };
  };
  const fixDay = (day: Day): Day => day.snapshot ? { ...day, snapshot: day.snapshot.map(fixDates) } : day;
  return {
    ...doc,
    tasks: doc.tasks.map(task => {
      const { parentId: _parentId, ...main } = task;
      return fixDates(inCycle(doc.tasks, task) ? main : task);
    }),
    day: fixDay(doc.day),
    collection: doc.collection.map(fixDay),
    ...(doc.plans ? { plans: doc.plans.map(fixDay) } : {}),
  };
}

/**
 * The one way in for a document from storage, a backup file or, later, another
 * device: checked, migrated, checked again as the current version, and
 * repaired where that is safe. Null when it cannot be used. A sound document
 * of the current version is returned as the same object.
 */
export function readDocument(value: unknown): { doc: MacaronDocument; repaired: boolean } | null {
  if (!isDocument(value)) return null;
  const doc = migrateDocument(value);
  // An old document can hold fields its version was never checked for.
  if (doc !== value && !isDocument(doc)) return null;
  if (isSound(doc)) return { doc, repaired: false };
  const repaired = repairDocument(doc);
  return isSound(repaired) ? { doc: repaired, repaired: true } : null;
}
