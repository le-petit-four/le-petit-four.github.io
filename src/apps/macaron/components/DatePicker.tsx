import { useEffect, useRef, useState } from 'react';
import { CalendarDays, ChevronLeft, ChevronRight } from 'lucide-react';
import { localDate } from '../model/day';
import { formatDate, monthDates, monthHeading, shortDateWithYear, weekdayNames } from './calendarDates';
import { button } from './controls';
import { useMessages } from '../messages';
import { useLocale } from '../../../shared/i18n/LocaleContext';

export function MonthHeading({ month, onMonth }: { month: Date; onMonth: (date: Date) => void }) {
  const locale = useLocale();
  const m = useMessages();
  const shift = (delta: number) => onMonth(new Date(month.getFullYear(), month.getMonth() + delta, 1, 12));
  return <div className="mb-3 flex items-center justify-between gap-1">
    <button type="button" className={button} aria-label={m.calendar.previousMonth} onClick={() => shift(-1)}><ChevronLeft size={16}/></button>
    <h3 className="text-center font-serif text-lg">{monthHeading(localDate(month), locale)}</h3>
    <button type="button" className={button} aria-label={m.calendar.nextMonth} onClick={() => shift(1)}><ChevronRight size={16}/></button>
  </div>;
}
export function DatePicker({ value, onChange, label, clearable = false, inline = false }: { value: string; onChange: (date: string) => void; label: string; clearable?: boolean; inline?: boolean }) {
  const locale = useLocale();
  const m = useMessages();
  const [open,setOpen] = useState(false);
  const [month,setMonth] = useState(() => new Date((value || localDate()).slice(0,7) + '-01T12:00:00'));
  const ref = useRef<HTMLDivElement>(null);
  const trigger = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    if (!open) return;
    const outside = (e: PointerEvent) => { if (!ref.current?.contains(e.target as Node)) setOpen(false); };
    const key = (e: KeyboardEvent) => { if(e.key==='Escape') { e.stopPropagation(); setOpen(false); trigger.current?.focus(); } };
    document.addEventListener('pointerdown',outside);
    document.addEventListener('keydown',key,true);
    return () => { document.removeEventListener('pointerdown',outside); document.removeEventListener('keydown',key,true); };
  }, [open]);
  const choose = (date: string) => { onChange(date); setOpen(false); trigger.current?.focus(); };
  return <div ref={ref} className="relative min-w-0">
    <button ref={trigger} type="button" aria-label={label} aria-expanded={open} title={label} className={button + ' flex w-full items-center justify-between gap-1 text-xs'} onClick={() => { if(!open) setMonth(new Date((value || localDate()).slice(0,7)+'-01T12:00:00')); setOpen(!open); }}>
      <span className="truncate">{value ? shortDateWithYear(value, locale) : m.calendar.setDate}</span><CalendarDays size={15} className="shrink-0 text-primary"/>
    </button>
    {open && <div role="dialog" aria-label={label} className={"mt-2 rounded-xl border border-crust/50 bg-surface p-3 " + (inline ? "" : "absolute left-0 top-full z-50 w-[min(280px,85vw)] shadow-xl")}>
      <MonthHeading month={month} onMonth={setMonth}/>
      <div className="grid grid-cols-7 gap-1 text-center text-xs">
        {weekdayNames(locale, 'narrow').map((d,i)=><span key={i} className="text-text-secondary">{d}</span>)}
        {monthDates(month).map((d,i)=>d ? <button type="button" key={d} aria-label={formatDate(d, locale)} aria-pressed={d===value} onClick={()=>choose(d)} className={'aspect-square rounded-lg border hover:bg-surface-hover focus-visible:outline-2 focus-visible:outline-primary ' + (d===value ? 'border-primary bg-primary/10 text-primary' : d===localDate() ? 'border-crust' : 'border-transparent')}>{Number(d.slice(-2))}</button> : <span key={i}/>)}
      </div>
      <div className="mt-2 flex justify-between"><button type="button" className={button} onClick={()=>choose(localDate())}>{m.today}</button>{clearable && <button type="button" className={button} onClick={()=>choose('')}>{m.calendar.clear}</button>}</div>
    </div>}
  </div>;
}
