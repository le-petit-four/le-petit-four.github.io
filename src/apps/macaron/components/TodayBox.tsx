import { useCallback, useEffect, useLayoutEffect, useRef, useState, type PointerEvent } from 'react';
import { prefersReducedMotion } from '../../../shared/motion/reducedMotion';
import { ChevronLeft, ChevronRight, ChevronDown, ChevronUp, Check, Plus, RotateCcw, Trash2 } from 'lucide-react';
import { useDraggable, useDroppable } from '@dnd-kit/core';
import { grownSize, type Day, type Flavour, type Task } from '../model/day';
import { BoxMacaron } from './BoxMacaron';
import { TaskMenu } from './TaskMenu';
import { cardDragStart, LANDING_MS } from './cardDrag';
import { useHoldGesture } from './useHoldGesture';
import { trayDragOffset, trayResizeDirection } from './trayResize';
import { ChangedMark } from './UpdateNotice';
import { taskTitle } from './taskTitle';
import { useMessages } from '../messages';

interface BoxProps {
  day: Day;
  tasks: Task[];
  selectedId?: string;
  recommendedId?: string;
  flavourFor: (task: Task) => Flavour;
  /** Whether the details panel keeps a draft of this task that was not saved. */
  unsavedFor?: (task: Task) => boolean;
  /** Whether another tab changed this task. */
  changedFor?: (task: Task) => boolean;
  overhead?: boolean;
  future?: boolean;
  /** A task is being dragged somewhere on the page. */
  dragging?: boolean;
  /** The place the dragged task would take, past the last one for a new row. */
  landing?: number;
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

function Place({ day, task, index, selectedId, recommendedId, flavourFor, unsavedFor, changedFor, overhead, future, landing, stepOf, onStart, onPick, onSelect, onUndo, onMove, onComplete, onEdit, onDelete, onReturn, onOther }: Omit<BoxProps, 'tasks'> & { task?: Task; index: number; stepOf?: string }) {
  const m = useMessages();
  const drop = useDroppable({ id: `place-${index}`, disabled: day.closed });
  const drag = useDraggable({ id: task?.id ?? `empty-${index}`, disabled: day.closed || !task });
  const setDropNode = drop.setNodeRef, setDragNode = drag.setNodeRef;
  const card = useCallback((node: HTMLElement | null) => { setDropNode(node); setDragNode(node); }, [setDropNode, setDragNode]);
  const accepts = landing === index;
  const selected = selectedId === task?.id && !!task && !day.closed;
  const gesture = useHoldGesture(task && !task.done && !day.closed && !future ? () => onComplete(task) : undefined, task ? () => onSelect(task.id) : undefined);
  useEffect(() => { if (drag.isDragging) gesture.cancel(); }, [drag.isDragging]); // eslint-disable-line react-hooks/exhaustive-deps
  const completion = task?.done ? day.completions.find(c => c.taskId === task.id) : undefined;
  const icon = 'grid size-9 touch:h-11 place-items-center rounded-lg text-text-secondary focus-visible:outline-2 focus-visible:outline-primary ';
  // On phones the badge sits on the card's top edge: beside the buttons there is no room for it.
  const badge = 'absolute left-2 top-2 rounded-full px-2 py-1 text-xs font-medium max-sm:-top-2.5 max-sm:border max-sm:border-current/40 max-sm:bg-surface max-sm:py-0.5';
  const item = 'rounded-md px-3 py-2 text-left hover:bg-surface-hover disabled:opacity-40';
  return <div ref={card} onPointerDown={cardDragStart(drag.listeners)} data-drag-card data-lifted={drag.isDragging || undefined} className={`group relative flex select-none ${overhead ? "aspect-square min-h-32" + (task ? " pt-9" : " pt-2") : "h-[174px] pt-2"} min-w-0 flex-col items-center rounded-xl border px-2 pb-2 text-center transition-colors duration-200 motion-reduce:transition-none ${accepts ? 'border-primary bg-primary/10' : selected ? 'border-primary ring-2 ring-primary/50 bg-primary/5' : task?.done ? 'border-pistache/30 bg-surface/70 hover:border-pistache' : 'border-border bg-background/70 hover:border-crust'}`}>
    {!task ? <button type="button" disabled={day.closed} onClick={() => onPick(index)} aria-label={m.box.choosePlace(index + 1)} className="flex w-full flex-1 flex-col items-center justify-center gap-2 rounded-xl text-sm text-text-secondary hover:text-primary focus-visible:outline-2 focus-visible:outline-primary">
      <span className="grid size-16 place-items-center rounded-full border border-dashed border-current"><Plus size={22}/></span>{day.closed ? m.box.available : m.chooseTask}
    </button> : <>
      {changedFor?.(task) && <ChangedMark/>}
      <button type="button" disabled={day.closed} tabIndex={-1} aria-hidden="true" onClick={() => onEdit(task.id)} className="absolute inset-0 rounded-xl focus-visible:outline-2 focus-visible:outline-primary" title={m.task.editHint}/>
      <button type="button" data-drag-handle="movable" data-box-task={task.id}
        aria-label={(task.done ? m.task.accomplished : future ? m.task.drag : m.task.completeOrDrag)(taskTitle(task.title))}
        onPointerDown={gesture.down}
        onContextMenu={e => e.preventDefault()}
        onClick={gesture.click} disabled={day.closed}
        title={task.done ? m.task.doneHint : future ? m.task.plannedHint : task.started ? m.task.startedHint : m.task.openHint}
        className={"relative mt-auto flex max-w-full select-none touch-none items-center justify-center rounded-lg focus-visible:outline-2 focus-visible:outline-primary disabled:cursor-default " + (overhead ? stepOf ? "w-[46%]" : "w-[52%]" : "w-28")}>
        <BoxMacaron step={!!task.parentId} done={task.done} started={task.started} flavour={flavourFor(task)} progress={gesture.progress} overhead={overhead}/>
      </button>
      <button type="button" disabled={day.closed} onClick={() => onEdit(task.id)} aria-label={m.task.edit(taskTitle(task.title))} className="relative mb-auto mt-1 min-h-8 w-full rounded-md px-1 text-sm font-medium focus-visible:outline-2 focus-visible:outline-primary" title={m.task.editHint}>
        <span className="line-clamp-2 break-words">{taskTitle(task.title)}</span>
        {stepOf && <span className="line-clamp-1 break-words text-xs font-normal text-text-secondary">{m.stepOf(taskTitle(stepOf))}</span>}
        {unsavedFor?.(task) && <span className="block text-xs text-framboise">{m.unsavedEdits}</span>}
      </button>
      {gesture.progress > 0 && <span className="pointer-events-none absolute bottom-1 inset-x-3 h-1 overflow-hidden rounded-full bg-border"><span className="block h-full rounded-full bg-primary" style={{width: gesture.progress * 100 + '%'}}/></span>}
      {task.done ? <span title={m.box.doneStays}
        className={"flex items-center gap-1 bg-pistache/10 text-pistache " + badge}><Check size={12} aria-hidden="true" className="hidden sm:block"/>{m.done}</span>
        : recommendedId === task.id && !selected && <span title={m.recommendedNext}
          className={"pointer-events-none bg-primary/10 text-primary " + badge}>{m.box.next}</span>}
      {!day.closed && <div className="absolute right-1 top-1 flex" data-no-drag>
        {completion ? <button type="button" aria-label={m.task.undo(taskTitle(task.title))} title={m.task.undoHint} onClick={() => onUndo(completion.id)} className={icon + "hover:bg-primary/10 hover:text-primary"}><RotateCcw size={16}/></button>
          : !task.done && <button type="button" aria-label={m.task.delete(taskTitle(task.title))} title={m.deleteTask} onClick={() => onDelete(task.id)} className={icon + "hover:bg-framboise/10 hover:text-framboise"}><Trash2 size={16}/></button>}
        <TaskMenu title={taskTitle(task.title)}>
        <button className={item} onClick={() => onEdit(task.id)}>{m.editDetails}</button>
        {!task.done && !future && <><button className={item} onClick={() => onStart(task.id, !task.started)}>{task.started ? m.markNotStarted : m.markStarted}</button><button className={item} onClick={() => onComplete(task)}>{m.complete}</button></>}
        {!task.done && <><button className={item} onClick={() => onOther(task.id)}>{m.bites.move}</button><button className={item} onClick={() => onReturn(task.id)}>{m.showcase.return}</button></>}
        <div className="flex gap-2"><button disabled={index === 0} aria-label={m.box.moveLeft(taskTitle(task.title))} className={item} onClick={() => onMove(index, index - 1)}><ChevronLeft size={18}/></button><button disabled={index === day.slots.length - 1} aria-label={m.box.moveRight(taskTitle(task.title))} className={item} onClick={() => onMove(index, index + 1)}><ChevronRight size={18}/></button></div>
      </TaskMenu></div>}
    </>}
  </div>;
}

/** How long a task rests over a full box before a new row opens, so one that
 * only passes over on its way elsewhere does not move the page. */
const GROW_DELAY_MS = 200;
const GROWING_MOVES = { updateMeasurementsFor: ['focus-box', 'small-bites', 'showcase'] };

export function TodayBox(props: BoxProps) {
  const m = useMessages();
  const box = useDroppable({ id: 'focus-box', disabled: props.day.closed, resizeObserverConfig: GROWING_MOVES });
  const places = props.day.slots.length;
  const [grown, setGrown] = useState(false);
  const wantsRow = !!props.dragging && props.landing !== undefined && props.landing >= places;
  useEffect(() => {
    if (!props.dragging) { setGrown(false); return; }
    if (!wantsRow) return;
    const timer = window.setTimeout(() => setGrown(true), GROW_DELAY_MS);
    return () => window.clearTimeout(timer);
  }, [props.dragging, wantsRow]);
  // The new row stays until the drag ends; a drop there makes it permanent.
  const shown = grown && props.dragging ? grownSize(places) : places;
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
  },[shown,resizing,props.overhead]);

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
        { duration: LANDING_MS, easing: 'cubic-bezier(0.4, 0, 0.2, 1)' },
      );
      void animation.ready?.catch(() => {});
      running.current.set(element, animation);
      void animation.finished?.catch(() => {}).finally(() => { if (running.current.get(element) === animation) running.current.delete(element); });
    }
    previous.current = positions;
  }, [props.day.slots, shown]);
  function resizeBy(direction: -1 | 1) {
    // A blocked shrink is passed on too: the page says why nothing moved.
    if(direction===1 ? canExpand : props.day.slots.length>3) props.onResize(Math.max(3,Math.min(30,props.day.slots.length+direction*3)));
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
  return <div ref={box.setNodeRef} className={"relative rounded-2xl border border-crust/40 bg-crust/10 p-2 shadow-inner sm:p-3 " + (props.overhead ? "mx-auto max-w-[560px]" : "")}>
    <div ref={shell} style={preview!==null?{height:preview,overflow:'hidden'}:undefined} className="rounded-xl border border-border bg-background">
      <div ref={tray} className={"grid grid-cols-2 gap-2 p-2 " + (props.overhead && shown === 3 ? "" : "sm:grid-cols-3")}>
        {Array.from({ length: shown }, (_, index) => {
          const id = props.day.slots[index] ?? null;
          const task = props.tasks.find(t => t.id === id);
          return <Place key={id ?? 'empty-'+index} {...props} index={index} task={task}
            stepOf={task?.parentId && props.tasks.find(t => t.id === task.parentId)?.title}/>;
        })}
      </div>
      {preview!==null && resizeStart.current && preview > resizeStart.current.height && <div className="mx-2 mb-2 grid h-28 place-items-center rounded-xl border border-dashed border-primary/50 text-xs text-primary"><Plus size={20}/><span>{m.box.moreRoom}</span></div>}
    </div>
    {!props.day.closed && <div className="relative flex h-5 items-center justify-center">
      <div className="absolute -bottom-5 z-10 flex cursor-ns-resize touch-none select-none items-center rounded-b-xl border border-t-0 border-crust/40 bg-surface text-primary shadow-sm"
        title={m.box.resize} onPointerDown={startDrag} onPointerMove={moveDrag}
        onPointerUp={e=>{const start=resizeStart.current;if(!start||start.pointerId!==e.pointerId)return;const delta=e.clientY-start.y;if(Math.abs(delta)>=7)draggedResize.current=true;const velocity=performance.now()-start.time>100?0:start.velocity;finishDrag(draggedResize.current?trayResizeDirection(delta,velocity):0);}}
        onPointerCancel={()=>{draggedResize.current=true;finishDrag(0);}} onLostPointerCapture={()=>finishDrag(0)}
        onClickCapture={e=>{if(draggedResize.current){draggedResize.current=false;if(e.detail!==0){e.stopPropagation();e.preventDefault();}}}}>
        <button type="button" aria-label={m.box.shrink} title={canShrink?m.box.shrinkHint:m.box.shrinkBlocked} aria-disabled={!canShrink} onClick={()=>clickResize(-1)} className="grid h-10 w-10 touch:size-11 cursor-ns-resize place-items-center rounded-bl-xl hover:bg-surface-hover aria-disabled:opacity-30 focus-visible:outline-2 focus-visible:outline-primary"><ChevronUp size={17}/></button>
        <button type="button" aria-label={m.box.expand} title={m.box.expandHint} aria-disabled={!canExpand} onClick={()=>clickResize(1)} className="grid h-10 w-10 touch:size-11 cursor-ns-resize place-items-center rounded-br-xl hover:bg-surface-hover aria-disabled:opacity-30 focus-visible:outline-2 focus-visible:outline-primary"><ChevronDown size={17}/></button>
      </div>
    </div>}
  </div>;
}
