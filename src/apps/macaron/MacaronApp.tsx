import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowLeft, Check, ChevronLeft, ChevronRight } from 'lucide-react';
import { DndContext, DragOverlay, PointerSensor, pointerWithin, useSensor, useSensors, type DragEndEvent } from '@dnd-kit/core';
import MacaronIcon from '../../shared/logos/MacaronIcon';
import { useMacaron } from './hooks/useMacaron';
import { TodayBox } from './components/TodayBox';
import { BoxMacaron } from './components/BoxMacaron';
import { QuickCapture } from './components/QuickCapture';
import { TaskRow } from './components/TaskRow';
import { draftFlavour, type EditorDraft } from './components/editorDraft';
import { DetailsPanel, type Form } from './components/DetailsPanel';
import { TodayView, TaskPicker } from './components/TodayView';
import { FilterSelect } from './components/FilterSelect';
import { Calendar } from './components/Calendar';
import { Collection } from './components/Collection';
import { DeleteMacaronDialog } from './components/DeleteMacaronDialog';
import { DatePicker } from './components/DatePicker';
import { formatDate } from './components/calendarDates';
import { CategoryManager } from './components/CategoryManager';
import { StorageNotice } from './components/StorageNotice';
import { DRAG_DISTANCE } from './components/useHoldGesture';
import { button, input, panel, smallButton } from './components/controls';
import { getDay, localDate, taskFlavour, type Action, type Task } from './model/day';
import { Steps } from './components/Steps';
import { IdeasNotebook } from './components/IdeasNotebook';
import { isDocument } from './model/storage';

type View = 'Today' | 'All tasks' | 'Calendar' | 'Collection' | 'Ideas';
const id = () => crypto.randomUUID();

export default function MacaronApp() {
  const { doc, error, saving, dispatch, retry, replace } = useMacaron();
  const [view, setView] = useState<View>('Today');
  const [form, setForm] = useState<Form | null>(null);
  const [slot, setSlot] = useState<number | null>(null);
  const [skip, setSkip] = useState<string | null>(null);
  const [selectedBox, setSelectedBox] = useState<string | null>(null);
  const [deleting, setDeleting] = useState<string | null>(null);
  const [notice, setNotice] = useState('');
  const [undoNotice, setUndoNotice] = useState<string | null>(null);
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
  const formTrigger = useRef<HTMLElement | null>(null);
  const deleteTrigger = useRef<HTMLElement | null>(null);
  const pageHeading = useRef<HTMLHeadingElement>(null);
  const pickerTrigger = useRef<HTMLElement | null>(null);
  const pickerInput = useRef<HTMLInputElement>(null);
  const focusHeading = useRef<HTMLHeadingElement>(null);
  const detailsHeading = useRef<HTMLHeadingElement>(null);
  const inspectorPanel = useRef<HTMLElement>(null);
  const restoreFocus = useRef(false);
  const sensors = useSensors(useSensor(PointerSensor, { activationConstraint: { distance: DRAG_DISTANCE } }));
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
    if ((!notice && !capturedId) || (feedbackHover && (undoNotice || capturedId))) return;
    const duration = undoNotice ? 3500 : capturedId ? 3200 : 2200;
    const timer = window.setTimeout(() => { setNotice(''); setUndoNotice(null); setCapturedId(null); }, duration);
    return () => window.clearTimeout(timer);
  }, [notice, undoNotice, capturedId, feedbackHover]);
  useEffect(() => {
    if (!freshId) return;
    const timer = window.setTimeout(() => setFreshId(null), 260);
    return () => window.clearTimeout(timer);
  }, [freshId]);

  function act(action: Action, message?: string): boolean {
    let applied: boolean;
    if (doc && view === 'Today' && viewDate && viewDate > doc.day.date && (action.type === 'plan' || action.type === 'return' || action.type === 'other' || action.type === 'move' || action.type === 'capacity')) {
      applied=dispatch({type:'forDay',date:viewDate,action});
    } else applied=dispatch(action);
    if (applied && message) {
      if(action.type !== 'add') setCapturedId(null);
      setNotice(message);
      setUndoNotice(action.type === 'complete' || action.type === 'already' ? action.completionId : null);
    }
    return applied;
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
      .map(c => ({ id:c.taskId,title:c.title,done:true,category:c.category })),
  ] : tasks;
  const savedFlavourFor = (task: Task) => day.completions.find(c => c.taskId===task.id)?.flavour ?? (past ? task.flavour : undefined) ?? taskFlavour(doc,task);
  // Only the selected macaron previews an unsaved colour. Dismiss/Cancel
  // restores the committed artwork; Save updates the actual document.
  const flavourFor = (task: Task) => {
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
    if (day.slots.slice(size).some(k=>k!==null)) { setNotice('Return tasks from the last row before shrinking the box.'); return; }
    act({type:'capacity',size},'Box size updated.'); setSlot(null);
  }
  const planned = day.slots.flatMap(taskId => dayTasks.filter(t => t.id === taskId && !t.done));
  const other = day.other.flatMap(taskId => dayTasks.filter(t => t.id === taskId));
  const recommendations = [...planned, ...other.filter(t=>!t.done)];
  const next = recommendations.find(t=>t.id===skip) ?? recommendations[0];
  const available = past ? [] : tasks.filter(t => !t.done && (day.closed || !day.slots.includes(t.id) && !day.other.includes(t.id)));
  const pickerTasks = [...available, ...other.filter(t => !t.done)].filter(t => t.title.toLowerCase().includes(pickerSearch.toLowerCase()));
  const extras = day.completions.filter(c => !c.planned);
  const capturedTask = tasks.find(t => t.id === capturedId);
  const formTask = tasks.find(t => t.id === selectedId);
  const deleteTask = tasks.find(t => t.id === deleting && !t.done);
  function requestDelete(taskId: string) {
    if (!tasks.some(t=>t.id===taskId&&!t.done)) return;
    deleteTrigger.current=document.activeElement instanceof HTMLElement?document.activeElement:null;
    setDeleting(taskId);
  }
  function dismissDelete() {
    setDeleting(null);
    // The menu item may already have unmounted, so use the page heading
    // if the original trigger is no longer available.
    requestAnimationFrame(()=>{
      const trigger=deleteTrigger.current;
      if(trigger?.isConnected && !trigger.closest('[inert]')) trigger.focus({preventScroll:true});
      else pageHeading.current?.focus({preventScroll:true});
    });
  }
  function confirmDelete() {
    if(!deleteTask)return;
    if(act({type:'delete',id:deleteTask.id},'Macaron deleted.')){
      if(selectedId===deleteTask.id) finishForm(true);
      else setDrafts(current=>{const next=new Map(current);next.delete(deleteTask.id);return next;});
      if(skip===deleteTask.id)setSkip(null);
    }
    dismissDelete();
  }
  const freePlace = day.slots.indexOf(null);
  const todayEstimate = [...planned, ...other.filter(t => !t.done)].reduce((sum, t) => sum + (t.estimateMinutes ?? 0), 0);
  const projects = [...new Set(tasks.map(t => t.project).filter((x): x is string => !!x))].sort();
  const searchMatches = (t: Task) => t.title.toLowerCase().includes(taskSearch.toLowerCase()) || !!t.notes?.toLowerCase().includes(taskSearch.toLowerCase());
  const matches = (t: Task) => (!project || (project === '__inbox' ? !t.project : t.project === project)) && searchMatches(t);

  function plan(task: Task, place = freePlace) {
    if (day.closed || place < 0) return;
    act({ type: 'plan', id: task.id, slot: place }, `Placed “${task.title}” in your focus box.`);
  }
  function addOther(task: Task) {
    act({ type: 'other', id: task.id }, `Added “${task.title}” to today’s small bites.`);
  }
  function complete(task: Task) {
    act({ type: 'complete', id: task.id, completionId: id() }, `Accomplished: ${task.title}`);
    if (skip === task.id) setSkip(null);
  }
  function undo(completionId: string) {
    act({ type: 'undo', completionId }, 'Completion undone. Your task is available again.');
  }
  function cycle() {
    if (!next || recommendations.length < 2) return;
    setSkip(recommendations[(recommendations.findIndex(t => t.id === next.id) + 1) % recommendations.length].id);
  }
  function dragEnd(event: DragEndEvent) {
    setDragId(null);
    const task = tasks.find(t => t.id === event.active.id);
    const target = String(event.over?.id ?? '');
    if (!task || task.done) return;
    if (target === 'showcase' && view === 'Today' && !day.closed) {
      if (day.slots.includes(task.id) || day.other.includes(task.id)) act({type:'return',id:task.id}, 'Returned to the showcase.');
      return;
    }
    if (view==='Today' && target==='small-bites' && !day.closed) { if(!day.other.includes(task.id)) addOther(task); return; }
    if (view === 'Calendar' && target.startsWith('calendar-')) {
      const date = target.slice(9);
      const destination = getDay(doc!,date);
      if (date < doc!.day.date || destination.closed || destination.slots.includes(task.id) || destination.other.includes(task.id)) return;
      dispatch({type:'forDay',date,action:{type:'other',id:task.id}});
      setNotice('Scheduled “'+task.title+'” for '+formatDate(date)+'.');
      setUndoNotice(null); setCapturedId(null);
      return;
    }
    if (day.closed || !target.startsWith('place-')) return;
    const to = Number(target.slice(6));
    const from = day.slots.indexOf(task.id);
    if (from >= 0 && from !== to) act({ type: 'move', from, to }, 'Focus box rearranged.');
    else if (from === -1 && day.slots[to] === null) plan(task, to);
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
      if (window.confirm('Replace the tasks and collection on this device with this backup?')) {
        replace(data);
        setForm(null); setDeleting(null); setDrafts(new Map()); setSlot(null); setCapturedId(null); setImportError('');
        setNotice('Backup restored.');
      }
    } catch { setImportError('Could not read this Macaron backup. Your current tasks are unchanged.'); }
  }
  function capture(title: string) {
    const taskId = id();
    act({ type: 'add', id: taskId, title }, `Captured “${title}”.`);
    setCapturedId(taskId);
    setFreshId(taskId);
  }
  function rowActions(task: Task, inOther = false) {
    const inFocus = day.slots.includes(task.id);
    const isOther = inOther || day.other.includes(task.id);
    const open = !task.done && !day.closed;
    return <>
      {open && !inFocus && <button className={smallButton} disabled={freePlace < 0} onClick={() => plan(task)}>
        {future ? 'Choose for this day' : 'Choose for today'}
      </button>}
      {open && !isOther && <button className={smallButton} onClick={() => addOther(task)}>
        {inFocus ? 'Move to small bites' : future ? 'Small bite for this day' : 'Small bite today'}
      </button>}
      {open && (inFocus || isOther) && <button className={smallButton}
        onClick={() => act({ type: 'return', id: task.id }, 'Returned to list.')}>Return</button>}
      {open && !inFocus && !isOther && freePlace < 0 && <span className="text-xs text-text-secondary">Focus box full</span>}
      <button className={smallButton} onClick={() => openForm({ kind: 'edit', id: task.id })}>Edit</button>
      {open && !future && <>
        <button className={smallButton} onClick={() => act({type:'start',id:task.id,started:!task.started})}>
          {task.started ? 'Mark not started' : 'Mark started'}
        </button>
        <button className={smallButton} onClick={() => complete(task)}>Complete</button>
      </>}
      {task.done && !day.closed && day.completions.filter(c => c.taskId === task.id).map(c =>
        <button key={c.id} className={smallButton} onClick={() => undo(c.id)}>Undo</button>)}
      {!task.done && <button className={smallButton+' text-framboise'} onClick={()=>requestDelete(task.id)}>Delete macaron</button>}
    </>;
  }
  function renderTask(task: Task, allowDrag = true, mini = false) {
    if (past) return <li key={task.id} className="flex items-center gap-2 rounded-xl border border-border bg-surface p-3">
      <BoxMacaron small done={task.done} started={task.started} flavour={flavourFor(task)}/>
      <span className="min-w-0 break-words text-sm">{task.title}</span>
    </li>;
    return <TaskRow key={task.id} overhead={mini} task={task} selected={selectedId===task.id}
      onDelete={view==='All tasks' && !task.done ? ()=>requestDelete(task.id) : undefined}
      fresh={freshId === task.id} draggable={!day.closed && allowDrag}
      onEdit={() => openForm({ kind: 'edit', id: task.id })} flavour={flavourFor(task)}
      onComplete={!day.closed && !future ? () => complete(task) : undefined}>
      {rowActions(task)}
    </TaskRow>;
  }

  function renderSteps(task: Task) {
    const editable = !doc!.day.closed && !future && !past;
    return <Steps key={"steps-"+task.id} task={task} steps={tasks.filter(t=>t.parentId===task.id)}
      canComplete={editable}
      canUndo={step=>editable && doc!.day.completions.some(c=>c.taskId===step.id)}
      onAdd={title=>act({type:'step',id:id(),parentId:task.id,title},'Step added.')}
      onComplete={t=>complete(t)}
      onUndo={t=>{const c=doc!.day.completions.find(c=>c.taskId===t.id);if(c)undo(c.id);}}
      onRename={(t,title)=>act({type:'edit',id:t.id,title})}
      onMove={(t,direction)=>act({type:'stepMove',id:t.id,direction})}
      onRemove={t=>act({type:'delete',id:t.id},'Step removed.')}/>;
  }
  const inspector = (form || view==='Today' && !past && !future) ? <DetailsPanel
    form={form} task={formTask} closed={day.closed} next={next} canCycle={recommendations.length>=2}
    categories={doc.categories??{}} draft={formTask && drafts.get(formTask.id)}
    panelRef={inspectorPanel} headingRef={detailsHeading} recommendedHeadingRef={focusHeading}
    flavourFor={flavourFor} savedFlavourFor={savedFlavourFor} steps={renderSteps}
    onClose={()=>finishForm()}
    onDraft={(task,draft)=>setDrafts(current=>new Map(current).set(task.id,draft))}
    onSave={(task,details)=>{act({type:'edit',id:task.id,...details},'Macaron updated.');finishForm(true);}}
    onDiscard={()=>finishForm(true)}
    onDelete={requestDelete}
    onAlreadyDone={title=>{act({type:'already',id:id(),completionId:id(),title},'Accomplished: '+title);finishForm();}}
    onEditNext={taskId=>openForm({kind:'edit',id:taskId})}
    onCycle={cycle}/> : null;

  function chooseView(item: View) {
    setView(item); setForm(null); setDeleting(null); setSlot(null);
    if(item==='Today') setViewDate(null);
  }
  const showToday = () => { setForm(null); setViewDate(null); setSlot(null); setSkip(null); };
  const dayCount = future ? planned.length + other.length : day.completions.length;
  const dayCountLabel = future ? dayCount + " planned" : dayCount + " accomplished";
  const todayTasks = (t: Task) => day.slots.includes(t.id) || day.other.includes(t.id) || day.completions.some(c=>c.taskId===t.id);
  const statusMatches = (t: Task) => status === 'All' || status === 'Completed' && t.done || status === 'Open' && !t.done || status === 'Today' && todayTasks(t);
  const dragTask = tasks.find(t=>t.id===dragId);

  return <DndContext sensors={sensors} collisionDetection={pointerWithin}
    onDragStart={e => setDragId(String(e.active.id))} onDragCancel={() => setDragId(null)} onDragEnd={dragEnd}>
    <div className="h-dvh overflow-y-auto bg-background text-text-primary">
      <header className="sticky top-0 z-20 border-b border-border bg-surface">
        <div className="mx-auto flex max-w-[1500px] flex-wrap items-center gap-3 px-4 py-3 sm:px-6">
          <Link to="/" className="flex items-center gap-1 text-sm text-text-secondary hover:text-primary"><ArrowLeft size={16}/> Petit Four</Link>
          <span className="hidden h-7 border-l border-border sm:block" aria-hidden="true"/>
          <MacaronIcon width={40}/><span className="font-serif text-2xl italic">Macaron</span>
          <nav aria-label="Macaron views"
            className="order-last flex w-full flex-wrap gap-1 border-t border-border pt-2 sm:order-none sm:ml-auto sm:w-auto sm:border-t-0 sm:pt-0">
            {(['Today','All tasks','Calendar','Collection','Ideas'] as const).map(item => <button key={item}
              className={`rounded-lg px-3 py-2 text-sm font-medium transition-colors motion-reduce:transition-none ${view === item ? 'bg-primary/10 text-primary shadow-[inset_0_-2px_0_var(--color-primary)]' : 'text-text-secondary hover:bg-surface-hover hover:text-text-primary'}`}
              aria-current={view === item ? 'page' : undefined} onClick={() => chooseView(item)}>
              {item}
            </button>)}
          </nav>
        </div>
      </header>
      <main className="mx-auto max-w-[1500px] space-y-5 px-4 py-5 sm:px-6">
        <QuickCapture onAdd={capture}/>
        <StorageNotice importError={importError} onExport={exportDocument} onImport={file=>void importDocument(file)}/>
        {error && <div role="alert" className="rounded-lg border border-framboise p-3 text-sm">
          {error}<button className={`${button} ml-2`} onClick={retry}>Retry save</button>
        </div>}
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <div>
            <div className="flex flex-wrap items-center gap-1 text-xs text-text-secondary">
              {view === 'Today' && <button aria-label="Previous day" onClick={()=>switchDay(-1)} className="rounded p-1 hover:bg-surface-hover">
                <ChevronLeft size={17}/>
              </button>}
              {view !== 'Today' && <span>{formatDate(day.date)}</span>}
              {view === 'Today' && <>
                <button aria-label="Next day" onClick={()=>switchDay(1)} className="rounded p-1 hover:bg-surface-hover">
                  <ChevronRight size={17}/>
                </button>
                <DatePicker label="Choose box date" value={day.date}
                  onChange={date=>{if(date){setForm(null);setViewDate(date);setSlot(null);setSkip(null);}}}/>
                {(future||past)&&<button className={smallButton} onClick={showToday}>Return to today</button>}
              </>}
            </div>
            <h1 ref={pageHeading} tabIndex={-1} className="mt-1 font-serif text-3xl tracking-tight sm:text-4xl">
              {view === 'Today' && (past || future) ? past ? 'Past day' : 'Planned day' : view === 'All tasks' ? 'Showcase' : view}
              {' '}<span className="text-lg text-text-secondary">
                {view === 'Today' ? '· Mon Coffret' : view === 'All tasks' ? '· La Vitrine' : ''}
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
            returning={!!dragId && (day.slots.includes(dragId) || day.other.includes(dragId))}
            showcaseTasks={available.filter(searchMatches)} taskSearch={taskSearch} onTaskSearch={setTaskSearch}
            onShowAllTasks={() => setView('All tasks')}
            smallBites={other} extras={extras} dayTasks={dayTasks} renderTask={renderTask}
            overhead={overhead} onToggleOverhead={()=>setOverhead(v=>!v)}
            onAlreadyDone={!day.closed && !future ? ()=>openForm({kind:'already'}) : undefined}
            box={<TodayBox key={day.date} day={day} tasks={dayTasks} flavourFor={flavourFor} overhead={overhead} future={future}
              onResize={resize} onStart={(taskId,started)=>act({type:'start',id:taskId,started})}
              onPick={index => {
                pickerTrigger.current = document.activeElement instanceof HTMLElement ? document.activeElement : null;
                setSlot(index);
              }}
              onReturn={taskId => act({ type: 'return', id: taskId }, 'Returned to list.')}
              selectedId={selectedId} recommendedId={!form ? next?.id : undefined} onSelect={taskId => setSkip(taskId)}
              onUndo={undo} onMove={(from,to) => act({ type: 'move', from, to }, 'Place moved.')}
              onComplete={t => complete(t)} onDelete={requestDelete} onEdit={taskId => openForm({ kind:'edit', id:taskId })}
              onOther={taskId => { const t = tasks.find(t => t.id === taskId); if (t) addOther(t); }}/>}
            picker={slot !== null && !day.closed && <TaskPicker panelRef={pickerPanel} inputRef={pickerInput}
              search={pickerSearch} onSearch={setPickerSearch} tasks={pickerTasks} flavourFor={flavourFor}
              onChoose={t => { plan(t,slot); closePicker(); }} onClose={closePicker}/>}
            inspector={inspector}/>}
          {view === 'All tasks' && <section className={panel}>
            <details className="mb-4 rounded-xl border border-border p-3">
              <summary className="cursor-pointer font-medium text-primary">Categories &amp; flavours</summary>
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
                    <span className={t.dueDate! < day.date ? 'text-framboise' : 'text-text-secondary'}>{t.dueDate}</span> · {t.title}
                  </button>)}
              </div>
            </div>}
            <ul className="mt-4 grid gap-3 md:grid-cols-2">
              {tasks.filter(t => matches(t) && statusMatches(t)).map(t => renderTask(t,false))}
            </ul>
            {!tasks.length && <p className="mt-4 text-sm text-text-secondary">Add a task to start your notebook.</p>}
          </section>}
          {view === 'Calendar' && <Calendar selectedId={selectedId} flavourFor={flavourFor} doc={doc}
            onEdit={t => openForm({kind:'edit',id:t.id})}
            onOpenDay={date=>{setForm(null);setViewDate(date);setView('Today');setSlot(null);setSkip(null);}}/>}
          {view === 'Collection' && <Collection doc={doc} selectedDate={selectedBox} onSelect={setSelectedBox}/>}
          {view === 'Ideas' && <IdeasNotebook ideas={ideas}
            onAdd={()=>{const noteId=id();act({type:'idea',id:noteId,title:'Untitled idea'});return noteId;}}
            onEdit={(noteId,title,body,topic)=>act({type:'ideaEdit',id:noteId,title,body,topic})}
            onPromote={noteId=>act({type:'promoteIdea',id:noteId,taskId:id()},'Idea promoted to a task.')}
            onRemove={noteId=>act({type:'removeIdea',id:noteId},'Note removed.')}/>}
          </div>
          {view!=='Today' && inspector}
        </div>
        <footer className="flex flex-wrap items-center gap-3 border-t border-border py-3 text-xs text-text-secondary">
          <span role="status">{saving ? 'Saving locally…' : error ? 'Save needs attention' : 'Saved in this browser'}</span>
        </footer>
      </main>
      <div role="status" aria-live="polite"
        onMouseEnter={()=>setFeedbackHover(true)} onMouseLeave={()=>setFeedbackHover(false)}
        onFocus={()=>setFeedbackHover(true)} onBlur={e=>{if(!e.currentTarget.contains(e.relatedTarget))setFeedbackHover(false);}}
        className={`fixed inset-x-4 z-40 ${form ? 'top-24' : 'bottom-4'} mx-auto max-w-md ${notice || capturedTask ? '' : 'pointer-events-none'}`}>
        {(notice || capturedTask) && <div className="animate-in fade-in rounded-xl border border-border bg-surface p-3 text-sm shadow-lg">
          <div className="flex items-center gap-2">
            <Check size={16} className="shrink-0 text-pistache"/>
            <span className="min-w-0 flex-1 break-words">{notice || (capturedTask && `Captured “${capturedTask.title}”`)}</span>
            {undoNotice && !day.closed && day.completions.some(c=>c.id===undoNotice) &&
              <button className={smallButton} onClick={()=>undo(undoNotice)}>Undo</button>}
          </div>
          {capturedTask && !capturedTask.done && <div className="mt-1 flex flex-wrap gap-1">
            {!day.closed && !day.slots.includes(capturedTask.id) && freePlace>=0 && <button className={smallButton} onClick={()=>{
              plan(capturedTask);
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
    {deleteTask && <DeleteMacaronDialog key={deleteTask.id} task={deleteTask} flavour={savedFlavourFor(deleteTask)}
      hasSteps={tasks.some(t=>t.parentId===deleteTask.id)} onCancel={dismissDelete} onConfirm={confirmDelete}/>}
    {/* w-max: the overlay wrapper takes the pastry button's width, the card fits its title instead. */}
    <DragOverlay>{dragId && <div className="flex w-max max-w-72 items-center gap-3 rounded-xl border border-crust bg-surface p-3 shadow-lg">
      <BoxMacaron small done={!!dragTask?.done} started={dragTask?.started} flavour={dragTask ? taskFlavour(doc,dragTask) : undefined}/>
      <span className="min-w-0 max-w-44 break-words text-sm">{dragTask?.title}</span>
    </div>}</DragOverlay>
  </DndContext>;
}
