import { useState } from 'react';
import { useDroppable } from '@dnd-kit/core';
import { getDay, isStep, taskFlavour, type MacaronDocument, type Task, type Flavour } from '../model/day';
import { MonthHeading } from './DatePicker';
import { dayHeading, formatDate, monthDates, weekdayNames } from './calendarDates';
import { TaskRow } from './TaskRow';
import { BoxMacaron } from './BoxMacaron';
import { button } from './controls';
import { FrenchName } from './FrenchName';
import { taskTitle } from './taskTitle';
import { useLocale } from '../../../shared/i18n/LocaleContext';
import { useMessages } from '../messages';

function CalendarDay({date,doc,selected,onSelect,flavourFor}: {date:string;doc:MacaronDocument;selected:boolean;onSelect:()=>void;flavourFor:(task:Task)=>Flavour}) {
  const m = useMessages();
  const locale = useLocale();
  const disabled = date < doc.day.date || date===doc.day.date && doc.day.closed;
  const droppable = useDroppable({id:'calendar-'+date,disabled});
  // Dates that cannot take the dragged task step back.
  const blocked = disabled && !!droppable.active;
  const day=getDay(doc,date);
  const planned=doc.tasks.filter(t=>!t.done && !day.closed && (day.slots.includes(t.id)||day.other.includes(t.id)));
  const due=doc.tasks.filter(t=>!t.done && t.dueDate===date);
  const hidden=Math.max(0,planned.length-3)+Math.max(0,day.completions.length-3);
  return <button ref={droppable.setNodeRef} aria-label={m.calendar.dayLabel(formatDate(date, locale), due.length, planned.length, day.completions.length)} aria-pressed={selected} onClick={onSelect} className={'flex min-h-16 min-w-0 flex-col items-center gap-1 rounded-lg border p-1 text-sm transition-colors hover:bg-surface-hover sm:min-h-24 ' + (blocked?'opacity-40 ':'') + (droppable.isOver?'border-primary bg-primary/20 ring-2 ring-primary':selected?'border-primary bg-primary/10':date===doc.day.date?'border-crust':'border-border')}>
    <span>{Number(date.slice(-2))}</span>
    <span className="flex max-w-full flex-wrap justify-center gap-0.5">{planned.slice(0,3).map(t=><span key={t.id} className="w-5"><BoxMacaron step={!!t.parentId} done={false} started={t.started} flavour={flavourFor(t)} overhead/></span>)}{day.completions.slice(0,3).map(c=><span key={c.id} className="w-5"><BoxMacaron step={isStep(doc,c.taskId)} done flavour={c.flavour} overhead/></span>)}{due.length>0 && <span className="size-2 self-center rounded-full bg-framboise" title={m.calendar.deadline}/>}</span>
    {hidden>0 && <span className="text-xs text-text-secondary">+{hidden}</span>}
  </button>;
}

export function Calendar({ doc, onEdit, onDelete, onOpenDay, selectedId, unsavedFor, changedFor, flavourFor = task=>taskFlavour(doc,task) }: { doc: MacaronDocument; onEdit: (task: Task) => void; onDelete: (task: Task) => void; onOpenDay: (date: string) => void; selectedId?: string; unsavedFor?: (task: Task) => boolean; changedFor?: (task: Task) => boolean; flavourFor?: (task: Task)=>Flavour }) {
  const m = useMessages();
  const locale = useLocale();
  const [month,setMonth]=useState(()=>new Date(doc.day.date.slice(0,7)+'-01T12:00:00'));
  const [selected,setSelected]=useState(doc.day.date);
  const day=getDay(doc,selected);
  const planned=doc.tasks.filter(t=>!t.done && !day.closed && (day.slots.includes(t.id)||day.other.includes(t.id)));
  const due=doc.tasks.filter(t=>!t.done && t.dueDate===selected);
  const available=doc.tasks.filter(t=>!t.done && !planned.includes(t) && !due.includes(t));
  const row=(t:Task)=><TaskRow key={t.id} task={t} stepOf={doc.tasks.find(p=>p.id===t.parentId)?.title} selected={selectedId===t.id} unsaved={unsavedFor?.(t)} changed={changedFor?.(t)} flavour={flavourFor(t)} onEdit={()=>onEdit(t)} onDelete={()=>onDelete(t)}/>;
  return <section className="grid gap-4 lg:grid-cols-[minmax(0,1.5fr)_minmax(0,1fr)]">
    <div className="rounded-2xl border border-border bg-surface p-4">
      <MonthHeading month={month} onMonth={setMonth}/>
      <div className="grid grid-cols-7 gap-1 text-center text-xs">{weekdayNames(locale, 'short').map(d=><span key={d} className="mb-2 text-text-secondary">{d}</span>)}{monthDates(month).map((date,i)=>date?<CalendarDay key={date} date={date} doc={doc} flavourFor={flavourFor} selected={selected===date} onSelect={()=>setSelected(date)}/>:<span key={i}/>)}</div>
      <div className="mt-3 flex flex-wrap items-center justify-between gap-2 text-xs text-text-secondary"><span className="min-w-0 flex-[1_1_16rem]">{m.calendar.hint}</span><button className={button} onClick={()=>{setMonth(new Date(doc.day.date.slice(0,7)+'-01T12:00:00'));setSelected(doc.day.date);}}>{m.today}</button></div>
      <div className="mt-2 flex flex-wrap gap-x-3 text-xs text-text-secondary"><span className="text-framboise">● {m.calendar.deadline}</span><span>◯ {m.calendar.planned}</span><span>● {m.calendar.accomplished}</span></div>
    </div>
    <div className="space-y-4">
      <div className="rounded-2xl border border-border bg-surface p-4">
        <div className="flex flex-wrap items-center justify-between gap-2"><h2 className="font-serif text-xl">{dayHeading(selected, locale)}</h2><button className={button} onClick={()=>onOpenDay(selected)}>{m.openBox}</button></div>
        <h3 className="mt-3 text-sm font-medium">{m.calendar.plannedWork}</h3><ul className="mt-1 space-y-1">{planned.map(row)}</ul>{!planned.length && <p className="text-xs text-text-secondary">{m.calendar.nothingPlanned}</p>}
        {due.length>0 && <><h3 className="mt-3 text-sm font-medium">{m.tasks.deadlines}</h3><ul className="mt-1 space-y-1">{due.filter(t=>!planned.includes(t)).map(row)}</ul>{due.filter(t=>planned.includes(t)).map(t=><p key={t.id} className="text-xs text-framboise">{taskTitle(t.title)}</p>)}</>}
        {day.completions.length>0 && <><h3 className="mt-3 text-sm font-medium">{m.calendar.accomplished}</h3>{day.completions.map(c=><div key={c.id} className="flex items-center gap-2 text-sm"><BoxMacaron step={isStep(doc,c.taskId)} done small flavour={c.flavour}/>{taskTitle(c.title)}</div>)}</>}
      </div>
      <div className="rounded-2xl border border-border bg-surface p-4"><h2 className="font-serif text-xl">{m.showcase.heading} <FrenchName name="showcase"/></h2><ul className="mt-2 max-h-80 space-y-1 overflow-y-auto">{available.map(row)}</ul>{!available.length && <p className="mt-2 text-xs text-text-secondary">{m.calendar.noMoreTasks}</p>}</div>
    </div>
  </section>;
}
