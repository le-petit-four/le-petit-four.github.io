export const FLAVOURS = ['framboise', 'pistache', 'lavande', 'citron', 'myrtille', 'chocolat'] as const;
export type Flavour = typeof FLAVOURS[number];
export interface Idea { id: string; title: string; body?: string; topic?: string; taskId?: string }

export interface Task {
  id: string;
  title: string;
  parentId?: string;
  notes?: string;
  dueDate?: string;
  estimateMinutes?: number;
  project?: string;
  difficulty?: 'Light' | 'Medium' | 'Demanding';
  firstStep?: string;
  plannedDate?: string;
  category?: string;
  flavour?: Flavour;
  started?: boolean;
  done: boolean;
}

export interface Completion {
  id: string;
  taskId: string;
  title: string;
  planned: boolean;
  area?: 'focus' | 'other' | 'unplanned';
  place?: number;
  flavour?: Flavour;
  category?: string;
  /** This step's completion is what marked its parent started; undo reverses it. */
  startedParent?: boolean;
}

export interface Day {
  date: string;
  slots: (string | null)[];
  other: string[];
  completions: Completion[];
  closed: boolean;
  snapshot?: Task[];
}

export interface MacaronDocument {
  version: 2;
  tasks: Task[];
  day: Day;
  collection: Day[];
  ideas: Idea[];
  categories?: Record<string, Flavour>;
  lastFlavour?: Flavour;
  plans?: Day[];
}

export type LegacyDocument = Omit<MacaronDocument, 'version' | 'day' | 'collection' | 'ideas'> & {
  version: 1;
  day: Omit<Day, 'other'>;
  collection: Omit<Day, 'other'>[];
};
export type StoredDocument = LegacyDocument | MacaronDocument;

export function migrateDocument(doc: StoredDocument): MacaronDocument {
  if (doc.version === 2) return doc;
  function migrateDay(day: LegacyDocument['day']): Day {
    return { ...day, other: [], completions: day.completions.map(c => ({
      ...c, area: c.planned ? 'focus' : 'unplanned',
      ...(c.planned ? { place: day.slots.indexOf(c.taskId) } : {}),
    })) };
  }
  return { ...doc, version: 2, day: migrateDay(doc.day), collection: doc.collection.map(migrateDay), ideas: [] };
}

export function localDate(now = new Date()): string {
  const month = String(now.getMonth() + 1).padStart(2, '0');
  const date = String(now.getDate()).padStart(2, '0');
  return `${now.getFullYear()}-${month}-${date}`;
}

function newDay(date: string, capacity = 3): Day {
  return { date, slots: Array<string | null>(capacity).fill(null), other: [], completions: [], closed: false };
}

export function emptyDocument(date: string): MacaronDocument {
  return { version: 2, tasks: [], day: newDay(date), collection: [], ideas: [] };
}

/** A box as the collection keeps it, with a copy of its placed tasks. */
function archive(doc: MacaronDocument, day: Day): Day {
  return { ...day, closed: true, snapshot: doc.tasks.filter(t => day.slots.includes(t.id) || day.other.includes(t.id)).map(t => ({ ...t, flavour: taskFlavour(doc,t) })) };
}

function closeDay(doc: MacaronDocument): MacaronDocument {
  if (doc.day.closed) return doc;
  const closed = archive(doc, doc.day);
  return {
    ...doc,
    day: closed,
    collection: [...doc.collection.filter(box => box.date !== closed.date), closed],
  };
}

/** Makes a closed box live again: drops places that no longer hold a valid
 * task and adds unfinished tasks planned for its date. Completed tasks stay
 * where they were; legacy tasks without a planned date stay too. */
function resumeDay(day: Day, tasks: Task[]): Day {
  const { snapshot: _snapshot, ...live } = day;
  const completedHere = new Set(day.completions.map(c => c.taskId));
  const valid = (id: string) => completedHere.has(id) || tasks.some(t =>
    t.id === id && !t.done && (t.plannedDate === day.date ||
      (!t.plannedDate && !day.snapshot?.find(old => old.id === id)?.plannedDate)));
  const slots = day.slots.map(id => id !== null && valid(id) ? id : null);
  const other = day.other.filter(valid);
  const missing = tasks.filter(t => !t.done && t.plannedDate === day.date && !slots.includes(t.id) && !other.includes(t.id)).map(t => t.id);
  return { ...live, closed: false, slots, other: [...other, ...missing] };
}

export function rollDay(doc: MacaronDocument, date: string): MacaronDocument {
  if (doc.day.date === date) return doc;
  const closed = closeDay(doc);
  const plans = doc.plans?.filter(p => p.date > date);
  // The clock can go backwards (travel, correction): resume an archived box rather than replace it.
  const archived = closed.collection.find(box => box.date === date);
  if (archived) return { ...closed, day: resumeDay(archived, doc.tasks), collection: closed.collection.filter(box => box.date !== date), plans };
  const day = date > doc.day.date ? getDay(doc, date) : newDay(date, doc.day.slots.length);
  return { ...closed, day: { ...day, closed: false, completions: [] }, plans };
}

/** The stored name of a category that reads the same as `name`, ignoring case
 * and outer spaces, so "work" never becomes a second "Work". */
export function findCategory(categories: Record<string, Flavour> | undefined, name: string): string | undefined {
  const wanted = name.trim();
  if (!wanted || !categories) return undefined;
  if (Object.hasOwn(categories, wanted)) return wanted;
  return Object.keys(categories).find(c => c.toLowerCase() === wanted.toLowerCase());
}

/** The task a step belongs to, however deep, or the task itself. Stops at a
 * cycle of parent links, which only a damaged backup can hold. */
export function mainTask(tasks: Task[], task: Task): Task {
  const seen = new Set([task.id]);
  for (;;) {
    const parent = task.parentId ? tasks.find(t => t.id === task.parentId) : undefined;
    if (!parent || seen.has(parent.id)) return task;
    seen.add(parent.id);
    task = parent;
  }
}

/** A step always has the color of its main task. */
export function taskFlavour(doc: MacaronDocument, anyTask: Task): Flavour {
  const task = mainTask(doc.tasks, anyTask);
  const flavour = task.category && doc.categories && Object.hasOwn(doc.categories, task.category) ? doc.categories[task.category] : undefined;
  return flavour && FLAVOURS.includes(flavour) ? flavour : task.flavour ?? 'framboise';
}

/** The color the task shows today: a main task finished today keeps the one it
 * was recorded with, and its steps match it. */
function shownFlavour(doc: MacaronDocument, task: Task): Flavour {
  const main = mainTask(doc.tasks, task);
  return doc.day.completions.find(c => c.taskId === main.id)?.flavour ?? taskFlavour(doc, main);
}

/** Steps recorded today follow a color change of their main task until the day is closed. */
function matchSteps(doc: MacaronDocument): MacaronDocument {
  if (doc.day.closed) return doc;
  return { ...doc, day: { ...doc.day, completions: doc.day.completions.map(c => {
    const step = doc.tasks.find(t => t.id === c.taskId && t.parentId);
    return step ? { ...c, flavour: shownFlavour(doc, step) } : c;
  }) } };
}

/** Sample at the dispatch boundary; the reducer stays deterministic. */
export function chooseNewFlavour(doc: MacaronDocument, sample: number): Flavour {
  const lastTask = doc.tasks.findLast(t => !t.parentId);
  const last = lastTask ? taskFlavour(doc,lastTask) : doc.lastFlavour;
  const choices = FLAVOURS.filter(f => f !== last);
  return choices[Math.min(choices.length - 1, Math.max(0, Math.floor(sample * choices.length)))];
}

/** Collection is a projection of the live box plus archived days, not a second
 * copy of today's progress. Always prefer the current day over an archived
 * entry with the same date (including closed/reopened days and old backups). */
export function collectionDays(doc: MacaronDocument): Day[] {
  const byDate = new Map(doc.collection.map(box => [box.date, box]));
  byDate.set(doc.day.date, doc.day);
  return [...byDate.values()].sort((a,b)=>b.date.localeCompare(a.date));
}

/**
 * The record of a date this device has not reached: the document was used
 * where that date had come (another time zone), or the clock went back. It
 * becomes that day's box again when the date arrives.
 */
export function aheadRecord(doc: MacaronDocument, date: string): Day | undefined {
  return date > doc.day.date ? doc.collection.find(box => box.date === date) : undefined;
}

/** Keeps a changed future box where it lives: with its record if it has one, else with the plans. */
function keepFuture(doc: MacaronDocument, day: Day): Pick<MacaronDocument, 'collection' | 'plans'> {
  return aheadRecord(doc, day.date)
    ? { collection: doc.collection.map(box => box.date === day.date ? archive(doc, day) : box), plans: doc.plans }
    : { collection: doc.collection, plans: [...(doc.plans ?? []).filter(p => p.date !== day.date), day] };
}

export function getDay(doc: MacaronDocument, date: string): Day {
  if (date === doc.day.date) return doc.day;
  if (date < doc.day.date) return doc.collection.find(d => d.date === date) ?? { ...newDay(date, doc.day.slots.length), closed: true };
  const record = aheadRecord(doc, date);
  if (record) return resumeDay(record, doc.tasks);
  const plan = doc.plans?.find(d => d.date === date) ?? newDay(date, doc.day.slots.length);
  const eligible = doc.tasks.filter(t => !t.done && t.plannedDate === date).map(t => t.id);
  const slots = plan.slots.map(id => id && eligible.includes(id) ? id : null);
  return { ...plan, slots, other: eligible.filter(id => !slots.includes(id)) };
}

export const MAX_PLACES = 30;

/** The size of a box with one more row of three. */
export function grownSize(size: number): number {
  return Math.min(MAX_PLACES, size + 3);
}

/**
 * Where a task dropped on the box ends up. `place` is the place under the
 * pointer, or null between places. A task already in the box only swaps. Any
 * other task takes that place if it is free, then the first free one, then
 * the first place of a new row (`slots.length`, which `plan` adds).
 */
export function landingPlace(day: Day, task: Task, place: number | null): number | undefined {
  if (day.closed) return undefined;
  const { slots } = day;
  if (slots.includes(task.id)) return place !== null && place < slots.length && slots[place] !== task.id ? place : undefined;
  if (task.done) return undefined;
  if (place !== null && (place < slots.length ? slots[place] === null : place < grownSize(slots.length))) return place;
  const free = slots.indexOf(null);
  if (free >= 0) return free;
  return slots.length < MAX_PLACES ? slots.length : undefined;
}

/**
 * The focus place a task recorded on a past day takes: the place it was
 * dropped on if that is empty, else the first empty one. A past box does not
 * grow, so a full one gives none and the task is recorded as unplanned.
 */
export function recordPlace(day: Day, place: number | null): number | undefined {
  if (place !== null && day.slots[place] === null) return place;
  const free = day.slots.indexOf(null);
  return free >= 0 ? free : undefined;
}

/**
 * Plans an open task for a date, as a drop on the Calendar does: in that
 * date's focus box (adding a row if it is full), or as a small bite once the
 * box is at its largest. Nothing for a past or closed date, or a task already
 * in its focus box.
 */
export function scheduleAction(doc: MacaronDocument, taskId: string, date: string): Action | undefined {
  const task = doc.tasks.find(t => t.id === taskId && !t.done);
  if (!task || date < doc.day.date) return undefined;
  const day = getDay(doc, date);
  if (day.closed || day.slots.includes(task.id)) return undefined;
  const slot = landingPlace(day, task, null);
  return { type: 'forDay', date, action: slot === undefined ? { type: 'other', id: task.id } : { type: 'plan', id: task.id, slot } };
}

/** Whether this task is a step of another one, which has its own pastry. */
export function isStep(doc: MacaronDocument, taskId: string): boolean {
  return doc.tasks.some(t => t.id === taskId && !!t.parentId);
}

export type PlanningAction =
  /** A slot just past the last one adds a row of three to the box first. */
  | { type: 'plan'; id: string; slot: number }
  | { type: 'return'; id: string }
  | { type: 'other'; id: string }
  | { type: 'capacity'; size: number }
  | { type: 'move'; from: number; to: number };

/** A correction to the record of another day. */
export type RecordAction =
  | { type: 'complete'; id: string; completionId: string }
  | { type: 'already'; id: string; completionId: string; title: string; flavour?: Flavour }
  | { type: 'undo'; completionId: string };

type EditAction = { type: 'edit'; id: string; title: string; notes?: string; dueDate?: string; estimateMinutes?: number | null; project?: string; difficulty?: Task['difficulty'] | ''; firstStep?: string; plannedDate?: string; category?: string; flavour?: Flavour };

export type Action =
  | { type: 'roll'; date: string }
  | { type: 'add'; id: string; title: string; flavour?: Flavour }
  | { type: 'recover'; task: Task; edits: EditAction }
  | { type: 'categoryFlavour'; category: string; flavour: Flavour }
  | { type: 'start'; id: string; started: boolean }
  | { type: 'step'; id: string; parentId: string; title: string }
  | { type: 'stepMove'; id: string; direction: -1 | 1 }
  | { type: 'ideaEdit'; id: string; title: string; body: string; topic: string }
  | { type: 'forDay'; date: string; action: PlanningAction }
  | EditAction
  | { type: 'delete'; id: string }
  | PlanningAction
  | { type: 'idea'; id: string; title: string }
  | { type: 'promoteIdea'; id: string; taskId: string; flavour?: Flavour; /** The task's title when the note has none. */ untitled?: string }
  | { type: 'removeIdea'; id: string }
  | RecordAction
  /** `place` puts an added accomplishment in an empty focus place of that day. */
  | { type: 'amend'; date: string; place?: number; action: RecordAction }
  | { type: 'reopen' }
  | { type: 'close' };

/** Takes back an accomplishment of a date this device has not reached. Nothing new can be done there yet. */
function amendAhead(doc: MacaronDocument, date: string, action: RecordAction): MacaronDocument {
  if (!aheadRecord(doc, date) || action.type !== 'undo') return doc;
  const ahead = getDay(doc, date);
  const updated = updateDocument({ ...doc, day: ahead }, action);
  if (updated.day === ahead) return doc;
  return { ...doc, tasks: updated.tasks, ...keepFuture({ ...doc, tasks: updated.tasks }, updated.day) };
}

/** Corrects a past day's record. The box stays closed and its plan stays as it was. */
function amendDay(doc: MacaronDocument, date: string, action: RecordAction, place?: number): MacaronDocument {
  if (date > doc.day.date) return amendAhead(doc, date, action);
  if (date === doc.day.date) return doc;
  const past = getDay(doc, date);
  const taskId = action.type === 'undo' ? past.completions.find(c => c.id === action.completionId)?.taskId : action.id;
  if (!taskId) return doc;
  const planned = past.snapshot?.find(t => t.id === taskId);
  // A task planned that day may have been deleted since: its record brings it back.
  const tasks = action.type === 'complete' && planned && !doc.tasks.some(t => t.id === taskId)
    ? [...doc.tasks, { ...planned, parentId: undefined, done: false }] : doc.tasks;
  const placed = place !== undefined && past.slots[place] === null && !past.slots.includes(taskId) && !past.other.includes(taskId);
  const open: Day = { ...past, closed: false, slots: placed ? past.slots.map((id, i) => i === place ? taskId : id) : past.slots };
  const updated = updateDocument({ ...doc, tasks, day: open }, action);
  if (updated.day === open) return doc;
  // Taking back an accomplishment that was not planned that day empties its place.
  const dropped = action.type === 'undo' && !planned;
  const keep = (id: string | null) => !(dropped && id === taskId);
  const amended: Day = { ...updated.day, closed: true,
    slots: open.slots.map(id => keep(id) ? id : null), other: open.other.filter(keep),
    ...(past.snapshot ? { snapshot: past.snapshot.map(t => t.id === taskId ? { ...t, done: action.type !== 'undo' } : t) } : {}) };
  const empty = !amended.completions.length && !amended.other.length && amended.slots.every(id => id === null);
  // Done earlier, so it no longer waits in today's box.
  const day = action.type === 'complete' && !doc.day.closed
    ? { ...doc.day, slots: doc.day.slots.map(id => id === taskId ? null : id), other: doc.day.other.filter(id => id !== taskId) } : doc.day;
  return { ...updated, day, collection: [...doc.collection.filter(box => box.date !== date), ...(empty ? [] : [amended])] };
}

export function updateDocument(doc: MacaronDocument, action: Action): MacaronDocument {
  const { day, tasks } = doc;
  switch (action.type) {
    case 'roll': return rollDay(doc, action.date);
    case 'close': return closeDay(doc);
    case 'reopen': return !day.closed ? doc : { ...doc, day: resumeDay(day, tasks), collection: doc.collection.filter(box => box.date !== day.date) };
    case 'forDay': {
      if (action.date < day.date) return doc;
      if (action.date === day.date) return updateDocument(doc, action.action);
      const future = getDay(doc, action.date);
      const updated = updateDocument({ ...doc, day: future }, action.action);
      if (updated.day === future) return doc;
      const validToday = (taskId: string | null) => taskId !== null && updated.tasks.some(t => t.id === taskId && (t.done || !t.plannedDate || t.plannedDate === day.date));
      const currentDay = day.closed ? day : { ...day, slots: day.slots.map(k => validToday(k) ? k : null), other: day.other.filter(validToday) };
      return { ...doc, tasks: updated.tasks, day: currentDay, ...keepFuture({ ...doc, tasks: updated.tasks }, updated.day) };
    }
    case 'amend': return amendDay(doc, action.date, action.action, action.place);
    case 'categoryFlavour': {
      const category = findCategory(doc.categories, action.category) ?? action.category.trim();
      if (!category || !FLAVOURS.includes(action.flavour)) return doc;
      return matchSteps({ ...doc, categories: { ...doc.categories, [category]: action.flavour } });
    }
    case 'start': {
      if (day.closed || !tasks.some(t => t.id === action.id && !t.done)) return doc;
      // An explicit choice now decides; undoing a step no longer resets it.
      const isStep = (taskId: string) => tasks.some(t => t.id === taskId && t.parentId === action.id);
      return { ...doc, tasks: tasks.map(t => t.id === action.id ? { ...t, started: action.started } : t),
        day: { ...day, completions: day.completions.map(c => c.startedParent && isStep(c.taskId) ? { ...c, startedParent: undefined } : c) } };
    }
    case 'step': {
      const parent = tasks.find(t => t.id === action.parentId && !t.done);
      if (!parent || !action.title.trim() || tasks.some(t => t.id === action.id)) return doc;
      return { ...doc, tasks: [...tasks, { id: action.id, title: action.title.trim(), parentId: parent.id, category: parent.category, flavour: taskFlavour(doc,parent), done: false }] };
    }
    case 'stepMove': {
      const from = tasks.findIndex(t=>t.id===action.id && t.parentId);
      if(from<0) return doc;
      const siblings=tasks.flatMap((t,i)=>t.parentId===tasks[from].parentId?[i]:[]);
      const to=siblings[siblings.indexOf(from)+action.direction];
      if(to===undefined) return doc;
      const reordered=[...tasks];
      [reordered[from],reordered[to]]=[reordered[to],reordered[from]];
      return {...doc,tasks:reordered};
    }
    case 'ideaEdit': {
      return { ...doc, ideas: doc.ideas.map(i => i.id === action.id ? { ...i, title: action.title, body: action.body, topic: action.topic } : i) };
    }
    case 'capacity': {
      if (day.closed || !Number.isInteger(action.size) || action.size < 3 || action.size > MAX_PLACES || day.slots.length === action.size) return doc;
      const overflow = day.slots.slice(action.size);
      // Don't move a recorded accomplishment out of its original focus place.
      if (overflow.some(id => tasks.some(t => t.id === id && t.done))) return doc;
      return { ...doc, day: { ...day, slots: Array.from({ length: action.size }, (_, i) => day.slots[i] ?? null), other: [...day.other, ...overflow.filter((id): id is string => id !== null)] } };
    }
    case 'other': {
      if (day.closed || day.other.includes(action.id) || !tasks.some(t => t.id === action.id && !t.done)) return doc;
      return { ...doc, tasks: tasks.map(t => t.id === action.id ? { ...t, plannedDate: day.date } : t), day: { ...day, slots: day.slots.map(id => id === action.id ? null : id), other: [...day.other, action.id] } };
    }
    case 'idea': {
      const title = action.title.trim();
      if (!title || doc.ideas.some(i => i.id === action.id)) return doc;
      return { ...doc, ideas: [...doc.ideas, { id: action.id, title }] };
    }
    case 'promoteIdea': {
      const idea = doc.ideas.find(i => i.id === action.id);
      if (!idea || idea.taskId || tasks.some(t => t.id === action.taskId)) return doc;
      const flavour = action.flavour ?? chooseNewFlavour(doc,0);
      return { ...doc, lastFlavour: flavour, ideas: doc.ideas.map(i => i.id === idea.id ? { ...i, taskId: action.taskId } : i), tasks: [...tasks, { id: action.taskId, title: idea.title.trim() || action.untitled || 'Untitled idea', notes: idea.body, flavour, done: false }] };
    }
    case 'removeIdea': return { ...doc, ideas: doc.ideas.filter(i => i.id !== action.id) };
    case 'move': {
      const { from, to } = action;
      if (day.closed || !Number.isInteger(from) || !Number.isInteger(to) || from < 0 || to < 0 || from >= day.slots.length || to >= day.slots.length || from === to) return doc;
      const slots = [...day.slots];
      [slots[from], slots[to]] = [slots[to], slots[from]];
      return { ...doc, day: { ...day, slots, completions: day.completions.map(c => slots.includes(c.taskId) ? { ...c, place: slots.indexOf(c.taskId) } : c) } };
    }
    case 'recover': {
      // Create one open, independent task. Never recreate a completion or a parent link.
      const { task, edits } = action;
      if (tasks.some(t => t.id === edits.id) || !edits.title.trim()) return doc;
      const { parentId: _parent, started: _started, plannedDate, ...original } = task;
      const copy = { ...original, id: edits.id, done: false };
      return updateDocument({ ...doc, tasks: [...tasks, copy] },
        { ...edits, plannedDate: edits.plannedDate ?? plannedDate });
    }
    case 'add': {
      const title = action.title.trim();
      if (!title || tasks.some(task => task.id === action.id)) return doc;
      const flavour = action.flavour ?? chooseNewFlavour(doc,0);
      return { ...doc, lastFlavour: flavour, tasks: [...tasks, { id: action.id, title, flavour, done: false }] };
    }
    case 'edit': {
      const title = action.title.trim();
      const existing = tasks.find(t => t.id === action.id);
      if (!title || !existing) return doc;
      const task: Task = {
        ...existing, title,
        ...(action.notes !== undefined ? { notes: action.notes.trim() } : {}),
        ...(action.dueDate !== undefined ? { dueDate: action.dueDate } : {}),
        ...(action.estimateMinutes !== undefined ? { estimateMinutes: action.estimateMinutes ?? undefined } : {}),
        ...(action.project !== undefined ? { project: action.project.trim() } : {}),
        ...(action.category !== undefined ? { category: findCategory(doc.categories, action.category) ?? action.category.trim() } : {}),
        ...(action.flavour !== undefined ? { flavour: action.flavour } : {}),
        ...(action.difficulty !== undefined ? { difficulty: action.difficulty || undefined } : {}),
        ...(action.firstStep !== undefined ? { firstStep: action.firstStep.trim() } : {}),
        ...(action.plannedDate !== undefined ? { plannedDate: action.plannedDate } : {}),
      };
      const categories = task.category && action.flavour ? { ...doc.categories, [task.category]: action.flavour } : doc.categories;
      const updateCompletionFlavour = action.flavour !== undefined || task.category !== existing.category;
      let nextDay = day;
      if (!day.closed) {
        nextDay = { ...day, completions: day.completions.map(c => c.taskId === task.id ? { ...c, title, ...(updateCompletionFlavour ? {flavour:taskFlavour({...doc,categories},task),category:task.category} : {}) } : c) };
        if (!task.done && action.plannedDate !== undefined && action.plannedDate !== existing.plannedDate) {
          if (action.plannedDate === day.date) {
            if (!day.slots.includes(task.id) && !day.other.includes(task.id)) nextDay.other = [...day.other, task.id];
          } else if (action.plannedDate || existing.plannedDate === day.date) {
            nextDay.slots = day.slots.map(id => id === task.id ? null : id);
            nextDay.other = day.other.filter(id => id !== task.id);
          }
        }
      }
      const edited = { ...doc, day: nextDay, categories, tasks: tasks.map(t => t.id === task.id ? task : t) };
      return updateCompletionFlavour ? matchSteps(edited) : edited;
    }
    case 'delete': {
      if (tasks.find(task => task.id === action.id)?.done) return doc;
      return {
        ...doc,
        ideas: doc.ideas.map(i => i.taskId === action.id ? { ...i, taskId: undefined } : i),
        tasks: tasks.filter(task => task.id !== action.id).map(task =>
          task.parentId === action.id ? { ...task, parentId: undefined, flavour: taskFlavour(doc, task) } : task),
        day: day.closed ? day : { ...day, slots: day.slots.map(id => id === action.id ? null : id), other: day.other.filter(id => id !== action.id) },
      };
    }
    case 'plan': {
      const size = action.slot < day.slots.length ? day.slots.length : grownSize(day.slots.length);
      if (day.closed || !Number.isInteger(action.slot) || action.slot < 0 ||
        action.slot >= size || (day.slots[action.slot] ?? null) !== null ||
        day.slots.includes(action.id) || !tasks.some(t => t.id === action.id && !t.done)) return doc;
      return { ...doc, tasks: tasks.map(t => t.id === action.id ? { ...t, plannedDate: day.date } : t), day: { ...day, slots: Array.from({ length: size }, (_, i) => i === action.slot ? action.id : day.slots[i] ?? null), other: day.other.filter(id => id !== action.id) } };
    }
    case 'return':
      if (day.closed || tasks.find(task => task.id === action.id)?.done) return doc;
      return { ...doc, tasks: tasks.map(t => t.id === action.id && t.plannedDate === day.date ? { ...t, plannedDate: undefined } : t), day: { ...day, slots: day.slots.map(id => id === action.id ? null : id), other: day.other.filter(id => id !== action.id) } };
    case 'complete':
    case 'already': {
      if (day.closed) return doc;
      const task = action.type === 'complete'
        ? tasks.find(t => t.id === action.id)
        : { id: action.id, title: action.title.trim(), done: false, flavour: action.flavour ?? chooseNewFlavour(doc,0) };
      if (!task || !task.title || task.done || day.completions.some(c => c.id === action.completionId) ||
        (action.type === 'already' && tasks.some(t => t.id === action.id))) return doc;
      const startsParent = tasks.some(t => 'parentId' in task && t.id === task.parentId && !t.done && !t.started);
      return {
        ...doc,
        ...(action.type === 'already' ? {lastFlavour: task.flavour} : {}),
        tasks: action.type === 'already'
          ? [...tasks, { ...task, done: true }]
          : tasks.map(t => t.id === task.id ? { ...t, done: true } : t.id === ('parentId' in task ? task.parentId : undefined) && !t.done ? { ...t, started: true } : t),
        day: { ...day, completions: [...day.completions, {
          id: action.completionId, taskId: task.id, title: task.title, flavour: shownFlavour(doc, task), category: 'category' in task ? task.category : undefined, planned: day.slots.includes(task.id) || day.other.includes(task.id),
          area: day.slots.includes(task.id) ? 'focus' : day.other.includes(task.id) ? 'other' : 'unplanned',
          ...(day.slots.includes(task.id) ? { place: day.slots.indexOf(task.id) } : {}),
          ...(startsParent ? { startedParent: true } : {}),
        }] },
      };
    }
    case 'undo': {
      if (day.closed) return doc;
      const completion = day.completions.find(c => c.id === action.completionId);
      if (!completion) return doc;
      let completions = day.completions.filter(c => c.id !== completion.id);
      let resetParent: string | undefined;
      const parentId = completion.startedParent ? tasks.find(t => t.id === completion.taskId)?.parentId : undefined;
      if (parentId) {
        const isDoneSibling = (taskId: string) => taskId !== completion.taskId && tasks.some(t => t.id === taskId && t.parentId === parentId && t.done);
        // Another finished step still justifies "started": hand the flag on so undoing it later resets the parent.
        const heir = completions.findLast(c => isDoneSibling(c.taskId));
        if (heir) completions = completions.map(c => c === heir ? { ...c, startedParent: true } : c);
        else if (!tasks.some(t => isDoneSibling(t.id))) resetParent = parentId;
      }
      // Its "Work on" date may have moved to another day while it was done: that day's box has it now.
      const plannedDate = tasks.find(t => t.id === completion.taskId)?.plannedDate;
      const moved = (taskId: string | null) => taskId === completion.taskId && !!plannedDate && plannedDate !== day.date;
      return matchSteps({
        ...doc,
        tasks: tasks.map(t => t.id === completion.taskId ? { ...t, done: false } : t.id === resetParent ? { ...t, started: false } : t),
        day: { ...day, completions, slots: day.slots.map(k => moved(k) ? null : k), other: day.other.filter(k => !moved(k)) },
      });
    }
  }
}
