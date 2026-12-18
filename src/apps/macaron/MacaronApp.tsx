import { useEffect, useRef, useState, type MouseEvent } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Check, ChevronLeft, ChevronRight, Info } from 'lucide-react';
import { DndContext, DragOverlay, PointerSensor, useSensor, useSensors, type DragEndEvent } from '@dnd-kit/core';
import { prefersReducedMotion } from '../../shared/motion/reducedMotion';
import MacaronIcon from '../../shared/logos/MacaronIcon';
import { useMacaron } from './hooks/useMacaron';
import { TodayBox } from './components/TodayBox';
import { centerOnPointer, landOnPastry, liftedPastry, placeFirst } from './components/cardDrag';
import { BoxMacaron } from './components/BoxMacaron';
import { QuickCapture } from './components/QuickCapture';
import { TaskRow } from './components/TaskRow';
import { draftFlavour, hasUnsavedEdits, type EditorDraft } from './components/editorDraft';
import { DetailsPanel, type Form } from './components/DetailsPanel';
import { TodayView, TaskPicker } from './components/TodayView';
import { FilterSelect } from './components/FilterSelect';
import { Calendar } from './components/Calendar';
import { Collection } from './components/Collection';
import { ConfirmDialog, type Question } from './components/ConfirmDialog';
import { PastBox, PastRow } from './components/PastBox';
import { DatePicker } from './components/DatePicker';
import { formatDate, shortDate } from './components/calendarDates';
import { CategoryManager } from './components/CategoryManager';
import { StorageNotice } from './components/StorageNotice';
import { dragActivation } from './components/useHoldGesture';
import { button, input, panel, smallButton } from './components/controls';
import { chooseNewFlavour, collectionDays, getDay, landingPlace, localDate, mainTask, MAX_PLACES, recordPlace, scheduleAction, taskFlavour, type Action, type Flavour, type Task } from './model/day';
import { Steps } from './components/Steps';
import { IdeasNotebook } from './components/IdeasNotebook';
import { isDocument } from './model/storage';
import { taskTitle } from './components/taskTitle';

type View = 'Today' | 'Tasks & categories' | 'Calendar' | 'Collection' | 'Ideas';
/** The day's box also shows past and planned days, so its tab is not "Today". */
const VIEW_LABELS: Record<View, string> = { Today: 'Daily box', 'Tasks & categories': 'Tasks & categories', Calendar: 'Calendar', Collection: 'Collection', Ideas: 'Ideas' };
/**
 * Feedback for an action. Most results are already visible where they happen,
 * so `quiet` only announces them to screen readers. `done` and `info` show a
 * pop-up: for a result that is out of sight, an offered action, or the reason
 * nothing happened.
 */
interface Notice { text: string; kind: 'quiet' | 'done' | 'info'; undoId?: string }
const id = () => crypto.randomUUID();
// The page scrolls only near its edges; the default band (20%) reaches the box and moves it away from the pointer.
const AUTO_SCROLL = { threshold: { x: 0, y: 0.12 } };

export default function MacaronApp() {
  const { doc, error, conflict, saving, dispatch, retry, replace, takeSaved } = useMacaron();
  const navigate = useNavigate();
  const [view, setView] = useState<View>('Today');
  const [openedForm, setForm] = useState<Form | null>(null);
  // Another tab may have deleted the task this panel was showing.
  const form = openedForm?.kind === 'edit' && doc && !doc.tasks.some(t => t.id === openedForm.id) ? null : openedForm;
  const [slot, setSlot] = useState<number | null>(null);
  const [skip, setSkip] = useState<string | null>(null);
  const [selectedBox, setSelectedBox] = useState<string | null>(null);
  const [question, setQuestion] = useState<Question | null>(null);
  const [notice, setNotice] = useState<Notice | null>(null);
  const [capturedId, setCapturedId] = useState<string | null>(null);
  const [freshId, setFreshId] = useState<string | null>(null);
  const [pickerSearch, setPickerSearch] = useState('');
  const [taskSearch, setTaskSearch] = useState('');
  const [project, setProject] = useState('');
  const [status, setStatus] = useState('Open');
  const [importError, setImportError] = useState('');
  const [viewDate, setViewDate] = useState<string | null>(null);
  const [overhead, setOverhead] = useState(false);
  const [feedbackHover, setFeedbackHover] = useState(false);
  const pickerPanel = useRef<HTMLDivElement>(null);
  const [dragId, setDragId] = useState<string | null>(null);
  const [overId, setOverId] = useState('');
  const [lifted, setLifted] = useState({ width: 80, overhead: false });
  const formTrigger = useRef<HTMLElement | null>(null);
  const questionTrigger = useRef<HTMLElement | null>(null);
  const pageHeading = useRef<HTMLHeadingElement>(null);
  const pickerTrigger = useRef<HTMLElement | null>(null);
  const pickerInput = useRef<HTMLInputElement>(null);
  const focusHeading = useRef<HTMLHeadingElement>(null);
  const detailsHeading = useRef<HTMLHeadingElement>(null);
  const inspectorPanel = useRef<HTMLElement>(null);
  const restoreFocus = useRef(false);
  const sensors = useSensors(useSensor(PointerSensor, { activationConstraint: dragActivation }));
  const [drafts, setDrafts] = useState(()=>new Map<string, EditorDraft>());
  const selectedId = form?.kind === 'edit' ? form.id : undefined;

  useEffect(() => {
    document.title = 'Macaron · Petit Four';
    return () => { document.title = 'Petit Four'; };
  }, []);
  useEffect(() => {
    if (!form || !detailsHeading.current) return;
    // "Already done" starts in its title field; the details panel starts at its heading.
    if (form.kind === 'already') {
      inspectorPanel.current?.querySelector<HTMLInputElement>('input[aria-label="Task title"]')?.focus();
      return;
    }
    const heading=detailsHeading.current;
    heading.focus({preventScroll:true});
    heading.scrollIntoView?.({block:'nearest'});
  }, [form]);
  useEffect(() => {
    if (slot === null) return;
    pickerInput.current?.focus();
    function outside(e: PointerEvent) {
      if (!pickerPanel.current?.contains(e.target as Node) && !pickerTrigger.current?.contains(e.target as Node)) { setSlot(null); setPickerSearch(''); }
    }
    function key(e: KeyboardEvent) { if (e.key === 'Escape') { setSlot(null); setPickerSearch(''); pickerTrigger.current?.focus(); } }
    document.addEventListener('pointerdown', outside);
    document.addEventListener('keydown', key);
    return () => { document.removeEventListener('pointerdown', outside); document.removeEventListener('keydown', key); };
  }, [slot]);
  useEffect(() => {
    if (!restoreFocus.current) return;
    restoreFocus.current = false;
    if (formTrigger.current?.isConnected) formTrigger.current.focus();
    else focusHeading.current?.focus();
  }, [form, doc, view]);
  useEffect(() => {
    if ((!notice && !capturedId) || (feedbackHover && (notice?.undoId || capturedId))) return;
    const duration = notice?.undoId || notice?.kind === 'info' ? 3500 : capturedId ? 3200 : 2200;
    const timer = window.setTimeout(() => { setNotice(null); setCapturedId(null); }, duration);
    return () => window.clearTimeout(timer);
  }, [notice, capturedId, feedbackHover]);
  const popup = notice ? notice.kind !== 'quiet' : !!capturedId;
  useEffect(() => {
    // A focused button that goes away with its pop-up sends no blur: let the next pop-up close by itself.
    if (!popup) setFeedbackHover(false);
  }, [popup]);
  const unsavedFor = (task: Task) => !!doc && hasUnsavedEdits(task, drafts.get(task.id), doc.categories ?? {}, taskFlavour(doc, task));
  const unsavedTasks = doc?.tasks.filter(unsavedFor) ?? [];
  const wouldLose = unsavedTasks.length > 0 || !!doc && (saving || !!error);
  useEffect(() => {
    if (!wouldLose) return;
    const warn = (e: BeforeUnloadEvent) => e.preventDefault();
    window.addEventListener('beforeunload', warn);
    return () => window.removeEventListener('beforeunload', warn);
  }, [wouldLose]);
  useEffect(() => {
    if (!freshId) return;
    const timer = window.setTimeout(() => setFreshId(null), 260);
    return () => window.clearTimeout(timer);
  }, [freshId]);

  function act(action: Action, message?: string, show = false): boolean {
    let applied: boolean;
    if (doc && view === 'Today' && viewDate && viewDate > doc.day.date && (action.type === 'plan' || action.type === 'return' || action.type === 'other' || action.type === 'move' || action.type === 'capacity')) {
      applied=dispatch({type:'forDay',date:viewDate,action});
    } else applied=dispatch(action);
    if (applied && message) {
      if(action.type !== 'add') setCapturedId(null);
      setNotice({ text: message, kind: show ? 'done' : 'quiet',
        undoId: action.type === 'complete' || action.type === 'already' ? action.completionId : undefined });
    }
    return applied;
  }
  function explain(text: string, undoId?: string) {
    setCapturedId(null);
    setNotice({ text, kind: 'info', undoId });
  }
  function finishForm(discard = false) {
    if (discard && selectedId) setDrafts(current=>{const next=new Map(current);next.delete(selectedId);return next;});
    restoreFocus.current = true;
    setForm(null);
  }
  function openForm(next: Form) {
    if (next.kind==="edit" && next.id===selectedId) { finishForm(); return; }
    formTrigger.current = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    setForm(next);
  }
  /** Place -1 is the small bites of a past day. */
  function openPicker(place: number) {
    pickerTrigger.current = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    setSlot(place);
  }
  function closePicker() {
    setSlot(null);
    setPickerSearch('');
    pickerTrigger.current?.focus();
  }

  if (!doc) return <main className="flex h-screen items-center justify-center bg-background p-6 text-text-primary">
    <div role="status">
      {error ?? 'Loading Macaron…'}
      {error && <button className={`${button} ml-2`} onClick={retry}>Retry loading</button>}
    </div>
  </main>;

  const { tasks, ideas } = doc;
  const day = view === 'Today' && viewDate ? getDay(doc, viewDate) : doc.day;
  const future = day.date > doc.day.date;
  const past = day.date < doc.day.date;
  const dayTasks: Task[] = past ? [
    ...(day.snapshot ?? []),
    ...day.completions.filter(c => !day.snapshot?.some(t => t.id === c.taskId))
      .map(c => ({ id:c.taskId,title:c.title,done:true,category:c.category,parentId:tasks.find(t=>t.id===c.taskId)?.parentId })),
  ] : tasks;
  const savedFlavourFor = (task: Task) => day.completions.find(c => c.taskId===task.id)?.flavour ?? (past ? task.flavour : undefined) ?? taskFlavour(doc,task);
  // Only the selected macaron previews an unsaved color. Dismiss/Cancel
  // restores the committed artwork; Save updates the actual document.
  const flavourFor = (task: Task): Flavour => {
    // A step shows its main task's color, including an unsaved one.
    const main = past ? task : mainTask(tasks, task);
    if (main !== task) return flavourFor(main);
    const draft = task.id===selectedId && !past ? drafts.get(task.id) : undefined;
    return draftFlavour(task, draft, doc.categories ?? {}, savedFlavourFor(task));
  };
  function switchDay(delta: number) {
    if (form) setForm(null);
    const date = new Date(`${day.date}T12:00:00`);
    date.setDate(date.getDate()+delta);
    setViewDate(localDate(date)); setSlot(null); setSkip(null);
  }
  function resize(size: number) {
    if (day.slots.slice(size).some(k=>k!==null)) { explain('Empty the last row before shrinking the box.'); return; }
    act({type:'capacity',size},'Box size updated.'); setSlot(null);
  }
  const planned = day.slots.flatMap(taskId => dayTasks.filter(t => t.id === taskId && !t.done));
  const other = day.other.flatMap(taskId => dayTasks.filter(t => t.id === taskId));
  const recommendations = [...planned, ...other.filter(t=>!t.done)];
  const next = recommendations.find(t=>t.id===skip) ?? recommendations[0];
  // A past day's own planned tasks are already in its box, with Mark done.
  const available = past ? tasks.filter(t => !t.done && !day.slots.includes(t.id) && !day.other.includes(t.id)) : tasks.filter(t => !t.done && (day.closed || !day.slots.includes(t.id) && !day.other.includes(t.id)));
  const pickerTasks = [...(past ? tasks.filter(t => !t.done) : available), ...(past ? [] : other.filter(t => !t.done))].filter(t => t.title.toLowerCase().includes(pickerSearch.toLowerCase()));
  const extras = day.completions.filter(c => !c.planned);
  const capturedTask = tasks.find(t => t.id === capturedId);
  const formTask = tasks.find(t => t.id === selectedId);
  function ask(next: Question) {
    questionTrigger.current=document.activeElement instanceof HTMLElement?document.activeElement:null;
    setQuestion(next);
  }
  function dismissQuestion() {
    setQuestion(null);
    // The menu item may already have unmounted, so use the page heading
    // if the original trigger is no longer available.
    requestAnimationFrame(()=>{
      const trigger=questionTrigger.current;
      if(trigger?.isConnected && !trigger.closest('[inert]')) trigger.focus({preventScroll:true});
      else pageHeading.current?.focus({preventScroll:true});
    });
  }
  function requestDelete(taskId: string) {
    const task=tasks.find(t=>t.id===taskId&&!t.done);
    if(!task) return;
    ask({
      title:'Delete this task?', subject:{...task,flavour:savedFlavourFor(task)}, danger:true,
      confirmLabel:'Confirm delete', cancelLabel:'Keep task',
      description:tasks.some(t=>t.parentId===taskId)
        ? 'This task will be deleted. Its linked steps will remain as separate tasks.'
        : 'This task will be deleted from your tasks and planned boxes.',
      onConfirm:()=>{
        if(!act({type:'delete',id:taskId},'Task deleted.')) return;
        if(selectedId===taskId) finishForm(true);
        else setDrafts(current=>{const next=new Map(current);next.delete(taskId);return next;});
        if(skip===taskId)setSkip(null);
      },
    });
  }
  /** Past records change only after the user confirms the date. */
  function requestMark(task: Task, done: boolean) {
    const date=day.date, completion=day.completions.find(c=>c.taskId===task.id);
    if(!done&&!completion) return;
    ask({
      title:(done?'Was this done on ':'Not done on ')+formatDate(date)+'?', subject:{...task,done,flavour:savedFlavourFor(task)},
      confirmLabel:done?'Mark done':'Mark not done',
      description:done ? 'It will be recorded in that day’s box and leave your open tasks.' : 'Its record leaves that day and the task is open again.',
      onConfirm:()=>act({type:'amend',date,action:done
        ? {type:'complete',id:task.id,completionId:id()}
        : {type:'undo',completionId:completion!.id}}, done?'Recorded as done.':'Record removed.'),
    });
  }
  function requestRecord(title: string, place: number, task?: Task) {
    const date=day.date;
    const flavour=task?savedFlavourFor(task):chooseNewFlavour(doc!,Math.random());
    ask({
      title:'Add to '+formatDate(date)+'?', subject:{title,done:true,flavour}, confirmLabel:'Add to this day',
      description:task ? 'It will be recorded as done that day and leave your open tasks.' : 'It will be recorded as done that day.',
      onConfirm:()=>act({type:'amend',date,place:place<0?undefined:place,action:task
        ? {type:'complete',id:task.id,completionId:id()}
        : {type:'already',id:id(),completionId:id(),title,flavour}}, 'Recorded as done.'),
    });
  }
  const doneOn = (taskId: string) => collectionDays(doc).find(box=>box.completions.some(c=>c.taskId===taskId))?.date;
  const freePlace = day.slots.indexOf(null);
  // A full box takes one more task by adding a row, up to its largest size.
  const nextPlace = freePlace >= 0 ? freePlace : day.slots.length < MAX_PLACES ? day.slots.length : -1;
  const todayEstimate = [...planned, ...other.filter(t => !t.done)].reduce((sum, t) => sum + (t.estimateMinutes ?? 0), 0);
  const projects = [...new Set(tasks.map(t => t.project).filter((x): x is string => !!x))].sort();
  const searchMatches = (t: Task) => t.title.toLowerCase().includes(taskSearch.toLowerCase()) || !!t.notes?.toLowerCase().includes(taskSearch.toLowerCase());
  const matches = (t: Task) => (!project || (project === '__inbox' ? !t.project : t.project === project)) && searchMatches(t);

  // On Today the placement itself is the feedback; other views cannot show it.
  function plan(task: Task, place = nextPlace, show = view !== 'Today') {
    if (day.closed || place < 0) return;
    act({ type: 'plan', id: task.id, slot: place }, `Placed “${taskTitle(task.title)}” in your focus box.`, show);
  }
  function addOther(task: Task) {
    act({ type: 'other', id: task.id }, `Added “${taskTitle(task.title)}” to ${future ? 'this day' : 'today'}’s small bites.`, view !== 'Today');
  }
  function complete(task: Task, show = true) {
    act({ type: 'complete', id: task.id, completionId: id() }, `Accomplished: ${taskTitle(task.title)}`, show);
    if (skip === task.id) setSkip(null);
  }
  function undo(completionId: string) {
    act({ type: 'undo', completionId }, 'Completion undone. Your task is available again.');
  }
  function cycle() {
    if (!next || recommendations.length < 2) return;
    setSkip(recommendations[(recommendations.findIndex(t => t.id === next.id) + 1) % recommendations.length].id);
  }
  /** Where the dragged task lands when dropped on `target`, if that is the box. */
  function landingOn(task: Task, target: string) {
    if (view !== 'Today') return undefined;
    // A past box records the task in an empty place; it does not grow or swap.
    if (past) return task.done || !(target === 'focus-box' || target.startsWith('place-')) ? undefined
      : recordPlace(day, target === 'focus-box' ? null : Number(target.slice(6)));
    if (target === 'focus-box') return landingPlace(day, task, null);
    return target.startsWith('place-') ? landingPlace(day, task, Number(target.slice(6))) : undefined;
  }
  function stopDrag() {
    setDragId(null);
    setOverId('');
  }
  function dragEnd(event: DragEndEvent) {
    stopDrag();
    const task = tasks.find(t => t.id === event.active.id);
    const target = String(event.over?.id ?? '');
    if (!task) return;
    const inBox = target === 'focus-box' || target.startsWith('place-');
    if (past && view === 'Today') {
      // Asks first, naming the date; a full box records it as unplanned.
      if (!task.done && (inBox || target === 'small-bites')) requestRecord(task.title, inBox ? landingOn(task, target) ?? -1 : -1, task);
      return;
    }
    if (task.done && !inBox) {
      if (target === 'showcase' || target === 'small-bites')
        explain('Done tasks stay where they were finished. Undo it first to move it out.', day.completions.find(c => c.taskId === task.id)?.id);
      return;
    }
    if (target === 'showcase' && view === 'Today' && !day.closed) {
      if (day.slots.includes(task.id) || day.other.includes(task.id)) act({type:'return',id:task.id}, 'Returned to the showcase.');
      return;
    }
    if (view==='Today' && target==='small-bites' && !day.closed) { if(!day.other.includes(task.id)) addOther(task); return; }
    if (view === 'Calendar' && target.startsWith('calendar-')) {
      const date = target.slice(9);
      const schedule = scheduleAction(doc!, task.id, date);
      if (schedule) act(schedule, 'Scheduled “'+taskTitle(task.title)+'” for '+formatDate(date)+'.');
      return;
    }
    if (day.closed || !inBox) return;
    const to = landingOn(task, target);
    const from = day.slots.indexOf(task.id);
    if (to === undefined) {
      if (from < 0 && !task.done) explain('The box is at its largest size. Drop it in small bites instead.');
    } else if (from >= 0) act({ type: 'move', from, to }, 'Focus box rearranged.');
    else plan(task, to);
  }
  function requestSaved() {
    ask({
      title:'Load the other version?', confirmLabel:'Load other version', cancelLabel:'Stay here',
      description:'Changes on this page that were not saved will be lost. Export a backup first if you want to keep them.',
      onConfirm:()=>void takeSaved().then(loaded=>{
        if(loaded) setNotice({ text: 'Loaded the version from the other tab.', kind: 'done' });
        else explain('The other version could not be loaded. Nothing changed here.');
      }),
    });
  }
  /** Leaving the page drops the drafts, which are only kept while it is open. */
  function leave(e: MouseEvent) {
    if (!unsavedTasks.length || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
    e.preventDefault();
    ask({
      title:'Leave with unsaved edits?', confirmLabel:'Leave without saving', cancelLabel:'Stay here',
      description:'Not saved: '+unsavedTasks.map(t=>`“${taskTitle(t.title)}”`).join(', ')+'.',
      onConfirm:()=>void navigate('/'),
    });
  }
  function exportDocument() {
    const url = URL.createObjectURL(new Blob([JSON.stringify(doc, null, 2)], { type: 'application/json' }));
    const link = document.createElement('a');
    link.href = url;
    link.download = `macaron-${localDate()}.json`;
    document.body.append(link);
    link.click();
    link.remove();
    window.setTimeout(()=>URL.revokeObjectURL(url),1000);
  }
  async function importDocument(file: File) {
    try {
      const data: unknown = JSON.parse(await file.text());
      if (!isDocument(data)) throw new Error('Invalid backup');
      ask({
        title:'Restore this backup?', confirmLabel:'Replace everything',
        description:'It replaces every task, note and past box in this browser. Export a backup first if you want to keep them.',
        onConfirm:()=>{
        replace(data);
        setForm(null); setDrafts(new Map()); setSlot(null); setCapturedId(null); setImportError('');
        setNotice({ text: 'Backup restored.', kind: 'done' });
        },
      });
    } catch { setImportError('Could not read this Macaron backup. Your current tasks are unchanged.'); }
  }
  function capture(title: string) {
    const taskId = id();
    act({ type: 'add', id: taskId, title }, `Captured “${taskTitle(title)}”.`, true);
    setCapturedId(taskId);
    setFreshId(taskId);
  }
  function rowActions(task: Task, inOther = false) {
    const inFocus = day.slots.includes(task.id);
    const isOther = inOther || day.other.includes(task.id);
    const open = !task.done && !day.closed;
    const doneDate = task.done ? doneOn(task.id) : undefined;
    return <>
      {open && !inFocus && <button className={smallButton} disabled={nextPlace < 0} onClick={() => plan(task)}>
        {future ? 'Choose for this day' : 'Choose for today'}
      </button>}
      {open && !isOther && <button className={smallButton} onClick={() => addOther(task)}>
        {inFocus ? 'Move to small bites' : future ? 'Small bite for this day' : 'Small bite today'}
      </button>}
      {open && (inFocus || isOther) && <button className={smallButton}
        onClick={() => act({ type: 'return', id: task.id }, 'Returned to the showcase.', view !== 'Today')}>Return to showcase</button>}
      {open && !inFocus && !isOther && freePlace < 0 && <span className="px-3 text-xs text-text-secondary">{nextPlace < 0 ? 'The box is at its largest size' : 'Adds a row: every place is taken'}</span>}
      {past && !task.done && <button className={smallButton} onClick={() => requestRecord(task.title, freePlace, task)}>Done this day</button>}
      <button className={smallButton} onClick={() => openForm({ kind: 'edit', id: task.id })}>Edit details</button>
      {open && !future && <>
        <button className={smallButton} onClick={() => act({type:'start',id:task.id,started:!task.started})}>
          {task.started ? 'Mark not started' : 'Mark started'}
        </button>
        <button className={smallButton} onClick={() => complete(task)}>Complete</button>
      </>}
      {task.done && doneDate && doneDate < doc!.day.date && <button className={smallButton} onClick={() => openDay(doneDate)}>
        Open {shortDate(doneDate)} box
      </button>}
    </>;
  }
  const stepOf = (task: Task) => tasks.find(t => t.id === task.parentId)?.title;
  function renderTask(task: Task, allowDrag = true, mini = false) {
    if (past && mini) return <PastRow key={task.id} task={task} flavourFor={flavourFor} doneOn={doneOn} onMark={requestMark}/>;
    const completion = task.done && !day.closed ? day.completions.find(c => c.taskId === task.id) : undefined;
    const doneDate = task.done ? doneOn(task.id) : undefined;
    return <TaskRow key={task.id} overhead={mini} task={task} stepOf={stepOf(task)} selected={selectedId===task.id} unsaved={unsavedFor(task)}
      onDelete={!task.done ? ()=>requestDelete(task.id) : undefined}
      onUndo={completion && (() => undo(completion.id))}
      doneNote={doneDate ? 'Done ' + (doneDate === doc!.day.date ? 'today' : shortDate(doneDate)) : undefined}
      fresh={freshId === task.id} draggable={(past || !day.closed) && allowDrag}
      onEdit={() => openForm({ kind: 'edit', id: task.id })} flavour={flavourFor(task)}
      onComplete={!day.closed && !future ? () => complete(task) : undefined}>
      {rowActions(task)}
    </TaskRow>;
  }

  function renderSteps(task: Task) {
    const editable = !doc!.day.closed && !future && !past;
    return <Steps key={"steps-"+task.id} task={task} steps={tasks.filter(t=>t.parentId===task.id)} flavourFor={flavourFor}
      canComplete={editable}
      canUndo={step=>editable && doc!.day.completions.some(c=>c.taskId===step.id)}
      onAdd={title=>act({type:'step',id:id(),parentId:task.id,title},'Step added.')}
      // The step's own pastry shows it and reopens it; a pop-up would cover the next step.
      onComplete={t=>complete(t,false)}
      onUndo={t=>{const c=doc!.day.completions.find(c=>c.taskId===t.id);if(c)undo(c.id);}}
      onRename={(t,title)=>act({type:'edit',id:t.id,title})}
      onMove={(t,direction)=>act({type:'stepMove',id:t.id,direction})}
      onRemove={t=>ask({title:'Remove this step?',subject:{...t,flavour:savedFlavourFor(t)},danger:true,confirmLabel:'Remove step',cancelLabel:'Keep step',
        description:'The task itself stays as it is.',onConfirm:()=>act({type:'delete',id:t.id},'Step removed.')})}/>;
  }
  const inspector = (form || view==='Today' && !past && !future) ? <DetailsPanel
    form={form} task={formTask} closed={day.closed} next={next} canCycle={recommendations.length>=2}
    categories={doc.categories??{}} draft={formTask && drafts.get(formTask.id)}
    panelRef={inspectorPanel} headingRef={detailsHeading} recommendedHeadingRef={focusHeading}
    flavourFor={flavourFor} savedFlavourFor={savedFlavourFor} steps={renderSteps}
    onClose={()=>finishForm()}
    onDraft={(task,draft)=>setDrafts(current=>new Map(current).set(task.id,draft))}
    onSave={(task,details)=>{act({type:'edit',id:task.id,...details},'Task updated.');finishForm(true);}}
    onDiscard={()=>finishForm(true)}
    onDelete={requestDelete}
    onAlreadyDone={title=>{act({type:'already',id:id(),completionId:id(),title},'Accomplished: '+taskTitle(title),true);finishForm();}}
    onEditNext={taskId=>openForm({kind:'edit',id:taskId})}
    onCycle={cycle}/> : null;

  function chooseView(item: View) {
    setView(item); setForm(null); setSlot(null);
    if(item==='Today') setViewDate(null);
  }
  function openDay(date: string) { setForm(null); setViewDate(date); setView('Today'); setSlot(null); setSkip(null); }
  const showToday = () => { setForm(null); setViewDate(null); setSlot(null); setSkip(null); };
  const dayCount = future ? planned.length + other.length : day.completions.length;
  const dayCountLabel = future ? dayCount + " planned" : dayCount + " accomplished";
  const todayTasks = (t: Task) => day.slots.includes(t.id) || day.other.includes(t.id) || day.completions.some(c=>c.taskId===t.id);
  const statusMatches = (t: Task) => status === 'All' || status === 'Completed' && t.done || status === 'Open' && !t.done || status === 'Today' && todayTasks(t);
  const dragTask = tasks.find(t=>t.id===dragId);
  const undoId = notice?.undoId;

  return <DndContext sensors={sensors} collisionDetection={placeFirst} autoScroll={AUTO_SCROLL}
    onDragStart={e => { setDragId(String(e.active.id)); setLifted(liftedPastry(e.activatorEvent)); }} onDragOver={e => setOverId(String(e.over?.id ?? ''))} onDragCancel={stopDrag} onDragEnd={dragEnd}>
    <div data-dragging={dragId ? true : undefined} className="h-dvh overflow-y-auto bg-background text-text-primary">
      <header className="sticky top-0 z-20 border-b border-border bg-surface">
        <div className="mx-auto flex max-w-[1500px] flex-wrap items-center gap-3 px-4 py-3 sm:px-6">
          <Link to="/" title="Back to Petit Four" onClick={leave} className="flex items-center gap-3 transition-opacity hover:opacity-90">
            <MacaronIcon width={44}/><span className="font-serif text-xl font-semibold tracking-tight">Macaron</span>
          </Link>
          <nav aria-label="Macaron views"
            className="order-last flex w-full flex-wrap gap-1 border-t border-border pt-2 sm:order-none sm:ml-auto sm:w-auto sm:border-t-0 sm:pt-0">
            {(['Today','Tasks & categories','Calendar','Collection','Ideas'] as const).map(item => <button key={item}
              className={`rounded-lg px-3 py-2 text-sm font-medium transition-colors motion-reduce:transition-none ${view === item ? 'bg-primary/10 text-primary shadow-[inset_0_-2px_0_var(--color-primary)]' : 'text-text-secondary hover:bg-surface-hover hover:text-text-primary'}`}
              aria-current={view === item ? 'page' : undefined} onClick={() => chooseView(item)}>
              {VIEW_LABELS[item]}
            </button>)}
          </nav>
        </div>
      </header>
      <main className="mx-auto max-w-[1500px] space-y-5 px-4 py-5 sm:px-6">
        <QuickCapture onAdd={capture}/>
        <StorageNotice importError={importError} onExport={exportDocument} onImport={file=>void importDocument(file)}/>
        {error && <div role="alert" className="rounded-lg border border-framboise p-3 text-sm">
          {error}{conflict ? <>
            <button className={`${button} ml-2`} onClick={exportDocument}>Export this page</button>
            <button className={`${button} ml-2`} onClick={requestSaved}>Load other version</button>
          </> : <button className={`${button} ml-2`} onClick={retry}>Retry save</button>}
        </div>}
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <div>
            <div className="flex flex-wrap items-center gap-1 text-xs text-text-secondary">
              {view !== 'Today' && <span>{formatDate(day.date)}</span>}
              {view === 'Today' && <>
                <button type="button" aria-label="Previous day" title="Previous day" onClick={()=>switchDay(-1)} className={button + ' px-2'}>
                  <ChevronLeft size={16}/>
                </button>
                <DatePicker label="Choose box date" value={day.date}
                  onChange={date=>{if(date){setForm(null);setViewDate(date);setSlot(null);setSkip(null);}}}/>
                <button type="button" aria-label="Next day" title="Next day" onClick={()=>switchDay(1)} className={button + ' px-2'}>
                  <ChevronRight size={16}/>
                </button>
                {(future||past)&&<button className={smallButton} onClick={showToday}>Return to today</button>}
              </>}
            </div>
            <h1 ref={pageHeading} tabIndex={-1} className="mt-1 font-serif text-3xl tracking-tight sm:text-4xl">
              {view === 'Today' && (past || future) ? past ? 'Past day' : 'Planned day' : view}
              {' '}<span className="text-lg text-text-secondary">
                {view === 'Today' ? '· Mon Coffret' : view === 'Ideas' ? '· Le Carnet d’idées' : ''}
              </span>
            </h1>
          </div>
          {view === 'Today' && <div className="flex items-center gap-2 text-sm">
            <span className="flex items-center gap-1 rounded-full bg-pistache/10 px-3 py-1 text-pistache"
              title={dayCountLabel} aria-label={dayCountLabel}>
              {future
                ? <span aria-hidden="true" className="size-3 rounded-full border border-dashed border-current"/>
                : <Check size={15} aria-hidden="true"/>}
              {dayCount}
            </span>
            {todayEstimate > 0 && <span className="text-text-secondary">{todayEstimate} min remaining (estimated)</span>}
            {!future && !past && (day.closed
              ? <button className={button} onClick={() => act({ type: 'reopen' }, 'Today reopened.')}>Reopen today</button>
              : <button className={button} onClick={() => {
                if (form) setForm(null);
                act({ type: 'close' }, 'Day closed. Your accomplishments are in the collection.');
                setSlot(null);
              }}>Close day</button>)}
          </div>}
        </div>
        <div className={view!=='Today'&&form?'grid items-start gap-4 xl:grid-cols-[minmax(0,1fr)_minmax(300px,360px)]':''}>
          <div key={view} className="min-w-0 animate-in fade-in duration-200 motion-reduce:animate-none">
          {view === 'Today' && <TodayView day={day} past={past} future={future}
            returning={!past && !!dragTask && !dragTask.done && (day.slots.includes(dragTask.id) || day.other.includes(dragTask.id))}
            staying={!!dragTask?.done}
            biting={!!dragTask && !dragTask.done && !day.other.includes(dragTask.id)}
            showcaseTasks={available.filter(searchMatches)} taskSearch={taskSearch} onTaskSearch={setTaskSearch}
            onShowAllTasks={() => setView('Tasks & categories')}
            smallBites={other} extras={extras} dayTasks={dayTasks} renderTask={renderTask}
            overhead={overhead} onToggleOverhead={()=>setOverhead(v=>!v)}
            onAlreadyDone={past ? ()=>openPicker(-1) : !day.closed && !future ? ()=>openForm({kind:'already'}) : undefined}
            box={past ? <PastBox day={day} tasks={dayTasks} overhead={overhead} landing={dragTask && landingOn(dragTask, overId)} flavourFor={flavourFor} doneOn={doneOn}
              onMark={requestMark} onAdd={openPicker}/> : <TodayBox key={day.date} day={day} tasks={dayTasks} flavourFor={flavourFor} unsavedFor={unsavedFor} overhead={overhead} future={future}
              dragging={!!dragTask} landing={dragTask && landingOn(dragTask, overId)}
              onResize={resize} onStart={(taskId,started)=>act({type:'start',id:taskId,started})}
              onPick={openPicker}
              onReturn={taskId => act({ type: 'return', id: taskId }, 'Returned to the showcase.')}
              selectedId={selectedId} recommendedId={!form ? next?.id : undefined} onSelect={taskId => setSkip(taskId)}
              onUndo={undo} onMove={(from,to) => act({ type: 'move', from, to }, 'Place moved.')}
              onComplete={t => complete(t)} onDelete={requestDelete} onEdit={taskId => openForm({ kind:'edit', id:taskId })}
              onOther={taskId => { const t = tasks.find(t => t.id === taskId); if (t) addOther(t); }}/>}
            picker={slot !== null && (past || !day.closed) && <TaskPicker title={past ? 'What did you finish?' : undefined}
              onCreate={past ? title => { closePicker(); requestRecord(title, slot); } : undefined} panelRef={pickerPanel} inputRef={pickerInput}
              search={pickerSearch} onSearch={setPickerSearch} tasks={pickerTasks} flavourFor={flavourFor}
              onChoose={t => { closePicker(); if (past) requestRecord(t.title, slot, t); else plan(t,slot); }} onClose={closePicker}/>}
            inspector={inspector}/>}
          {view === 'Tasks & categories' && <section className={panel}>
            <details className="mb-4 rounded-xl border border-border p-3">
              <summary className="cursor-pointer font-medium text-primary">Categories <span className="text-sm text-text-secondary">· {Object.keys(doc.categories ?? {}).length}</span></summary>
              <div className="mt-3">
                <CategoryManager categories={doc.categories ?? {}}
                  onChange={(category,flavour)=>act({type:'categoryFlavour',category,flavour})}/>
              </div>
            </details>
            <div className="flex flex-wrap gap-2">
              <input aria-label="Search all tasks" placeholder="Search tasks" className={`${input} min-w-32 flex-1`} value={taskSearch}
                onChange={e => setTaskSearch(e.target.value)}/>
              <FilterSelect label="Filter project" value={project} onChange={setProject}
                options={[{value:'',label:'All projects'},{value:'__inbox',label:'Inbox'},...projects.map(p=>({value:p,label:p}))]}/>
              <FilterSelect label="Filter task status" value={status} onChange={setStatus}
                options={['Open','Today','Completed','All'].map(s=>({value:s,label:s}))}/>
            </div>
            {tasks.some(t => !t.done && t.dueDate) && <div className="mt-4 rounded-xl border border-border bg-background p-3">
              <h2 className="font-serif text-lg">Deadlines</h2>
              <div className="mt-2 flex flex-wrap gap-2">
                {tasks.filter(t => !t.done && t.dueDate).sort((a,b) => a.dueDate!.localeCompare(b.dueDate!)).map(t =>
                  <button key={t.id} className="rounded-lg border border-border bg-surface px-2 py-1 text-left text-xs hover:border-primary"
                    onClick={() => openForm({kind:'edit',id:t.id})}>
                    <span className={t.dueDate! < day.date ? 'text-framboise' : 'text-text-secondary'}>{t.dueDate}</span> · {taskTitle(t.title)}
                  </button>)}
              </div>
            </div>}
            <ul className="mt-4 grid gap-3 md:grid-cols-2">
              {tasks.filter(t => matches(t) && statusMatches(t)).map(t => renderTask(t,false))}
            </ul>
            {!tasks.length && <p className="mt-4 text-sm text-text-secondary">Add a task to start your notebook.</p>}
            {!!tasks.length && !tasks.some(t => matches(t) && statusMatches(t)) && <p className="mt-4 text-sm text-text-secondary">No tasks match these filters.</p>}
          </section>}
          {view === 'Calendar' && <Calendar selectedId={selectedId} unsavedFor={unsavedFor} flavourFor={flavourFor} doc={doc}
            onEdit={t => openForm({kind:'edit',id:t.id})} onDelete={t => requestDelete(t.id)}
            onOpenDay={openDay}/>}
          {view === 'Collection' && <Collection doc={doc} selectedDate={selectedBox} onSelect={setSelectedBox} onOpenDay={openDay}/>}
          {view === 'Ideas' && <IdeasNotebook ideas={ideas}
            onAdd={()=>{const noteId=id();act({type:'idea',id:noteId,title:'Untitled idea'});return noteId;}}
            onEdit={(noteId,title,body,topic)=>act({type:'ideaEdit',id:noteId,title,body,topic})}
            onPromote={noteId=>act({type:'promoteIdea',id:noteId,taskId:id()},'Idea promoted to a task.')}
            onRemove={note=>ask({title:'Remove this note?',subject:{title:note.title||'Untitled idea'},danger:true,confirmLabel:'Remove note',cancelLabel:'Keep note',
              description:note.taskId?'Its text will be deleted. The linked task stays.':'Its text will be deleted.',
              onConfirm:()=>act({type:'removeIdea',id:note.id},'Note removed.')})}/>}
          </div>
          {view!=='Today' && inspector}
        </div>
        <footer className="flex flex-wrap items-center gap-3 border-t border-border py-3 text-xs text-text-secondary">
          <span role="status">{saving ? 'Saving locally…' : error ? 'Save needs attention' : 'Saved in this browser'}</span>
          {unsavedTasks.length > 0 && <span className="text-framboise">
            Unsaved edits: {unsavedTasks.map(t => `“${taskTitle(t.title)}”`).join(', ')}
          </span>}
        </footer>
      </main>
      <div role="status" aria-live="polite"
        onMouseEnter={()=>setFeedbackHover(true)} onMouseLeave={()=>setFeedbackHover(false)}
        onFocus={()=>setFeedbackHover(true)} onBlur={e=>{if(!e.currentTarget.contains(e.relatedTarget))setFeedbackHover(false);}}
        className={`fixed inset-x-4 z-40 ${form ? 'top-24' : 'bottom-4'} mx-auto max-w-md ${popup ? '' : 'pointer-events-none'}`}>
        {notice?.kind === 'quiet' && <span className="sr-only">{notice.text}</span>}
        {popup && (notice || capturedTask) && <div className="animate-in fade-in rounded-xl border border-border bg-surface p-3 text-sm shadow-lg">
          <div className="flex items-center gap-2">
            {notice?.kind === 'info' ? <Info size={16} className="shrink-0 text-primary"/> : <Check size={16} className="shrink-0 text-pistache"/>}
            <span className="min-w-0 flex-1 break-words">{notice?.text ?? `Captured “${taskTitle(capturedTask?.title ?? '')}”`}</span>
            {undoId && !doc.day.closed && doc.day.completions.some(c=>c.id===undoId) &&
              <button className={smallButton} onClick={()=>undo(undoId)}>Undo</button>}
          </div>
          {capturedTask && !capturedTask.done && <div className="mt-1 flex flex-wrap gap-1">
            {!day.closed && !day.slots.includes(capturedTask.id) && nextPlace>=0 && <button className={smallButton} onClick={()=>{
              plan(capturedTask, nextPlace, false);
              setView('Today');
              // "Add to today" from another view must show today, not the last day viewed.
              if(!future)setViewDate(null);
              setCapturedId(null);
            }}>{future ? 'Add to this day' : 'Add to today'}</button>}
            {!day.closed && !day.other.includes(capturedTask.id) && <button className={smallButton}
              onClick={()=>{addOther(capturedTask);setCapturedId(null);}}>
              {future ? 'Small bite for this day' : 'Small bite today'}
            </button>}
            <button className={smallButton} onClick={()=>{openForm({kind:'edit',id:capturedTask.id});setCapturedId(null);}}>Edit</button>
            {!day.slots.includes(capturedTask.id)&&!day.other.includes(capturedTask.id)&&!form&&<button className={smallButton}
              onClick={()=>{act({type:'delete',id:capturedTask.id},'Capture undone.');setCapturedId(null);}}>
              Undo capture
            </button>}
          </div>}
        </div>}
      </div>
    </div>
    {question && <ConfirmDialog question={question} onCancel={dismissQuestion}
      onConfirm={()=>{question.onConfirm();dismissQuestion();}}/>}
    <DragOverlay className="pointer-events-none" modifiers={[centerOnPointer]} dropAnimation={prefersReducedMotion() ? null : landOnPastry}>{dragTask && <div data-drag-preview className="drop-shadow-lg" style={{ width: lifted.width }}>
      <BoxMacaron overhead={lifted.overhead} step={!!dragTask.parentId} done={dragTask.done} started={dragTask.started} flavour={flavourFor(dragTask)}/>
    </div>}</DragOverlay>
  </DndContext>;
}
