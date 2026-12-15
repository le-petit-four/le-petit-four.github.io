import { useState } from 'react';
import { type Flavour, type Task } from '../model/day';
import { DatePicker } from './DatePicker';
import { FlavourPicker } from './FlavourPicker';
import { input, button, primary } from './controls';
import { draftFlavour, type EditorDraft, type Fields } from './editorDraft';

export type TaskDetails = Partial<Pick<Task, 'notes' | 'dueDate' | 'plannedDate' | 'project' | 'firstStep' | 'category'>> & {
  title: string; difficulty?: Task['difficulty'] | ''; estimateMinutes?: number | null; flavour?: Flavour;
};

function taskFields(task: Task): Fields {
  return {
    title: task.title, notes: task.notes ?? '', dueDate: task.dueDate ?? '', plannedDate: task.plannedDate ?? '',
    project: task.project ?? '', category: task.category ?? '', firstStep: task.firstStep ?? '',
    difficulty: task.difficulty ?? '', estimate: task.estimateMinutes?.toString() ?? '',
  };
}

export function TaskEditor({ task, categories, savedFlavour, draft, onDraft, onSave, onCancel }: {
  task: Task; categories: Record<string, Flavour>; savedFlavour: Flavour; draft?: EditorDraft;
  onDraft: (draft: EditorDraft) => void; onSave: (details: TaskDetails) => void; onCancel: () => void;
}) {
  const [changes, setChanges] = useState<EditorDraft>(() => draft ?? {});
  const current = taskFields(task);
  const fields: Fields = { ...current, ...changes };
  const { title, notes, dueDate, plannedDate, project, category, firstStep, difficulty, estimate } = fields;
  const flavour = draftFlavour(task, changes, categories, savedFlavour);
  function change(patch: EditorDraft) {
    const next = { ...changes, ...patch };
    setChanges(next);
    onDraft(next);
  }
  function changeCategory(value: string) {
    const known = Object.hasOwn(categories, value.trim());
    change({ category: value, ...(known ? { flavour: categories[value.trim()], flavourTouched: false } : {}) });
  }
  const adjust = (delta: number) => {
    const next = Math.max(0, (Number(estimate) || 0) + delta);
    change({ estimate: next ? String(next) : '' });
  };
  function submit() {
    if (!title.trim()) return;
    const changed = <K extends keyof Fields>(key: K) => key in changes && fields[key] !== current[key];
    const details: TaskDetails = { title: title.trim() };
    if (changed('notes')) details.notes = notes;
    if (changed('dueDate')) details.dueDate = dueDate;
    if (changed('plannedDate')) details.plannedDate = plannedDate;
    if (changed('project')) details.project = project;
    if (changed('category')) details.category = category;
    if (changed('firstStep')) details.firstStep = firstStep;
    if (changed('difficulty')) details.difficulty = difficulty;
    if (changed('estimate')) details.estimateMinutes = estimate && Number(estimate) > 0 ? Number(estimate) : null;
    // An unrelated title/date edit must not overwrite a shared colour changed elsewhere.
    const categoryName = category.trim();
    const categoryChanged = categoryName !== (task.category ?? '');
    const persistFlavour = changes.flavourTouched || categoryChanged && (!categoryName || !Object.hasOwn(categories, categoryName));
    if (persistFlavour) details.flavour = flavour;
    onSave(details);
  }
  return <form aria-label="Edit macaron metadata" className="space-y-3" onSubmit={e => { e.preventDefault(); submit(); }}>
    <label className="block text-xs font-medium">Title
      <input className={input + ' mt-1 w-full text-sm'} value={title} maxLength={500}
        onChange={e => change({ title: e.target.value })} required/>
    </label>
    <label className="block text-xs font-medium">Starting hint
      <input className={input + ' mt-1 w-full text-sm'} value={firstStep}
        onChange={e => change({ firstStep: e.target.value })} placeholder="What would make starting easier?"/>
    </label>
    <label className="block text-xs font-medium">Notes
      <textarea className={input + ' mt-1 min-h-20 w-full text-sm'} value={notes}
        onChange={e => change({ notes: e.target.value })} placeholder="Keep details nearby"/>
    </label>
    <div className="grid grid-cols-2 gap-2">
      <label className="min-w-0 text-xs font-medium">Project
        <input className={input + ' mt-1 w-full text-sm'} value={project}
          onChange={e => change({ project: e.target.value })} placeholder="Optional"/>
      </label>
      <label className="min-w-0 text-xs font-medium">Category
        <input list="macaron-categories" className={input + ' mt-1 w-full text-sm'} value={category}
          onChange={e => changeCategory(e.target.value)} placeholder="Optional"/>
        <datalist id="macaron-categories">{Object.keys(categories).map(c => <option key={c} value={c}/>)}</datalist>
      </label>
      <div className="col-span-2 min-w-0 text-xs font-medium">
        Flavour <span className="text-text-secondary font-normal">
          {category.trim() ? '(shared category colour)' : '(individual colour)'}
        </span>
        <div className="mt-1">
          <FlavourPicker value={flavour} onChange={value => change({ flavour: value, flavourTouched: true })}/>
        </div>
      </div>
      <div className="col-span-2 text-xs font-medium">Difficulty
        <div role="group" aria-label="Difficulty" className="mt-1 flex flex-wrap gap-1">
          {(['', 'Light', 'Medium', 'Demanding'] as const).map(d =>
            <button type="button" key={d} aria-pressed={difficulty === d} onClick={() => change({ difficulty: d })}
              className={button + (difficulty === d ? ' border-primary bg-primary/10 text-primary' : '')}>
              {d || 'Not set'}
            </button>)}
        </div>
      </div>
      <div className="col-span-2 min-w-0 text-xs font-medium">Due date
        <div className="mt-1">
          <DatePicker label="Due date" value={dueDate} onChange={value => change({ dueDate: value })} clearable inline/>
        </div>
      </div>
      <div className="col-span-2 min-w-0 text-xs font-medium">Work on
        <div className="mt-1">
          <DatePicker label="Work on" value={plannedDate} onChange={value => change({ plannedDate: value })} clearable inline/>
        </div>
      </div>
      <div className="col-span-2 text-xs font-medium">
        <label>Estimated minutes
          <input type="text" inputMode="numeric" pattern="[0-9]*" className={input + ' mt-1 w-full text-sm'} value={estimate}
            onChange={e => change({ estimate: e.target.value.replace(/\D/g, '').slice(0, 6) })} placeholder="Optional"/>
        </label>
        <div className="mt-1 grid grid-cols-4 gap-1">
          {[-30, -5, 5, 30].map(n =>
            <button key={n} type="button" aria-label={(n < 0 ? 'Subtract ' : 'Add ') + Math.abs(n) + ' minutes'}
              disabled={n < 0 && !Number(estimate)} className={button + ' px-1'} onClick={() => adjust(n)}>
              {n > 0 ? '+' + n : n}
            </button>)}
        </div>
      </div>
    </div>
    <div className="flex gap-2">
      <button type="submit" className={primary} disabled={!title.trim()}>Save</button>
      <button type="button" className={button} onClick={onCancel}>Cancel</button>
    </div>
  </form>;
}
