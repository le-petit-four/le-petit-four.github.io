import type { ReactNode, Ref } from 'react';
import { Sparkles, Trash2, X } from 'lucide-react';
import type { Flavour, Task } from '../model/day';
import { BoxMacaron } from './BoxMacaron';
import { TaskEditor, type TaskDetails } from './TaskEditor';
import type { EditorDraft } from './editorDraft';
import { button, panel, smallButton, TitleForm } from './controls';
import { taskTitle } from './taskTitle';

export type Form = { kind: 'already' } | { kind: 'edit'; id: string };

/**
 * The side panel: a macaron's details (or the "Already done" form) while a
 * form is open, otherwise the recommended next task.
 */
export function DetailsPanel({
  form, task, closed, next, canCycle, categories, draft,
  panelRef, headingRef, recommendedHeadingRef,
  flavourFor, savedFlavourFor, steps,
  onClose, onDraft, onSave, onDiscard, onDelete, onAlreadyDone, onEditNext, onCycle,
}: {
  form: Form | null;
  /** The macaron being edited, when `form` is an edit. */
  task?: Task;
  closed: boolean;
  next?: Task;
  canCycle: boolean;
  categories: Record<string, Flavour>;
  draft?: EditorDraft;
  panelRef: Ref<HTMLElement>;
  headingRef: Ref<HTMLHeadingElement>;
  recommendedHeadingRef: Ref<HTMLHeadingElement>;
  flavourFor: (task: Task) => Flavour;
  savedFlavourFor: (task: Task) => Flavour;
  steps: (task: Task) => ReactNode;
  /** Closes the panel and keeps any draft. */
  onClose: () => void;
  onDraft: (task: Task, draft: EditorDraft) => void;
  onSave: (task: Task, details: TaskDetails) => void;
  /** Closes the panel and discards the draft. */
  onDiscard: () => void;
  onDelete: (taskId: string) => void;
  onAlreadyDone: (title: string) => void;
  onEditNext: (taskId: string) => void;
  onCycle: () => void;
}) {
  return <aside ref={panelRef}
    onKeyDown={e => { if (form && e.key === 'Escape') { e.stopPropagation(); onClose(); } }}
    className={panel + ' min-w-0 border-crust/40'} aria-label={form ? 'Task details' : 'Recommended next'}>
    {form ? <>
      <div className="mb-3 flex items-center justify-between gap-2">
        <h2 ref={headingRef} tabIndex={-1} className="font-serif text-xl">
          {form.kind === 'already' ? 'Already done' : 'Task details'}
        </h2>
        <button aria-label="Close task details" className={smallButton} onClick={() => onClose()}><X size={20}/></button>
      </div>
      {task && form.kind === 'edit' && <>
        <div className="mb-3 flex items-center gap-2 rounded-xl bg-background p-2">
          <BoxMacaron small step={!!task.parentId} done={task.done} started={task.started} flavour={flavourFor(task)}/>
          <span className="min-w-0 break-words font-medium">{taskTitle(task.title)}</span>
        </div>

        {steps(task)}
        <div className="mt-5 border-t border-border pt-4">
          <TaskEditor key={'edit-' + task.id} task={task} categories={categories}
            savedFlavour={task.parentId ? flavourFor(task) : savedFlavourFor(task)} draft={draft}
            onDraft={next => onDraft(task, next)} onSave={details => onSave(task, details)} onCancel={onDiscard}/>
        </div>
        {!task.done && <button
          className="mt-4 flex items-center gap-1 rounded-lg px-2 py-2 text-sm text-framboise hover:bg-framboise/10 focus-visible:outline-2 focus-visible:outline-primary"
          onClick={() => onDelete(task.id)}>
          <Trash2 size={16}/>Delete task
        </button>}
        <p className="mt-2 text-xs text-text-secondary">
          Close this panel or select another task to keep your draft. Cancel discards it; added steps are saved immediately.
        </p>
      </>}
      {form.kind === 'already' && <TitleForm label="Task title" onSave={onAlreadyDone} onCancel={() => onClose()}/>}
    </> : <>
      <div className="flex items-center gap-2 text-primary">
        <Sparkles size={16}/>
        <h2 ref={recommendedHeadingRef} tabIndex={-1} className="font-serif text-xl">Recommended next</h2>
      </div>
      {!closed && next ? <>
        <div className="mt-3 flex items-center gap-2">
          <BoxMacaron small step={!!next.parentId} done={false} started={next.started} flavour={flavourFor(next)}/>
          <p className="min-w-0 break-words font-serif text-2xl">{taskTitle(next.title)}</p>
        </div>
        {next.notes && <p className="mt-2 whitespace-pre-wrap break-words text-sm text-text-secondary">{next.notes}</p>}
        <p className="mt-1 text-xs text-text-secondary">
          {[next.estimateMinutes && next.estimateMinutes + ' min', next.difficulty, next.dueDate && 'Due ' + next.dueDate]
            .filter(Boolean).join(' · ')}
        </p>
        <div className="mt-4 flex flex-wrap gap-2">
          <button className={button} onClick={() => onEditNext(next.id)}>Edit details</button>
          <button className={button} disabled={!canCycle} onClick={onCycle}>Something else</button>
        </div>
        {steps(next)}
      </> : <p className="mt-2 text-sm text-text-secondary">
        {closed ? 'Take a moment to appreciate your progress.' : 'Choose a task whenever you’re ready.'}
      </p>}
    </>}
  </aside>;
}
