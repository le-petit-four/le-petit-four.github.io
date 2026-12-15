import { useLayoutEffect, useRef } from 'react';
import { Trash2 } from 'lucide-react';
import type { Task, Flavour } from '../model/day';
import { BoxMacaron } from './BoxMacaron';
import { button } from './controls';

export function DeleteMacaronDialog({ task, flavour, hasSteps, onCancel, onConfirm }: {
  task: Task; flavour: Flavour; hasSteps: boolean; onCancel: () => void; onConfirm: () => void;
}) {
  const dialog=useRef<HTMLDialogElement>(null);
  const confirm=useRef<HTMLButtonElement>(null);
  useLayoutEffect(()=>{
    const element=dialog.current;
    if(!element)return;
    element.showModal();
    confirm.current?.focus({preventScroll:true});
    return()=>{if(element.open)element.close();};
  },[]);
  return <dialog ref={dialog} aria-labelledby="delete-macaron-title" aria-describedby="delete-macaron-description"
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
    <h2 id="delete-macaron-title" className="font-serif text-xl">Delete this macaron?</h2>
    <div className="my-3 flex items-center gap-3 rounded-lg bg-background p-3">
      <BoxMacaron small done={false} started={task.started} flavour={flavour}/>
      <span className="min-w-0 break-words font-medium">{task.title}</span>
    </div>
    <p id="delete-macaron-description" className="text-sm text-text-secondary">{hasSteps?'This macaron will be deleted. Its linked steps will remain as separate tasks.':'This macaron will be deleted from your tasks and planned boxes.'}</p>
    <div className="mt-5 flex flex-wrap justify-end gap-2">
      <button type="button" className={button} onClick={onCancel}>Keep macaron</button>
      <button ref={confirm} type="button" className="flex items-center gap-2 rounded-lg bg-framboise px-3 py-2 text-sm font-medium text-on-primary hover:opacity-90 focus-visible:outline-2 focus-visible:outline-primary" onClick={onConfirm}><Trash2 size={16}/>Confirm delete</button>
    </div>
  </dialog>;
}
