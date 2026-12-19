import { BoxMacaron } from './BoxMacaron';
import { button } from './controls';
import { formatDate } from './calendarDates';
import { collectionDays, isStep, type MacaronDocument } from '../model/day';
import { taskTitle } from './taskTitle';
import { useLocale } from '../../../shared/i18n/LocaleContext';
import { useMessages } from '../messages';

export function Collection({ doc, selectedDate, onSelect, onOpenDay }: {doc:MacaronDocument;onOpenDay:(date:string)=>void;selectedDate:string|null;onSelect:(date:string|null)=>void}) {
  const m = useMessages();
  const locale = useLocale();
  const boxes=collectionDays(doc);
  const selected=boxes.find(box=>box.date===selectedDate);
  return <section className="rounded-2xl border border-border bg-surface p-4 sm:p-5" aria-label={m.collection.label}>
    <p className="mb-4 text-sm text-text-secondary">{m.collection.note}</p>
    <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
      {boxes.map(box=>{
        const live=box.date===doc.day.date&&!box.closed;
        const inSlot=new Map(box.completions.map(c=>[c.taskId,c]));
        return <button key={box.date} aria-expanded={selectedDate===box.date} onClick={()=>onSelect(selectedDate===box.date?null:box.date)} className={'rounded-xl border bg-background p-3 text-left hover:border-crust '+(selectedDate===box.date?'border-primary ring-1 ring-primary':'border-border')}>
          <div className="mb-2 flex flex-wrap justify-center gap-1 rounded-lg border border-crust/40 bg-crust/10 p-2">
            {box.slots.map((taskId,index)=>{
              const completed=taskId?inSlot.get(taskId):undefined;
              return completed?<BoxMacaron key={index} step={isStep(doc,completed.taskId)} done flavour={completed.flavour} small/>:<span key={index} className="grid w-12 place-items-center"><span className="size-8 rounded-full border border-dashed border-border"/></span>;
            })}
            {box.completions.filter(c=>!box.slots.includes(c.taskId)).map(c=><BoxMacaron key={c.id} step={isStep(doc,c.taskId)} done small overhead flavour={c.flavour}/>)}
          </div>
          <span className="block font-serif text-lg">{formatDate(box.date, locale)}</span>
          <span className="text-sm text-text-secondary">{m.collection.count(box.completions.length)}</span>
          {live&&<span className="ml-2 rounded-full bg-pistache/10 px-2 py-1 text-xs text-pistache">{m.collection.live}</span>}
        </button>;
      })}
    </div>
    {selected&&<div className="mt-4 rounded-xl border border-border bg-background p-4" aria-label={m.collection.selected}>
      <div className="flex flex-wrap items-center justify-between gap-2"><h2 className="font-serif text-xl">{formatDate(selected.date, locale)}</h2><button className={button} onClick={()=>onOpenDay(selected.date)}>{m.openBox}</button></div>
      <ul className="mt-2 space-y-1">{selected.completions.map(c=><li key={c.id} className="flex items-center gap-2 break-words"><BoxMacaron step={isStep(doc,c.taskId)} done small overhead flavour={c.flavour}/>{taskTitle(c.title)}</li>)}</ul>
      {!selected.completions.length&&<p className="text-sm text-text-secondary">{m.collection.empty}</p>}
    </div>}
  </section>;
}
