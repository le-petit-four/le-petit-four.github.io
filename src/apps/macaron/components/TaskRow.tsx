import { RotateCcw, Trash2 } from 'lucide-react';
import { useCallback, useEffect } from 'react';
import { useDraggable } from '@dnd-kit/core';
import type { ReactNode } from 'react';
import type { Task, Flavour } from '../model/day';
import { useEnterRow } from '../../../shared/motion/useEnterRow';
import { useHoldGesture } from './useHoldGesture';
import { BoxMacaron } from './BoxMacaron';
import { TaskMenu } from './TaskMenu';
import { cardDragStart } from './cardDrag';
import { taskTitle } from './taskTitle';
import { ChangedMark } from './UpdateNotice';
import { shortDateWithYear } from './calendarDates';
import { useMessages } from '../messages';
import { useLocale } from '../../../shared/i18n/LocaleContext';

export function TaskRow({ task, fresh, children, onEdit, onComplete, draggable = true, flavour, selected = false, onDelete, onUndo, doneNote, overhead = false, stepOf, unsaved = false, changed = false }: {
  task: Task; fresh?: boolean; children?: ReactNode; onEdit: () => void; onComplete?: () => void; draggable?: boolean; flavour?: Flavour; selected?: boolean; onDelete?: () => void;
  /** Takes back today's completion. */
  onUndo?: () => void;
  /** When a completed task was done. */
  doneNote?: string; overhead?: boolean;
  /** The title of the task this one is a step of. */
  stepOf?: string;
  /** The details panel keeps a draft of this task that was not saved. */
  unsaved?: boolean;
  /** Another tab changed this task. */
  changed?: boolean;
}) {
  const m = useMessages();
  const locale = useLocale();
  const ref = useEnterRow<HTMLLIElement>(!!fresh);
  const drag = useDraggable({ id: task.id, disabled: !draggable || task.done });
  const setDragNode = drag.setNodeRef;
  const card = useCallback((node: HTMLLIElement | null) => { ref.current = node; setDragNode(node); }, [ref, setDragNode]);
  const gesture = useHoldGesture(!task.done ? onComplete : undefined);
  useEffect(() => { if (drag.isDragging) gesture.cancel(); }, [drag.isDragging]); // eslint-disable-line react-hooks/exhaustive-deps
  return <li ref={card} data-drag-card data-lifted={drag.isDragging || undefined} onPointerDown={cardDragStart(drag.listeners)} className={`relative flex min-w-0 select-none items-center gap-2 rounded-xl border bg-surface p-2 ${onDelete || onUndo || children ? "pr-10" : "pr-2"} transition-colors duration-200 motion-reduce:transition-none ${selected ? 'border-primary ring-2 ring-primary/50 bg-primary/5' : fresh ? 'border-crust' : task.done ? 'border-pistache/30 hover:border-pistache' : 'border-border hover:border-crust'}`}>
    {changed && <ChangedMark/>}
    <button type="button" tabIndex={-1} aria-hidden="true" title={m.task.editHint} onClick={onEdit} className="absolute inset-0 rounded-xl focus-visible:outline-2 focus-visible:outline-primary"/>
    <button type="button" data-drag-handle={draggable && !task.done ? 'movable' : 'fixed'}
      aria-label={(task.done ? m.task.accomplished : !onComplete ? m.task.drag : m.task.complete)(taskTitle(task.title))}
      onPointerDown={gesture.down}
      onContextMenu={e => e.preventDefault()}
      onClick={gesture.click}
      title={task.done ? m.task.doneStays : [onComplete && m.task.holdToComplete, draggable && m.task.dragToPlan].filter(Boolean).join(" · ")}
      className="relative flex min-h-16 w-16 shrink-0 touch-none select-none items-center justify-center rounded-xl focus-visible:outline-2 focus-visible:outline-primary">
      <BoxMacaron small step={!!task.parentId} overhead={overhead} done={task.done} started={task.started} flavour={flavour} progress={gesture.progress}/>
      {gesture.progress > 0 && <span className="absolute inset-x-1 bottom-0 h-1 overflow-hidden rounded-full bg-border"><span className="block h-full bg-primary" style={{width: gesture.progress * 100 + "%"}}/></span>}
    </button>
    <button type="button" onClick={onEdit} aria-label={m.task.edit(taskTitle(task.title))} className="relative min-w-0 flex-1 rounded-lg py-2 text-left focus-visible:outline-2 focus-visible:outline-primary" title={m.task.editHint}>
        <span className="line-clamp-2 break-words text-sm font-medium" title={taskTitle(task.title)}>{taskTitle(task.title)}</span>
        <span className="line-clamp-1 break-words text-xs text-text-secondary">{task.done && <span className="font-medium text-pistache">✓ {doneNote ?? m.done}{stepOf || task.category || task.project ? ' · ' : ''}</span>}{[stepOf && m.stepOf(taskTitle(stepOf)), task.category, task.project, !task.done && task.estimateMinutes && m.minutes(task.estimateMinutes), !task.done && task.dueDate && m.due(shortDateWithYear(task.dueDate, locale))].filter(Boolean).join(' · ') || ' '}</span>
        {unsaved && <span className="block text-xs font-medium text-framboise">{m.unsavedEdits}</span>}
    </button>
    {onDelete && <button type="button" data-no-drag aria-label={m.task.delete(taskTitle(task.title))} title={m.deleteTask} onClick={onDelete} className={`absolute right-1 ${children ? 'bottom-1' : 'top-1/2 -translate-y-1/2'} grid size-9 touch:size-11 place-items-center rounded-lg text-text-secondary hover:bg-framboise/10 hover:text-framboise focus-visible:outline-2 focus-visible:outline-primary`}><Trash2 size={16}/></button>}
    {onUndo && <button type="button" data-no-drag aria-label={m.task.undo(taskTitle(task.title))} title={m.task.undoHint} onClick={onUndo} className={`absolute right-1 ${children ? 'bottom-1' : 'top-1/2 -translate-y-1/2'} grid size-9 touch:size-11 place-items-center rounded-lg text-text-secondary hover:bg-primary/10 hover:text-primary focus-visible:outline-2 focus-visible:outline-primary`}><RotateCcw size={16}/></button>}
    {children && <div className="absolute right-1 top-1"><TaskMenu title={taskTitle(task.title)}>{children}</TaskMenu></div>}
  </li>;
}
