import { useEffect, useRef, useState } from 'react';
import { Check, ChevronDown } from 'lucide-react';
import { button } from './controls';

export function FilterSelect({ label, value, options, onChange }: { label: string; value: string; options: {value:string;label:string}[]; onChange: (value:string)=>void }) {
  const [open,setOpen]=useState(false);
  const root=useRef<HTMLDivElement>(null);
  const trigger=useRef<HTMLButtonElement>(null);
  const list=useRef<HTMLDivElement>(null);
  useEffect(()=>{
    if(!open)return;
    list.current?.querySelector<HTMLButtonElement>('[aria-selected="true"]')?.focus();
    const outside=(e:PointerEvent)=>{if(!root.current?.contains(e.target as Node))setOpen(false);};
    document.addEventListener('pointerdown',outside);
    return()=>document.removeEventListener('pointerdown',outside);
  },[open]);
  return <div ref={root} className="relative min-w-32" onKeyDown={e=>{
    if(e.key==='Escape'&&open){e.stopPropagation();setOpen(false);trigger.current?.focus();}
    if(open&&['ArrowDown','ArrowUp','Home','End'].includes(e.key)){
      e.preventDefault();const items=Array.from(list.current?.querySelectorAll('button')??[]);const i=items.indexOf(document.activeElement as HTMLButtonElement);
      items[e.key==='Home'?0:e.key==='End'?items.length-1:(i+(e.key==='ArrowDown'?1:-1)+items.length)%items.length]?.focus();
    }
  }} onBlur={e=>{if(!e.currentTarget.contains(e.relatedTarget))setOpen(false);}}>
    <button ref={trigger} type="button" aria-label={label+': '+(options.find(o=>o.value===value)?.label??'')} aria-haspopup="listbox" aria-expanded={open} className={button+' flex w-full items-center justify-between gap-3'} onClick={()=>setOpen(v=>!v)}>{options.find(o=>o.value===value)?.label??label}<ChevronDown size={16} className="text-primary"/></button>
    {open&&<div ref={list} role="listbox" aria-label={label} className="absolute top-full left-0 z-30 mt-1 grid min-w-full max-w-64 gap-1 rounded-xl border border-crust/40 bg-surface p-1 shadow-lg">
      {options.map(o=><button type="button" role="option" aria-selected={o.value===value} key={o.value} className={'flex items-center justify-between gap-3 touch:min-h-11 rounded-lg px-3 py-2 text-left text-sm focus-visible:outline-2 focus-visible:outline-primary '+(o.value===value?'bg-primary/10 text-primary':'hover:bg-surface-hover')} onClick={()=>{onChange(o.value);setOpen(false);trigger.current?.focus();}}>{o.label}{o.value===value&&<Check size={14}/>}</button>)}
    </div>}
  </div>;
}
