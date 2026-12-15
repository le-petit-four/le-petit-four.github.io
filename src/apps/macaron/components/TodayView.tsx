import type { ReactNode, Ref } from 'react';
import { Plus } from 'lucide-react';
import { useDroppable } from '@dnd-kit/core';
import type { Completion, Day, Flavour, Task } from '../model/day';
import { BoxMacaron } from './BoxMacaron';
import { button, input, panel, smallButton } from './controls';

function Showcase({ children, enabled, returning }: { children: ReactNode; enabled: boolean; returning: boolean }) {
  const drop = useDroppable({ id: 'showcase', disabled: !enabled });
  const highlight = drop.isOver ? 'ring-2 ring-primary bg-primary/10' : returning ? 'border-primary border-dashed' : '';
  return <aside ref={drop.setNodeRef} className={panel + ' relative order-3 lg:order-1 transition-colors ' + highlight}>
    {children}
    {returning && <div
      className="pointer-events-none absolute inset-2 grid place-items-center rounded-xl border-2 border-dashed border-primary/60 bg-surface/85 p-4 text-center text-sm text-primary">
      Drop here to return to the showcase
    </div>}
  </aside>;
}

function SmallBites({ children, enabled }: { children: ReactNode; enabled: boolean }) {
  const drop = useDroppable({ id: 'small-bites', disabled: !enabled });
  return <section ref={drop.setNodeRef}
    className={'mt-8 rounded-xl border border-crust/40 bg-crust/5 p-3 transition-colors ' + (drop.isOver ? 'ring-2 ring-primary bg-primary/10' : '')}
    aria-label="Petites bouchées">
    {children}
  </section>;
}

/** The dialog that chooses a task for an empty place in the box. */
export function TaskPicker({ panelRef, inputRef, search, onSearch, tasks, flavourFor, onChoose, onClose }: {
  panelRef: Ref<HTMLDivElement>;
  inputRef: Ref<HTMLInputElement>;
  search: string;
  onSearch: (search: string) => void;
  tasks: Task[];
  flavourFor: (task: Task) => Flavour;
  onChoose: (task: Task) => void;
  onClose: () => void;
}) {
  return <>
    <div className="fixed inset-0 z-40 bg-black/30" aria-hidden="true"/>
    <div ref={panelRef} role="dialog" aria-label="Choose a task"
      className="fixed top-1/2 left-1/2 z-50 w-[min(90vw,460px)] -translate-x-1/2 -translate-y-1/2 rounded-2xl border-2 border-crust bg-surface p-5 shadow-2xl">
      <div className="flex items-center justify-between">
        <h3 className="font-serif text-xl">Choose a task</h3>
        <button className={button} onClick={onClose}>Cancel</button>
      </div>
      <input ref={inputRef} aria-label="Search available tasks" className={`${input} mt-2 w-full`} value={search}
        onChange={e => onSearch(e.target.value)} onKeyDown={e => { if (e.key === 'Escape') onClose(); }} placeholder="Search tasks"/>
      <ul className="mt-2 max-h-52 space-y-1 overflow-y-auto">
        {tasks.map(t => <li key={t.id}>
          <button className={button + ' flex w-full items-center gap-2 text-left break-words'} onClick={() => onChoose(t)}>
            <BoxMacaron small done={false} started={t.started} flavour={flavourFor(t)}/>{t.title}
          </button>
        </li>)}
      </ul>
      {!tasks.length && <p className="text-sm text-text-secondary">No matching tasks. Capture one above.</p>}
    </div>
  </>;
}

/**
 * The daily box page: the showcase of available tasks, the box itself with
 * its small bites, and the side panel. The box, the task picker and the
 * panel come in ready-made, as they share state with the rest of the page.
 */
export function TodayView({
  day, past, future, returning, showcaseTasks, taskSearch, onTaskSearch, onShowAllTasks,
  smallBites, extras, dayTasks, renderTask, overhead, onToggleOverhead, onAlreadyDone,
  box, picker, inspector,
}: {
  day: Day;
  past: boolean;
  future: boolean;
  /** A planned macaron is being dragged, so the showcase can take it back. */
  returning: boolean;
  /** Tasks available to plan, already filtered by the search. */
  showcaseTasks: Task[];
  taskSearch: string;
  onTaskSearch: (search: string) => void;
  onShowAllTasks: () => void;
  smallBites: Task[];
  /** Unplanned accomplishments recorded on this day. */
  extras: Completion[];
  dayTasks: Task[];
  renderTask: (task: Task, allowDrag?: boolean, mini?: boolean) => ReactNode;
  overhead: boolean;
  onToggleOverhead: () => void;
  /** Opens "Already done"; omitted when the day cannot take one. */
  onAlreadyDone?: () => void;
  box: ReactNode;
  picker: ReactNode;
  inspector: ReactNode;
}) {
  return <>
    {day.closed && <p className="mb-3 text-sm text-text-secondary">
      {past ? 'Recorded accomplishments for this day. Past boxes are read-only.' : 'Today’s box is closed. You can still capture tasks for later.'}
    </p>}
    <div className="grid items-start gap-4 lg:grid-cols-[minmax(230px,0.75fr)_minmax(0,1.8fr)]">
      <Showcase enabled={!day.closed} returning={returning}>
        <div className="flex items-center justify-between gap-2">
          <h2 className="font-serif text-xl">La Vitrine <span className="text-xs text-text-secondary">· Showcase</span></h2>
          <button className={smallButton} onClick={onShowAllTasks}>All tasks</button>
        </div>
        <p className="mt-1 text-xs text-text-secondary">Drag into your box or keep for later.</p>
        <input aria-label="Search tasks in notebook" className={`${input} mt-3 w-full text-sm`} value={taskSearch}
          onChange={e => onTaskSearch(e.target.value)} placeholder="Search tasks"/>
        <ul className="mt-3 max-h-[32rem] space-y-2 overflow-y-auto">{showcaseTasks.map(t => renderTask(t, !day.closed))}</ul>
        {!showcaseTasks.length && <p className="mt-3 rounded-xl border border-dashed border-border p-3 text-sm text-text-secondary">
          Capture something above when you're ready.
        </p>}
      </Showcase>
      <div className="order-1 min-w-0 space-y-4 lg:order-2">
        <section className={panel} aria-label="Daily box">
          <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="font-serif text-2xl">{future || past ? 'Daily box' : 'Today’s focus'}</h2>
              <p className="text-xs text-text-secondary">Hold a macaron to finish · drag to move · click its card to edit.</p>
            </div>
            <div className="flex items-center gap-2">
              <span className="text-xs text-text-secondary">{day.slots.filter(Boolean).length} / {day.slots.length} places</span>
              <button aria-label="Toggle overhead tray view" aria-pressed={overhead} className={smallButton} onClick={onToggleOverhead}>
                {overhead ? 'Side view' : 'Top view'}
              </button>
            </div>
          </div>
          {box}
          {picker}
        <SmallBites enabled={!day.closed}>
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="font-serif text-lg">Petites bouchées <span className="text-xs text-text-secondary">· Small bites</span></h2>
            {onAlreadyDone && <button className={smallButton + ' flex items-center gap-1'} onClick={onAlreadyDone}>
              <Plus size={16}/>Already done
            </button>}
          </div>
          <ul className="mt-2 grid gap-2 sm:grid-cols-2">
            {smallBites.map(t => renderTask(t, !past, true))}
            {extras.map(c => {
              const t = dayTasks.find(t => t.id === c.taskId);
              return t ? renderTask(t, false, true) : <li key={c.id} className="flex items-center gap-2 rounded-lg bg-surface p-2 text-sm">
                <BoxMacaron small done flavour={c.flavour}/>{c.title}
              </li>;
            })}
          </ul>
          {!smallBites.length && !extras.length && <p className="text-xs text-text-secondary">Drag small or unexpected tasks here.</p>}
        </SmallBites>
        </section>
        {inspector}
      </div>
    </div>
  </>;
}
