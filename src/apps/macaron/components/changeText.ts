import type { Change, ChangedField } from '../model/compare';
import { shortDate } from './calendarDates';
import { taskTitle } from './taskTitle';
import type { MacaronMessages } from '../messages';
import { LANGUAGE_TAGS, type Locale } from '../../../shared/i18n/locale';

/** The details by the names the editor gives them: "Title, Notes, and Project". */
export function fieldNames(fields: ChangedField[], m: MacaronMessages, locale: Locale): string {
  const names: Record<ChangedField, string> = {
    title: m.editor.title, notes: m.editor.notes, dueDate: m.editor.dueDate, plannedDate: m.editor.workOn, project: m.editor.project,
    category: m.editor.category, firstStep: m.editor.hint, difficulty: m.difficulty, estimate: m.editor.estimate, flavour: m.flavour, parent: m.updates.mainTask,
  };
  return new Intl.ListFormat(LANGUAGE_TAGS[locale]).format(fields.map(field => names[field]));
}

/** One change as a sentence of the notice's list. */
export function changeText(change: Change, m: MacaronMessages, locale: Locale): string {
  const u = m.updates;
  switch (change.kind) {
    case 'completed': case 'planned': case 'bite': return u[change.kind](taskTitle(change.title), shortDate(change.date, locale));
    case 'renamed': return u.renamed(taskTitle(change.was), taskTitle(change.title));
    case 'edited': return u.edited(taskTitle(change.title), fieldNames(change.fields, m, locale));
    case 'arranged': case 'resized': case 'closed': case 'resumed': return u[change.kind](shortDate(change.date, locale));
    case 'category': return u.category(change.name);
    case 'noteAdded': case 'noteEdited': case 'noteRemoved': return u[change.kind](change.title || m.ideas.untitled);
    default: return u[change.kind](taskTitle(change.title));
  }
}
