import type { ReactNode } from 'react';
import { Plus } from 'lucide-react';
import { useDroppable } from '@dnd-kit/core';
import type { Day, Flavour, Task } from '../model/day';
import { BoxMacaron } from './BoxMacaron';
import { shortDate } from './calendarDates';
import { smallButton } from './controls';
import { taskTitle } from './taskTitle';
import { useLocale } from '../../../shared/i18n/LocaleContext';
import { useMessages } from '../messages';

interface PastProps {
  day: Day;
  flavourFor: (task: Task) => Flavour;
  /** The date an unfinished task of this day was accomplished on instead. */
  doneOn: (taskId: string) => string | undefined;
  /** Asks to record the task on this day, or to take its record back. */
  onMark: (task: Task, done: boolean) => void;
}

function Mark({ task, doneOn, onMark }: { task: Task } & Pick<PastProps, 'doneOn' | 'onMark'>) {
  const m = useMessages();
  const locale = useLocale();
  const later = task.done ? undefined : doneOn(task.id);
  if (later) return <span className="px-2 py-1 text-xs text-text-secondary">{m.doneOn(shortDate(later, locale))}</span>;
  return <button type="button" className={smallButton + ' shrink-0'} onClick={() => onMark(task, !task.done)}
    aria-label={(task.done ? m.task.markNotDone : m.task.markDone)(taskTitle(task.title))}>
    {task.done ? m.markNotDone : m.markDone}
  </button>;
}

/** A small bite or unplanned accomplishment of a past day. */
export function PastRow({ task, flavourFor, doneOn, onMark }: { task: Task } & Omit<PastProps, 'day'>) {
  return <li className="flex flex-wrap items-center gap-2 rounded-xl border border-border bg-surface p-2">
    <BoxMacaron small step={!!task.parentId} overhead done={task.done} started={task.started} flavour={flavourFor(task)}/>
    <span className="min-w-0 flex-1 break-words text-sm">{taskTitle(task.title)}</span>
    <Mark task={task} doneOn={doneOn} onMark={onMark}/>
  </li>;
}

/** A place of a past box. An empty one takes a dropped task as done that day. */
function PastPlace({ index, done, landing, children }: { index: number; done: boolean; landing: boolean; children: ReactNode }) {
  const drop = useDroppable({ id: `place-${index}` });
  return <div ref={drop.setNodeRef} className={`flex min-h-[174px] min-w-0 flex-col items-center justify-center rounded-xl border p-2 text-center transition-colors duration-200 motion-reduce:transition-none ${landing ? 'border-primary bg-primary/10' : done ? 'border-pistache/30 bg-surface/70' : 'border-border bg-background/70'}`}>
    {children}
  </div>;
}

/** The box of a past day: its record can be corrected, its plan cannot move. */
export function PastBox({ day, tasks, overhead, landing, flavourFor, doneOn, onMark, onAdd }: PastProps & {
  tasks: Task[]; overhead: boolean;
  /** The empty place a dragged task would be recorded in. */
  landing?: number;
  onAdd: (place: number) => void;
}) {
  const m = useMessages();
  const drop = useDroppable({ id: 'focus-box' });
  return <div ref={drop.setNodeRef} className={'rounded-2xl border border-crust/40 bg-crust/10 p-2 shadow-inner sm:p-3 ' + (overhead ? 'mx-auto max-w-[560px]' : '')}>
    <div className="grid grid-cols-2 gap-2 rounded-xl border border-border bg-background p-2 sm:grid-cols-3">
      {day.slots.map((id, index) => {
        const task = tasks.find(t => t.id === id);
        return <PastPlace key={index} index={index} done={!!task?.done} landing={landing === index}>
          {task ? <>
            <div className={overhead ? 'w-[68%]' : 'w-28 max-w-full'}><BoxMacaron step={!!task.parentId} done={task.done} started={task.started} flavour={flavourFor(task)} overhead={overhead}/></div>
            <span className="mt-1 line-clamp-2 break-words text-sm font-medium">{taskTitle(task.title)}</span>
            <Mark task={task} doneOn={doneOn} onMark={onMark}/>
          </> : <button type="button" onClick={() => onAdd(index)} aria-label={m.box.fillPlace(index + 1)}
            className="flex w-full flex-1 flex-col items-center justify-center gap-2 rounded-xl text-sm text-text-secondary hover:text-primary focus-visible:outline-2 focus-visible:outline-primary">
            <span className="grid size-16 place-items-center rounded-full border border-dashed border-current"><Plus size={22}/></span>{m.addSomethingDone}
          </button>}
        </PastPlace>;
      })}
    </div>
  </div>;
}
