import { useRef, useState } from 'react';
import { Plus } from 'lucide-react';
import type { Flavour, Task } from '../model/day';
import { BoxMacaron } from './BoxMacaron';
import { TaskMenu } from './TaskMenu';
import { input } from './controls';
import { taskTitle } from './taskTitle';
import { isImeKey } from '../../../shared/ime';
import { useMessages } from '../messages';

export function Steps({ task, steps, flavourFor, onAdd, onComplete, onUndo, onRename, onMove, onRemove, canComplete, canUndo }: {
  task: Task; steps: Task[]; flavourFor: (task: Task) => Flavour; onAdd: (title: string) => boolean; onComplete: (task: Task) => void;
  onUndo: (task: Task) => void; onRename: (task: Task, title: string) => void; onMove:(task:Task,direction:-1|1)=>void; onRemove:(task:Task)=>void;
  canComplete: boolean; canUndo: (task:Task)=>boolean;
}) {
  const m = useMessages();
  const [title,setTitle] = useState('');
  const [error,setError] = useState(false);
  const field=useRef<HTMLInputElement>(null);
  return <div className="mt-4 space-y-2 border-t border-border pt-3" aria-label={m.steps.heading}>
    <div className="flex items-center justify-between gap-2"><h3 className="text-sm font-medium">{m.steps.heading}</h3><span className="text-xs text-text-secondary">{steps.filter(t => t.done).length} / {steps.length}</span></div>
    {task.firstStep && <p className="text-sm text-lavande">{task.firstStep}</p>}
    {steps.map((step,index) => <div key={step.id} className="flex items-center gap-2 rounded-lg bg-background px-2 py-1">
      <button type="button" aria-label={(step.done ? m.steps.reopen : m.steps.complete)(taskTitle(step.title))} disabled={step.done?!canUndo(step):!canComplete} title={step.done?(canUndo(step)?m.steps.reopenHint:m.done):canComplete?m.steps.completeHint:undefined}
        className="grid size-11 shrink-0 place-items-center rounded-full enabled:hover:bg-primary/10 focus-visible:outline-2 focus-visible:outline-primary" onClick={()=>step.done?onUndo(step):onComplete(step)}><BoxMacaron small step done={step.done} started={step.started} flavour={flavourFor(step)}/></button>
      <input aria-label={m.steps.edit(taskTitle(step.title))} key={taskTitle(step.title)} defaultValue={taskTitle(step.title)} className={'min-w-0 flex-1 rounded-md bg-transparent py-2 text-sm focus-visible:outline-2 focus-visible:outline-primary'+(step.done?' text-text-secondary':'')} onBlur={e=>{const value=e.target.value.trim();if(value&&value!==taskTitle(step.title))onRename(step,value);else e.target.value=taskTitle(step.title);}} onKeyDown={e=>{if(e.key==='Enter'&&!isImeKey(e))e.currentTarget.blur();}}/>
      <TaskMenu title={taskTitle(step.title)}><button className="rounded p-2 text-left hover:bg-surface-hover disabled:opacity-30" disabled={index===0} onClick={()=>onMove(step,-1)}>{m.steps.earlier}</button><button className="rounded p-2 text-left hover:bg-surface-hover disabled:opacity-30" disabled={index===steps.length-1} onClick={()=>onMove(step,1)}>{m.steps.later}</button>{!step.done&&<button className="rounded p-2 text-left hover:bg-surface-hover" onClick={()=>onRemove(step)}>{m.steps.remove}</button>}</TaskMenu>
    </div>)}
    {!task.done&&<form className="flex flex-wrap items-center gap-2" onSubmit={e=>{
      e.preventDefault();
      if(!title.trim())return;
      if(onAdd(title.trim())){setTitle('');setError(false);field.current?.focus();}
      else setError(true);
    }}>
      <input ref={field} aria-label={m.steps.field} placeholder={m.steps.placeholder} value={title} maxLength={500} onChange={e=>{setTitle(e.target.value);setError(false);}} className={input+' min-w-24 flex-1 border-dashed text-sm'}/>
      <button aria-label={m.steps.addLabel} type="submit" className="flex min-h-10 touch:min-h-11 shrink-0 items-center gap-1 rounded-lg bg-primary/10 px-3 text-sm font-medium text-primary hover:bg-primary/20 disabled:opacity-30" disabled={!title.trim()}><Plus size={16}/>{m.steps.add}</button>
    </form>}
    {error&&<p role="alert" className="text-xs text-framboise">{m.steps.failed}</p>}
    {!canComplete&&!task.done&&<p className="text-xs text-text-secondary">{m.steps.planOnly}</p>}
  </div>;
}
