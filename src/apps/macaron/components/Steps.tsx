import { useRef, useState } from 'react';
import { Plus } from 'lucide-react';
import type { Flavour, Task } from '../model/day';
import { BoxMacaron } from './BoxMacaron';
import { TaskMenu } from './TaskMenu';
import { input } from './controls';
import { taskTitle } from './taskTitle';

export function Steps({ task, steps, flavourFor, onAdd, onComplete, onUndo, onRename, onMove, onRemove, canComplete, canUndo }: {
  task: Task; steps: Task[]; flavourFor: (task: Task) => Flavour; onAdd: (title: string) => boolean; onComplete: (task: Task) => void;
  onUndo: (task: Task) => void; onRename: (task: Task, title: string) => void; onMove:(task:Task,direction:-1|1)=>void; onRemove:(task:Task)=>void;
  canComplete: boolean; canUndo: (task:Task)=>boolean;
}) {
  const [title,setTitle] = useState('');
  const [error,setError] = useState(false);
  const field=useRef<HTMLInputElement>(null);
  return <div className="mt-4 space-y-2 border-t border-border pt-3" aria-label="Steps">
    <div className="flex items-center justify-between gap-2"><h3 className="text-sm font-medium">Steps</h3><span className="text-xs text-text-secondary">{steps.filter(t => t.done).length} / {steps.length}</span></div>
    {task.firstStep && <p className="text-sm text-lavande">{task.firstStep}</p>}
    {steps.map((step,index) => <div key={step.id} className="flex items-center gap-2 rounded-lg bg-background px-2 py-1">
      <button type="button" aria-label={step.done ? 'Reopen step '+taskTitle(step.title) : 'Complete step '+taskTitle(step.title)} disabled={step.done?!canUndo(step):!canComplete} title={step.done?(canUndo(step)?'Done · click to reopen':'Done'):canComplete?'Click to complete this step':undefined}
        className="grid size-11 shrink-0 place-items-center rounded-full enabled:hover:bg-primary/10 focus-visible:outline-2 focus-visible:outline-primary" onClick={()=>step.done?onUndo(step):onComplete(step)}><BoxMacaron small step done={step.done} started={step.started} flavour={flavourFor(step)}/></button>
      <input aria-label={'Edit step '+taskTitle(step.title)} key={taskTitle(step.title)} defaultValue={taskTitle(step.title)} className={'min-w-0 flex-1 rounded-md bg-transparent py-2 text-sm focus-visible:outline-2 focus-visible:outline-primary'+(step.done?' text-text-secondary':'')} onBlur={e=>{const value=e.target.value.trim();if(value&&value!==taskTitle(step.title))onRename(step,value);else e.target.value=taskTitle(step.title);}} onKeyDown={e=>{if(e.key==='Enter')e.currentTarget.blur();}}/>
      <TaskMenu title={taskTitle(step.title)}><button className="rounded p-2 text-left hover:bg-surface-hover disabled:opacity-30" disabled={index===0} onClick={()=>onMove(step,-1)}>Move earlier</button><button className="rounded p-2 text-left hover:bg-surface-hover disabled:opacity-30" disabled={index===steps.length-1} onClick={()=>onMove(step,1)}>Move later</button>{!step.done&&<button className="rounded p-2 text-left hover:bg-surface-hover" onClick={()=>onRemove(step)}>Remove step</button>}</TaskMenu>
    </div>)}
    {!task.done&&<form className="flex flex-wrap items-center gap-2" onSubmit={e=>{
      e.preventDefault();
      if(!title.trim())return;
      if(onAdd(title.trim())){setTitle('');setError(false);field.current?.focus();}
      else setError(true);
    }}>
      <input ref={field} aria-label="A concrete next step" placeholder="Add a smaller step…" value={title} maxLength={500} onChange={e=>{setTitle(e.target.value);setError(false);}} className={input+' min-w-24 flex-1 border-dashed text-sm'}/>
      <button aria-label="Add step" type="submit" className="flex min-h-10 shrink-0 items-center gap-1 rounded-lg bg-primary/10 px-3 text-sm font-medium text-primary hover:bg-primary/20 disabled:opacity-30" disabled={!title.trim()}><Plus size={16}/>Add step</button>
    </form>}
    {error&&<p role="alert" className="text-xs text-framboise">This step could not be added. Your draft is still here.</p>}
    {!canComplete&&!task.done&&<p className="text-xs text-text-secondary">Plan or edit steps now; mark them complete from an open day.</p>}
  </div>;
}
