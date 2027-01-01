import { useLayoutEffect, useRef } from 'react';
import { Trash2 } from 'lucide-react';
import type { Flavour } from '../model/day';
import { BoxMacaron } from './BoxMacaron';
import { button, primary } from './controls';
import { taskTitle } from './taskTitle';
import { useMessages } from '../messages';

/** A question the page asks before a change that is hard to take back. */
export interface Question {
  title: string;
  description: string;
  confirmLabel: string;
  cancelLabel?: string;
  /** Something is removed for good. */
  danger?: boolean;
  /** The task, step or note in question. */
  subject?: { title: string; flavour?: Flavour; done?: boolean; started?: boolean; parentId?: string };
  onConfirm: () => void;
  /** The question was closed without confirming. */
  onCancel?: () => void;
}

export function ConfirmDialog({ question, onCancel, onConfirm }: {
  question: Question; onCancel: () => void; onConfirm: () => void;
}) {
  const m = useMessages();
  const dialog=useRef<HTMLDialogElement>(null);
  const confirm=useRef<HTMLButtonElement>(null);
  useLayoutEffect(()=>{
    const element=dialog.current;
    if(!element)return;
    element.showModal();
    confirm.current?.focus({preventScroll:true});
    return()=>{if(element.open)element.close();};
  },[]);
  const { title, description, confirmLabel, cancelLabel=m.cancel, danger, subject } = question;
  return <dialog ref={dialog} aria-labelledby="confirm-title" aria-describedby="confirm-description"
    onCancel={e=>{e.preventDefault();onCancel();}}
    onKeyDown={e=>{
      if(e.key!=='Enter')return;
      // Avoid repeated keydown confirming again if Enter opened the dialog.
      if(e.repeat){e.preventDefault();return;}
      if(e.target===confirm.current || e.target===dialog.current){
        e.preventDefault();
        onConfirm();
      }
    }}
    className="fixed inset-0 m-auto w-[min(90vw,380px)] rounded-2xl border border-crust/50 bg-surface p-5 text-text-primary shadow-xl backdrop:bg-black/35">
    <h2 id="confirm-title" className="font-serif text-xl">{title}</h2>
    {subject && <div className="my-3 flex items-center gap-3 rounded-lg bg-background p-3">
      {subject.flavour && <BoxMacaron small step={!!subject.parentId} done={!!subject.done} started={subject.started} flavour={subject.flavour}/>}
      <span className="min-w-0 break-words font-medium">{taskTitle(subject.title)}</span>
    </div>}
    <p id="confirm-description" className="mt-2 text-sm text-text-secondary">{description}</p>
    <div className="mt-5 flex flex-wrap justify-end gap-2">
      <button type="button" className={button} onClick={onCancel}>{cancelLabel}</button>
      <button ref={confirm} type="button" onClick={onConfirm}
        className={danger ? 'flex items-center gap-2 touch:min-h-11 rounded-lg bg-framboise px-3 py-2 text-sm font-medium text-on-primary hover:opacity-90 focus-visible:outline-2 focus-visible:outline-primary' : primary}>
        {danger && <Trash2 size={16}/>}{confirmLabel}
      </button>
    </div>
  </dialog>;
}
