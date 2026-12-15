import { useEffect, useLayoutEffect, useRef, useState, type PointerEvent } from 'react';
import { prefersReducedMotion } from '../../../shared/motion/reducedMotion';
import { ChevronLeft, ChevronRight, ChevronDown, ChevronUp, Plus } from 'lucide-react';
import { useDraggable, useDroppable } from '@dnd-kit/core';
import type { Day, Flavour, Task } from '../model/day';
import { BoxMacaron } from './BoxMacaron';
import { TaskMenu } from './TaskMenu';
import { useHoldGesture } from './useHoldGesture';
import { trayDragOffset, trayResizeDirection } from './trayResize';

interface BoxProps {
  day: Day;
  tasks: Task[];
  selectedId?: string;
  recommendedId?: string;
  flavourFor: (task: Task) => Flavour;
  overhead?: boolean;
  future?: boolean;
  onStart: (id: string, started: boolean) => void;
  onResize: (size: number) => void;
  onPick: (slot: number) => void;
  onReturn: (id: string) => void;
  onSelect: (id: string) => void;
  onUndo: (id: string) => void;
  onMove: (from: number, to: number) => void;
  onComplete: (task: Task) => void;
  onEdit: (id: string) => void;
  onDelete: (id: string) => void;
  onOther: (id: string) => void;
}

function Place({ day, task, index, selectedId, recommendedId, flavourFor, overhead, future, onStart, onPick, onSelect, onUndo, onMove, onComplete, onEdit, onDelete, onReturn, onOther }: Omit<BoxProps, 'tasks'> & { task?: Task; index: number }) {
  const drop = useDroppable({ id: `place-${index}`, disabled: day.closed });
  const drag = useDraggable({ id: task?.id ?? `empty-${index}`, disabled: day.closed || !task || task.done });
  const selected = selectedId === task?.id && !!task && !day.closed;
  const gesture = useHoldGesture(task && !task.done && !day.closed && !future ? () => onComplete(task) : undefined, task ? () => onSelect(task.id) : undefined);
  useEffect(() => { if (drag.isDragging) gesture.cancel(); }, [drag.isDragging]); // eslint-disable-line react-hooks/exhaustive-deps
  const item = 'rounded-md px-3 py-2 text-left hover:bg-surface-hover disabled:opacity-40';
  return <div ref={drop.setNodeRef} className={`group relative flex ${overhead ? "aspect-square min-h-32" : "h-[174px]"} min-w-0 flex-col items-center rounded-xl border p-2 text-center transition-colors duration-200 motion-reduce:transition-none ${drop.isOver ? 'border-primary bg-primary/10' : selected ? 'border-primary ring-2 ring-primary/50 bg-primary/5' : task?.done ? 'border-pistache/30 bg-surface/70' : 'border-border bg-background/70'}`}>
    {!task ? <button type="button" disabled={day.closed} onClick={() => onPick(index)} aria-label={`Choose task for place ${index + 1}`} className="flex w-full flex-1 flex-col items-center justify-center gap-2 rounded-xl text-sm text-text-secondary hover:text-primary focus-visible:outline-2 focus-visible:outline-primary">
      <span className="grid size-16 place-items-center rounded-full border border-dashed border-current"><Plus size={22}/></span>{day.closed ? 'Available' : 'Choose a task'}
    </button> : <>
      <button type="button" disabled={day.closed} tabIndex={-1} aria-hidden="true" onClick={() => onEdit(task.id)} className="absolute inset-0 rounded-xl focus-visible:outline-2 focus-visible:outline-primary" title="Edit task details"/>
      <button ref={drag.setNodeRef} type="button" data-box-task={task.id}
        aria-label={task.done ? "Accomplished: " + task.title : future ? "Drag " + task.title : "Complete " + task.title + " (hold), or drag to move"}
        onPointerDown={e => { gesture.down(e); drag.listeners?.onPointerDown?.(e); }}
        onContextMenu={e => e.preventDefault()} onPointerMove={gesture.move} onPointerUp={gesture.up} onPointerCancel={() => gesture.cancel()} onPointerLeave={() => gesture.cancel()}
        onClick={gesture.click} disabled={day.closed}
        title={task.done ? "Accomplished" : future ? "Planned · drag to move" : task.started ? "Started · hold to finish" : "Planned · hold to finish or drag to move"}
        className={"relative mt-auto flex max-w-full select-none touch-none items-center justify-center rounded-lg focus-visible:outline-2 focus-visible:outline-primary disabled:cursor-default " + (overhead ? "w-[68%] sm:w-[78%]" : "w-28")}
        style={{ opacity: drag.isDragging ? .45 : 1 }}>
        <BoxMacaron done={task.done} started={task.started} flavour={flavourFor(task)} progress={gesture.progress} overhead={overhead}/>
      </button>
      <button type="button" disabled={day.closed} onClick={() => onEdit(task.id)} aria-label={"Edit " + task.title} className="relative mb-auto mt-1 min-h-8 w-full rounded-md px-1 text-sm font-medium focus-visible:outline-2 focus-visible:outline-primary" title="Edit task details">
        <span className="line-clamp-2 break-words">{task.title}</span>
      </button>
      {gesture.progress > 0 && <span className="pointer-events-none absolute bottom-1 inset-x-3 h-1 overflow-hidden rounded-full bg-border"><span className="block h-full rounded-full bg-primary" style={{width: gesture.progress * 100 + '%'}}/></span>}
      {recommendedId === task.id && !selected && <span className="absolute left-2 top-2 size-2 rounded-full bg-primary" title="Recommended next"/>}
      {!day.closed && <div className="absolute right-1 top-1"><TaskMenu title={task.title}>
        <button className={item} onClick={() => onEdit(task.id)}>Edit details</button>
        {!task.done && !future && <><button className={item} onClick={() => onStart(task.id, !task.started)}>{task.started ? 'Mark not started' : 'Mark started'}</button><button className={item} onClick={() => onComplete(task)}>Complete</button></>}
        {task.done ? day.completions.filter(c => c.taskId === task.id).map(c => <button key={c.id} className={item} onClick={() => onUndo(c.id)}>Undo</button>) : <><button className={item} onClick={() => onOther(task.id)}>Move to small bites</button><button className={item} onClick={() => onReturn(task.id)}>Return to list</button></>}
        <div className="flex gap-2"><button disabled={index === 0} aria-label={`Move ${task.title} left`} className={item} onClick={() => onMove(index, index - 1)}><ChevronLeft size={18}/></button><button disabled={index === day.slots.length - 1} aria-label={`Move ${task.title} right`} className={item} onClick={() => onMove(index, index + 1)}><ChevronRight size={18}/></button></div>
        {!task.done && <button className={item+" border-t border-border text-framboise"} onClick={()=>onDelete(task.id)}>Delete macaron</button>}
      </TaskMenu></div>}
    </>}
  </div>;
}

export function TodayBox(props: BoxProps) {
  const tray = useRef<HTMLDivElement>(null);
  const shell = useRef<HTMLDivElement>(null);
  const previousHeight = useRef<number | null>(null);
  const resizeStart = useRef<{y:number; lastY:number; time:number; velocity:number; height:number; target:HTMLElement; pointerId:number} | null>(null);
  const [preview, setPreview] = useState<number | null>(null);
  const settleFrom = useRef<number | null>(null);
  const draggedResize = useRef(false);
  const canShrink = props.day.slots.length > 3 && props.day.slots.slice(-3).every(id=>id===null);
  const canExpand = props.day.slots.length < 30;
  const resizing = preview !== null;
  const resizeAnimation = useRef<Animation | null>(null);
  useLayoutEffect(() => {
    const element = shell.current;
    if(!element || resizing) return;
    const height=element.getBoundingClientRect().height;
    const from=settleFrom.current ?? previousHeight.current;
    settleFrom.current=null;
    previousHeight.current=height;
    if(from===null || Math.abs(from-height)<1 || prefersReducedMotion() || !element.animate) return;
    resizeAnimation.current?.cancel();
    const animation=element.animate([{height:from+'px',overflow:'hidden'},{height:height+'px',overflow:'hidden'}],{duration:300,easing:'cubic-bezier(.18,.8,.25,1)'});
    resizeAnimation.current=animation;
    void animation.finished.catch(()=>{}).finally(()=>{if(resizeAnimation.current===animation)resizeAnimation.current=null;});
  },[props.day.slots.length,resizing,props.overhead]);

  const previous = useRef(new Map<string, { left: number; top: number }>());
  const running = useRef(new Map<HTMLElement, Animation>());
  useLayoutEffect(() => {
    const positions = new Map<string, { left: number; top: number }>();
    const origin = tray.current?.getBoundingClientRect();
    const elements = tray.current?.querySelectorAll<HTMLElement>('[data-box-task]');
    for (const element of elements ?? []) {
      const key = element.dataset.boxTask!;
      const before = previous.current.get(key);
      const rect = element.getBoundingClientRect();
      const after = { left: rect.left - (origin?.left ?? 0), top: rect.top - (origin?.top ?? 0) };
      positions.set(key, after);
      if (prefersReducedMotion() || !before || !element.animate) continue;
      const dx = before.left - after.left, dy = before.top - after.top;
      if (Math.abs(dx) + Math.abs(dy) < 1) continue;
      running.current.get(element)?.cancel();
      const animation = element.animate(
        [{ transform: `translate(${dx}px, ${dy}px)` }, { transform: 'translate(0, 0)' }],
        { duration: 220, easing: 'cubic-bezier(0.4, 0, 0.2, 1)' },
      );
      void animation.ready?.catch(() => {});
      running.current.set(element, animation);
      void animation.finished?.catch(() => {}).finally(() => { if (running.current.get(element) === animation) running.current.delete(element); });
    }
    previous.current = positions;
  }, [props.day.slots]);
  function resizeBy(direction: -1 | 1) {
    if(direction===1 && canExpand || direction===-1 && canShrink) props.onResize(Math.max(3,Math.min(30,props.day.slots.length+direction*3)));
  }
  function startDrag(e: PointerEvent<HTMLDivElement>) {
    if(!e.isPrimary || e.button!==0 || (!canExpand&&!canShrink)) return;
    resizeAnimation.current?.cancel();
    const height=shell.current?.getBoundingClientRect().height??0;
    resizeStart.current={y:e.clientY,lastY:e.clientY,time:performance.now(),velocity:0,height,target:e.target instanceof Element ? e.target.closest("button")??e.currentTarget : e.currentTarget,pointerId:e.pointerId};
    resizeStart.current.target.setPointerCapture?.(e.pointerId);
    draggedResize.current=false;
    // Capture the pressed button, retaining normal clicks without losing drag events.
  }
  function moveDrag(e: PointerEvent<HTMLDivElement>) {
    const start=resizeStart.current;if(!start||start.pointerId!==e.pointerId)return;
    const now=performance.now(),delta=e.clientY-start.y;
    start.velocity=.65*start.velocity+.35*(e.clientY-start.lastY)/Math.max(8,now-start.time);
    start.lastY=e.clientY;start.time=now;
    if(Math.abs(delta)>=7) draggedResize.current=true;
    if(!draggedResize.current)return;
    const allowed=delta>=0?canExpand:canShrink;
    setPreview(Math.max(0,start.height+trayDragOffset(delta,allowed?180:0)));
  }
  function clickResize(direction:-1|1) {
    if(draggedResize.current){draggedResize.current=false;return;}
    resizeBy(direction);
  }
  function finishDrag(direction: -1 | 0 | 1) {
    if (!resizeStart.current) return;
    settleFrom.current=draggedResize.current ? shell.current?.getBoundingClientRect().height ?? null : null;
    resizeStart.current=null;
    setPreview(null);
    if(direction) resizeBy(direction);
  }
  return <div className={"relative rounded-2xl border border-crust/40 bg-crust/10 p-2 shadow-inner sm:p-3 " + (props.overhead ? "mx-auto max-w-[560px]" : "")}>
    <div ref={shell} style={preview!==null?{height:preview,overflow:'hidden'}:undefined} className="rounded-xl border border-border bg-background">
      <div ref={tray} className={"grid grid-cols-2 gap-2 p-2 " + (props.overhead && props.day.slots.length === 3 ? "" : "sm:grid-cols-3")}>
        {props.day.slots.map((id, index) => <Place key={id ?? 'empty-'+index} {...props} index={index} task={props.tasks.find(t => t.id === id)}/>)}
      </div>
      {preview!==null && resizeStart.current && preview > resizeStart.current.height && <div className="mx-2 mb-2 grid h-28 place-items-center rounded-xl border border-dashed border-primary/50 text-xs text-primary"><Plus size={20}/><span>More room</span></div>}
    </div>
    {!props.day.closed && <div className="relative flex h-5 items-center justify-center">
      <div className="absolute -bottom-5 z-10 flex cursor-ns-resize touch-none select-none items-center rounded-b-xl border border-t-0 border-crust/40 bg-surface text-primary shadow-sm"
        title="Drag the tab up or down to resize" onPointerDown={startDrag} onPointerMove={moveDrag}
        onPointerUp={e=>{const start=resizeStart.current;if(!start||start.pointerId!==e.pointerId)return;const delta=e.clientY-start.y;if(Math.abs(delta)>=7)draggedResize.current=true;const velocity=performance.now()-start.time>100?0:start.velocity;finishDrag(draggedResize.current?trayResizeDirection(delta,velocity):0);}}
        onPointerCancel={()=>{draggedResize.current=true;finishDrag(0);}} onLostPointerCapture={()=>finishDrag(0)}
        onClickCapture={e=>{if(draggedResize.current){draggedResize.current=false;if(e.detail!==0){e.stopPropagation();e.preventDefault();}}}}>
        <button type="button" aria-label="Shrink focus box" title={canShrink?'Retract an empty row · or drag tab':'Only empty rows can retract'} aria-disabled={!canShrink} onClick={()=>clickResize(-1)} className="grid h-10 w-10 cursor-ns-resize place-items-center rounded-bl-xl hover:bg-surface-hover aria-disabled:opacity-30 focus-visible:outline-2 focus-visible:outline-primary"><ChevronUp size={17}/></button>
        <button type="button" aria-label="Expand focus box" title="Expand box · or drag tab" aria-disabled={!canExpand} onClick={()=>clickResize(1)} className="grid h-10 w-10 cursor-ns-resize place-items-center rounded-br-xl hover:bg-surface-hover aria-disabled:opacity-30 focus-visible:outline-2 focus-visible:outline-primary"><ChevronDown size={17}/></button>
      </div>
    </div>}
  </div>;
}
