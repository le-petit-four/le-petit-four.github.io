import { useState } from 'react';
import { findCategory, type Flavour, type Task } from '../model/day';
import { DatePicker } from './DatePicker';
import { FlavourPicker } from './FlavourPicker';
import { input, button, primary } from './controls';
import { draftFlavour, pickedFlavour, taskFields, type EditorDraft, type Fields } from './editorDraft';
import { useMessages } from '../messages';

export type TaskDetails = Partial<Pick<Task, 'notes' | 'dueDate' | 'plannedDate' | 'project' | 'firstStep' | 'category'>> & {
  title: string; difficulty?: Task['difficulty'] | ''; estimateMinutes?: number | null; flavour?: Flavour;
};

export function TaskEditor({ task, categories, savedFlavour, draft, onDraft, onSave, onCancel }: {
  task: Task; categories: Record<string, Flavour>; savedFlavour: Flavour; draft?: EditorDraft;
  onDraft: (draft: EditorDraft) => void; onSave: (details: TaskDetails) => void; onCancel: () => void;
}) {
  const m = useMessages();
  const [changes, setChanges] = useState<EditorDraft>(() => draft ?? {});
  const current = taskFields(task);
  const fields: Fields = { ...current, ...changes };
  const { title, notes, dueDate, plannedDate, project, category, firstStep, difficulty, estimate } = fields;
  const flavour = draftFlavour(task, changes, categories, savedFlavour);
  const knownCategory = findCategory(categories, category);
  function change(patch: EditorDraft) {
    const next = { ...changes, ...patch };
    setChanges(next);
    onDraft(next);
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
    // An unrelated title/date edit must not overwrite a shared color changed elsewhere.
    const categoryName = category.trim();
    const categoryChanged = categoryName !== (task.category ?? '');
    const persistFlavour = pickedFlavour(task, changes, categories) || categoryChanged && knownCategory === undefined;
    if (persistFlavour) details.flavour = flavour;
    onSave(details);
  }
  return <form aria-label={m.editor.label} className="space-y-3" onSubmit={e => { e.preventDefault(); submit(); }}>
    <label className="block text-xs font-medium">{m.editor.title}
      <input className={input + ' mt-1 w-full text-sm'} value={title} maxLength={500}
        onChange={e => change({ title: e.target.value })} required/>
    </label>
    <label className="block text-xs font-medium">{m.editor.hint}
      <input className={input + ' mt-1 w-full text-sm'} value={firstStep}
        onChange={e => change({ firstStep: e.target.value })} placeholder={m.editor.hintPlaceholder}/>
    </label>
    <label className="block text-xs font-medium">{m.editor.notes}
      <textarea className={input + ' mt-1 min-h-20 w-full text-sm'} value={notes}
        onChange={e => change({ notes: e.target.value })} placeholder={m.editor.notesPlaceholder}/>
    </label>
    <div className="grid grid-cols-2 gap-2">
      <label className="min-w-0 text-xs font-medium">{m.editor.project}
        <input className={input + ' mt-1 w-full text-sm'} value={project}
          onChange={e => change({ project: e.target.value })} placeholder={m.editor.optional}/>
      </label>
      <label className="min-w-0 text-xs font-medium">{m.editor.category}
        <input list="macaron-categories" className={input + ' mt-1 w-full text-sm'} value={category}
          onChange={e => change({ category: e.target.value })} placeholder={m.editor.optional}/>
        <datalist id="macaron-categories">{Object.keys(categories).map(c => <option key={c} value={c}/>)}</datalist>
      </label>
      <div className="col-span-2 min-w-0 text-xs font-medium">
        {m.flavour} <span className="text-text-secondary font-normal">
          · {task.parentId ? m.editor.flavourOfMain : knownCategory !== undefined ? m.editor.flavourShared(knownCategory)
            : category.trim() ? m.editor.flavourNew(category.trim()) : m.editor.flavourOwn}
        </span>
        {!task.parentId && <div className="mt-1">
          <FlavourPicker value={flavour} onChange={value => change({ flavour: value, flavourCategory: knownCategory })}/>
        </div>}
      </div>
      <div className="col-span-2 text-xs font-medium">{m.difficulty}
        <div role="group" aria-label={m.difficulty} className="mt-1 flex flex-wrap gap-1">
          {(['', 'Light', 'Medium', 'Demanding'] as const).map(d =>
            <button type="button" key={d} aria-pressed={difficulty === d} onClick={() => change({ difficulty: d })}
              className={button + (difficulty === d ? ' border-primary bg-primary/10 text-primary' : '')}>
              {m.difficulties[d || 'none']}
            </button>)}
        </div>
      </div>
      <div className="col-span-2 min-w-0 text-xs font-medium">{m.editor.dueDate}
        <div className="mt-1">
          <DatePicker label={m.editor.dueDate} value={dueDate} onChange={value => change({ dueDate: value })} clearable inline/>
        </div>
      </div>
      <div className="col-span-2 min-w-0 text-xs font-medium">{m.editor.workOn}
        <div className="mt-1">
          <DatePicker label={m.editor.workOn} value={plannedDate} onChange={value => change({ plannedDate: value })} clearable inline/>
        </div>
      </div>
      <div className="col-span-2 text-xs font-medium">
        <label>{m.editor.estimate}
          <input type="text" inputMode="numeric" pattern="[0-9]*" className={input + ' mt-1 w-full text-sm'} value={estimate}
            onChange={e => change({ estimate: e.target.value.replace(/\D/g, '').slice(0, 6) })} placeholder={m.editor.optional}/>
        </label>
        <div className="mt-1 grid grid-cols-4 gap-1">
          {[-30, -5, 5, 30].map(n =>
            <button key={n} type="button" aria-label={(n < 0 ? m.editor.subtract : m.editor.add)(Math.abs(n))}
              disabled={n < 0 && !Number(estimate)} className={button + ' px-1'} onClick={() => adjust(n)}>
              {n > 0 ? '+' + n : n}
            </button>)}
        </div>
      </div>
    </div>
    <div className="flex gap-2">
      <button type="submit" className={primary} disabled={!title.trim()}>{m.save}</button>
      <button type="button" className={button} onClick={onCancel}>{m.cancel}</button>
    </div>
  </form>;
}
