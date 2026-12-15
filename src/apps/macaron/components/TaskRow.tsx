import { Trash2 } from 'lucide-react';
import { useEffect } from 'react';
import { useDraggable } from '@dnd-kit/core';
import type { ReactNode } from 'react';
import type { Task, Flavour } from '../model/day';
import { useEnterRow } from '../../../shared/motion/useEnterRow';
import { useHoldGesture } from './useHoldGesture';
import { BoxMacaron } from './BoxMacaron';
import { TaskMenu } from './TaskMenu';

export function TaskRow({ task, fresh, children, onEdit, onComplete, draggable = true, flavour, selected = false, onDelete, overhead = false }: {
  task: Task; fresh?: boolean; children?: ReactNode; onEdit: () => void; onComplete?: () => void; draggable?: boolean; flavour?: Flavour; selected?: boolean; onDelete?: () => void; overhead?: boolean;
}) {
  const ref = useEnterRow<HTMLLIElement>(!!fresh);
  const drag = useDraggable({ id: task.id, disabled: !draggable || task.done });
  const gesture = useHoldGesture(!task.done ? onComplete : undefined);
  useEffect(() => { if (drag.isDragging) gesture.cancel(); }, [drag.isDragging]); // eslint-disable-line react-hooks/exhaustive-deps
  return <li ref={ref} className={`relative flex min-w-0 items-center gap-2 rounded-xl border bg-surface p-2 ${onDelete ? "pr-19" : children ? "pr-10" : "pr-2"} transition-colors duration-200 motion-reduce:transition-none ${selected ? 'border-primary ring-2 ring-primary/50 bg-primary/5' : fresh ? 'border-crust' : task.done ? 'border-pistache/30' : 'border-border'}`} style={{ opacity: drag.isDragging ? .5 : 1 }}>
    <button type="button" tabIndex={-1} aria-hidden="true" title="Edit task details" onClick={onEdit} className="absolute inset-0 rounded-xl focus-visible:outline-2 focus-visible:outline-primary"/>
    <button ref={drag.setNodeRef} type="button"
      aria-label={task.done ? "Accomplished: " + task.title : !onComplete ? "Drag " + task.title : "Complete " + task.title}
      onPointerDown={e => { gesture.down(e); drag.listeners?.onPointerDown?.(e); }}
      onContextMenu={e => e.preventDefault()} onPointerMove={gesture.move} onPointerUp={gesture.up} onPointerCancel={() => gesture.cancel()} onPointerLeave={() => gesture.cancel()}
      onClick={gesture.click}
      title={task.done ? "Accomplished" : onComplete ? "Hold to complete · drag to move" : "Drag to plan"}
      className="relative flex min-h-16 w-16 shrink-0 touch-none select-none items-center justify-center rounded-xl focus-visible:outline-2 focus-visible:outline-primary">
      <BoxMacaron small overhead={overhead} done={task.done} started={task.started} flavour={flavour} progress={gesture.progress}/>
      {gesture.progress > 0 && <span className="absolute inset-x-1 bottom-0 h-1 overflow-hidden rounded-full bg-border"><span className="block h-full bg-primary" style={{width: gesture.progress * 100 + "%"}}/></span>}
    </button>
    <button type="button" onClick={onEdit} aria-label={"Edit " + task.title} className="relative min-w-0 flex-1 rounded-lg py-2 text-left focus-visible:outline-2 focus-visible:outline-primary" title="Edit task details">
        <span className="line-clamp-2 break-words text-sm font-medium" title={task.title}>{task.title}</span>
        <span className="line-clamp-1 break-words text-xs text-text-secondary">{[task.category, task.project, task.estimateMinutes && `${task.estimateMinutes} min`, task.dueDate && `Due ${task.dueDate}`].filter(Boolean).join(' · ') || ' '}</span>
    </button>
    {onDelete && <button type="button" aria-label={"Delete " + task.title} title="Delete macaron" onClick={onDelete} className="absolute right-10 top-1 grid size-9 place-items-center rounded-lg text-text-secondary hover:bg-framboise/10 hover:text-framboise focus-visible:outline-2 focus-visible:outline-primary"><Trash2 size={16}/></button>}
    {children && <div className="absolute right-1 top-1"><TaskMenu title={task.title}>{children}</TaskMenu></div>}
  </li>;
}
