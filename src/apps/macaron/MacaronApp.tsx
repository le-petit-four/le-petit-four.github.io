import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { useBlocker } from 'react-router-dom';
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
import { draftFlavour, draftConflicts } from './components/editorDraft';
import { useDrafts } from './hooks/useDrafts';
import { TaskEditor } from './components/TaskEditor';
import { DetailsPanel, type Form } from './components/DetailsPanel';
import { TodayView, TaskPicker } from './components/TodayView';
import { FilterSelect } from './components/FilterSelect';
import { Calendar } from './components/Calendar';
import { Collection } from './components/Collection';
import { ConfirmDialog, type Question } from './components/ConfirmDialog';
import { PastBox, PastRow } from './components/PastBox';
import { DatePicker } from './components/DatePicker';
import { formatDate, shortDate, shortDateWithYear } from './components/calendarDates';
import { CategoryManager } from './components/CategoryManager';
import { UpdateNotice } from './components/UpdateNotice';
import { fieldNames } from './components/changeText';
import { changedTask } from './model/compare';
import { StorageNotice } from './components/StorageNotice';
import { dragActivation } from './components/useHoldGesture';
import { button, input, panel, smallButton } from './components/controls';
import { aheadRecord, chooseNewFlavour, collectionDays, getDay, landingPlace, localDate, mainTask, MAX_PLACES, recordPlace, scheduleAction, taskFlavour, type Action, type Flavour, type MacaronDocument, type Task } from './model/day';
import { Steps } from './components/Steps';
import { IdeasNotebook } from './components/IdeasNotebook';
import { readDocument } from './model/validate';
import { ErrorBoundary } from '../../shared/ui/ErrorBoundary';
import { StoredExport } from './components/StoredExport';
import { canShareBackup, downloadJson, shareBackup } from './components/download';
import { taskTitle } from './components/taskTitle';
import { useLocale } from '../../shared/i18n/LocaleContext';
import { splitLocalePath } from '../../shared/i18n/locale';
import { AppBrand, HEADER_MARK, headerRow } from '../../shared/ui/AppBrand';
import { isImeKey } from '../../shared/ime';
import { LanguageSwitcher } from '../../shared/i18n/LanguageSwitcher';
import { FrenchName } from './components/FrenchName';
import { useKeyboardInset } from './hooks/useKeyboardInset';
import { useMessages } from './messages';

const VIEWS = ['box', 'tasks', 'calendar', 'collection', 'ideas'] as const;
type View = typeof VIEWS[number];
const STATUSES = ['open', 'today', 'completed', 'all'] as const;
type Status = typeof STATUSES[number];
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

/** What is shown when the page itself cannot be: the way to a copy of the saved work stays open. */
function Recovery() {
  const m = useMessages();
  return <main className="flex h-dvh items-center justify-center bg-background p-6 text-text-primary">
    <div role="alert" className="flex max-w-md flex-wrap items-center gap-2">
      <p className="w-full">{m.storage.crashed}</p>
      <StoredExport/>
      <button className={button} onClick={() => window.location.reload()}>{m.storage.reload}</button>
    </div>
  </main>;
}

export default function MacaronApp() {
  return <ErrorBoundary fallback={<Recovery/>}><MacaronPage/></ErrorBoundary>;
}

function MacaronPage() {
  const { doc, error, conflict, saving, repaired, dispatch, retry, replace, takeSaved, updates, dismissUpdates, currentDocument } = useMacaron();
  const locale = useLocale();
  const m = useMessages();
  const [view, setView] = useState<View>('box');
  const [openedForm, setForm] = useState<Form | null>(null);
  // Another tab may have deleted the task this panel was showing.
  const form = openedForm?.kind === 'edit' && doc && !doc.tasks.some(t => t.id === openedForm.id) ? null : openedForm;
  const [slot, setSlot] = useState<number | null>(null);
  const [skip, setSkip] = useState<string | null>(null);
  const [selectedBox, setSelectedBox] = useState<string | null>(null);
  const [question, setQuestion] = useState<Question | null>(null);
  const [notice, setNotice] = useState<Notice | null>(null);
  const keyboardCovers = useKeyboardInset();
  const capturedSubject = useRef<string | null>(null);
  const [capturedId, setCapturedId] = useState<string | null>(null);
  const [freshId, setFreshId] = useState<string | null>(null);
  const [pickerSearch, setPickerSearch] = useState('');
  const [taskSearch, setTaskSearch] = useState('');
  const [project, setProject] = useState('');
  const [status, setStatus] = useState<Status>('open');
  const [importError, setImportError] = useState(false);
  const [viewDate, setViewDate] = useState<string | null>(null);
  const [canShare] = useState(canShareBackup);
  const [overhead, setOverhead] = useState(false);
  const [feedbackHover, setFeedbackHover] = useState(false);
  const pickerPanel = useRef<HTMLDivElement>(null);
  const [dragId, setDragId] = useState<string | null>(null);
  const [overId, setOverId] = useState('');
  const [lifted, setLifted] = useState({ width: 80, overhead: false });
  const formTrigger = useRef<HTMLElement | null>(null);
  const questionTrigger = useRef<HTMLElement | null>(null);
  const pageHeading = useRef<HTMLHeadingElement>(null);
  const page = useRef<HTMLDivElement>(null);
  // Another view starts at its top, not where the last one was scrolled to.
  useLayoutEffect(() => { if (page.current) page.current.scrollTop = 0; }, [view]);
  const pickerTrigger = useRef<HTMLElement | null>(null);
  const pickerInput = useRef<HTMLInputElement>(null);
  const focusHeading = useRef<HTMLHeadingElement>(null);
  const detailsHeading = useRef<HTMLHeadingElement>(null);
  const inspectorPanel = useRef<HTMLElement>(null);
  const restoreFocus = useRef(false);
  const sensors = useSensors(useSensor(PointerSensor, { activationConstraint: dragActivation }));
  const { drafts, missing, unsavedFor, unsavedTasks, changeDraft, discardDraft, clearDrafts } = useDrafts(doc);
  const selectedId = form?.kind === 'edit' ? form.id : undefined;

  useEffect(() => {
    if (!form || !detailsHeading.current) return;
    // "Already done" starts in its title field; the details panel starts at its heading.
    if (form.kind === 'already') {
      inspectorPanel.current?.querySelector<HTMLInputElement>('[data-title-field]')?.focus();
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
    function key(e: KeyboardEvent) { if (e.key === 'Escape' && !isImeKey(e)) { setSlot(null); setPickerSearch(''); pickerTrigger.current?.focus(); } }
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
  // Not over the task picker, which it would partly cover.
  const popup = slot === null && (notice ? notice.kind !== 'quiet' : !!capturedId);
  useEffect(() => {
    // A focused button that goes away with its pop-up sends no blur: let the next pop-up close by itself.
    if (!popup) setFeedbackHover(false);
  }, [popup]);
  const wouldLose = unsavedTasks.length > 0 || !!doc && (saving || !!error);
  /**
   * Leaving the page (its home link, the browser's Back, any other link)
   * drops the drafts, which are only kept while it is open, and after a
   * failed save or a conflict the page holds the only copy of the latest
   * changes. A change of language is the same page and keeps both.
   */
  const blocker = useBlocker(({ currentLocation, nextLocation }) =>
    !!doc && (unsavedTasks.length > 0 || !!error) &&
    splitLocalePath(currentLocation.pathname).path !== splitLocalePath(nextLocation.pathname).path);
  const leaving = blocker.state === 'blocked';
  useEffect(() => {
    if (!leaving) return;
    ask({
      title:error ? m.ask.leaveUnsaved : m.ask.leave, confirmLabel:m.ask.leaveConfirm, cancelLabel:m.ask.stay,
      description:error ? m.ask.leaveUnsavedNote : m.ask.notSaved(unsavedTasks.map(t=>taskTitle(t.title))),
      onConfirm:()=>blocker.proceed?.(),
      onCancel:()=>blocker.reset?.(),
    });
  }, [leaving]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => {
    if (repaired) setNotice({ text: m.storage.repaired, kind: 'info' });
  }, [repaired]); // eslint-disable-line react-hooks/exhaustive-deps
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
    if (doc && view === 'box' && viewDate && viewDate > doc.day.date && (action.type === 'plan' || action.type === 'return' || action.type === 'other' || action.type === 'move' || action.type === 'capacity')) {
      applied=dispatch({type:'forDay',date:viewDate,action});
    } else applied=dispatch(action);
    // Deleted here, not by another tab: there is no draft to recover.
    if (applied && action.type === 'delete') discardDraft(action.id);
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
    if (discard && selectedId) discardDraft(selectedId);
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

  if (!doc) return <main className="flex h-dvh items-center justify-center bg-background p-6 text-text-primary">
    <div role="status" className="flex max-w-md flex-wrap items-center gap-2">
      <p className="w-full">{error ? m.storage.problems[error] : m.loading}</p>
      {error && <button className={button} onClick={retry}>{m.retryLoading}</button>}
      {error === 'unreadable' && <StoredExport/>}
    </div>
  </main>;

  const { tasks, ideas } = doc;
  const day = view === 'box' && viewDate ? getDay(doc, viewDate) : doc.day;
  const future = day.date > doc.day.date;
  const past = day.date < doc.day.date;
  const changedIds = new Set(updates.map(changedTask));
  const formTask = tasks.find(t => t.id === selectedId);
  const selectedDraft = formTask && drafts.get(formTask.id);
  const replaced = formTask && selectedDraft ? draftConflicts(formTask, selectedDraft, doc.categories ?? {}, taskFlavour(doc, formTask)) : [];
  const ahead = !!aheadRecord(doc, day.date);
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
    const draft = task.id===selectedId && !past ? drafts.get(task.id)?.changes : undefined;
    return draftFlavour(task, draft, doc.categories ?? {}, savedFlavourFor(task));
  };
  function switchDay(delta: number) {
    if (form) setForm(null);
    const date = new Date(`${day.date}T12:00:00`);
    date.setDate(date.getDate()+delta);
    setViewDate(localDate(date)); setSlot(null); setSkip(null);
  }
  function resize(size: number) {
    if (day.slots.slice(size).some(k=>k!==null)) { explain(m.box.emptyRowFirst); return; }
    act({type:'capacity',size},m.box.resized); setSlot(null);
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
  function ask(next: Question, select?: (value: MacaronDocument) => unknown) {
    questionTrigger.current=document.activeElement instanceof HTMLElement?document.activeElement:null;
    // A dialog can outlive its subject. Check the latest adopted copy even before React repaints.
    if (!select || !doc) { setQuestion(next); return; }
    const original = JSON.stringify(select(doc));
    setQuestion({ ...next, onConfirm: () => {
      const latest = currentDocument();
      if (!latest || original !== JSON.stringify(select(latest))) {
        explain(m.updates.reviewAgain);
        return;
      }
      next.onConfirm();
    } });
  }
  function deletionSubject(taskId: string) {
    return (value: MacaronDocument) => [
      value.tasks.filter(t => t.id === taskId || t.parentId === taskId),
      value.ideas.filter(i => i.taskId === taskId),
    ];
  }
  function dismissQuestion(confirmed = false) {
    if (!confirmed) question?.onCancel?.();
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
      title:m.ask.delete, subject:{...task,flavour:savedFlavourFor(task)}, danger:true,
      confirmLabel:m.ask.deleteConfirm, cancelLabel:m.ask.deleteKeep,
      description:tasks.some(t=>t.parentId===taskId)
        ? m.ask.deleteWithSteps
        : m.ask.deleteAlone,
      onConfirm:()=>{
        if(!act({type:'delete',id:taskId},m.task.deleted)) return;
        if(selectedId===taskId) finishForm();
        if(skip===taskId)setSkip(null);
      },
    }, deletionSubject(taskId));
  }
  /** The records of other days change only after the user confirms the date. */
  function requestMark(task: Task, done: boolean) {
    const date=day.date, completion=day.completions.find(c=>c.taskId===task.id);
    if(!done&&!completion) return;
    ask({
      title:(done?m.ask.wasDone:m.ask.notDone)(formatDate(date, locale)), subject:{...task,done,flavour:savedFlavourFor(task)},
      confirmLabel:done?m.markDone:m.markNotDone,
      description:done ? m.ask.willRecord : m.ask.willUnrecord,
      onConfirm:()=>act({type:'amend',date,action:done
        ? {type:'complete',id:task.id,completionId:id()}
        : {type:'undo',completionId:completion!.id}}, done?m.task.recorded:m.task.recordRemoved),
    }, value => [getDay(value, date), value.tasks.find(t => t.id === task.id)]);
  }
  function requestRecord(title: string, place: number, task?: Task) {
    const date=day.date;
    const flavour=task?savedFlavourFor(task):chooseNewFlavour(doc!,Math.random());
    ask({
      title:m.ask.addTo(formatDate(date, locale)), subject:{title,done:true,flavour}, confirmLabel:m.capture.addThisDay,
      description:task ? m.ask.addTask : m.ask.addNew,
      onConfirm:()=>act({type:'amend',date,place:place<0?undefined:place,action:task
        ? {type:'complete',id:task.id,completionId:id()}
        : {type:'already',id:id(),completionId:id(),title,flavour}}, m.task.recorded),
    }, value => [getDay(value, date), value.tasks.find(t => t.id === task?.id)]);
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
  function plan(task: Task, place = nextPlace, show = view !== 'box') {
    if (day.closed || place < 0) return;
    act({ type: 'plan', id: task.id, slot: place }, m.box.placed(taskTitle(task.title)), show);
  }
  function addOther(task: Task) {
    act({ type: 'other', id: task.id }, (future ? m.bites.addedThisDay : m.bites.addedToday)(taskTitle(task.title)), view !== 'box');
  }
  function complete(task: Task, show = true) {
    act({ type: 'complete', id: task.id, completionId: id() }, m.task.accomplished(taskTitle(task.title)), show);
    if (skip === task.id) setSkip(null);
  }
  function undo(completionId: string) {
    const recorded = future && tasks.find(t => t.id === day.completions.find(c => c.id === completionId)?.taskId);
    if (recorded) { requestMark(recorded, false); return; }
    act({ type: 'undo', completionId }, m.task.completionUndone);
  }
  function cycle() {
    if (!next || recommendations.length < 2) return;
    setSkip(recommendations[(recommendations.findIndex(t => t.id === next.id) + 1) % recommendations.length].id);
  }
  /** Where the dragged task lands when dropped on `target`, if that is the box. */
  function landingOn(task: Task, target: string) {
    if (view !== 'box') return undefined;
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
    if (past && view === 'box') {
      // Asks first, naming the date; a full box records it as unplanned.
      if (!task.done && (inBox || target === 'small-bites')) requestRecord(task.title, inBox ? landingOn(task, target) ?? -1 : -1, task);
      return;
    }
    if (task.done && !inBox) {
      if (target === 'showcase' || target === 'small-bites')
        explain(m.task.doneStaysUndo, day.completions.find(c => c.taskId === task.id)?.id);
      return;
    }
    if (target === 'showcase' && view === 'box' && !day.closed) {
      if (day.slots.includes(task.id) || day.other.includes(task.id)) act({type:'return',id:task.id}, m.showcase.returned);
      return;
    }
    if (view==='box' && target==='small-bites' && !day.closed) { if(!day.other.includes(task.id)) addOther(task); return; }
    if (view === 'calendar' && target.startsWith('calendar-')) {
      const date = target.slice(9);
      const schedule = scheduleAction(doc!, task.id, date);
      if (schedule) act(schedule, m.task.scheduled(taskTitle(task.title), formatDate(date, locale)));
      return;
    }
    if (day.closed || !inBox) return;
    const to = landingOn(task, target);
    const from = day.slots.indexOf(task.id);
    if (to === undefined) {
      if (from < 0 && !task.done) explain(m.box.fullDrop);
    } else if (from >= 0) act({ type: 'move', from, to }, m.box.rearranged);
    else plan(task, to);
  }
  function requestSaved() {
    ask({
      title:m.ask.loadOther, confirmLabel:m.storage.loadOther, cancelLabel:m.ask.stay,
      description:m.ask.loadOtherNote,
      onConfirm:()=>void takeSaved().then(loaded=>{
        if(loaded) setNotice({ text: m.storage.otherLoaded, kind: 'done' });
        else explain(m.storage.otherFailed);
      }),
    });
  }
  function exportDocument() {
    downloadJson(doc);
  }
  async function shareDocument() {
    if (await shareBackup(doc) === 'failed') explain(m.storage.shareFailed);
  }
  async function importDocument(file: File) {
    try {
      const read = readDocument(JSON.parse(await file.text()));
      if (!read) throw new Error('Invalid backup');
      ask({
        title:m.ask.restore, confirmLabel:m.ask.restoreConfirm,
        description:m.ask.restoreNote,
        onConfirm:()=>{
        // The page shows the backup at once; it is only called restored once it is saved. A failure shows as a save problem.
        void replace(read.doc).then(saved=>{
          if (saved) setNotice({ text: read.repaired ? m.storage.restoredRepaired : m.storage.restored, kind: 'done' });
        });
        setForm(null); clearDrafts(); setSlot(null); setCapturedId(null); setImportError(false);
        },
      }, value => value);
    } catch { setImportError(true); }
  }
  function capture(title: string) {
    const taskId = id();
    act({ type: 'add', id: taskId, title }, m.capture.captured(taskTitle(title)), true);
    const latest = currentDocument();
    capturedSubject.current = latest && JSON.stringify(deletionSubject(taskId)(latest));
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
        {future ? m.box.chooseThisDay : m.box.chooseToday}
      </button>}
      {open && !isOther && <button className={smallButton} onClick={() => addOther(task)}>
        {inFocus ? m.bites.move : future ? m.bites.thisDay : m.bites.today}
      </button>}
      {open && (inFocus || isOther) && <button className={smallButton}
        onClick={() => act({ type: 'return', id: task.id }, m.showcase.returned, view !== 'box')}>{m.showcase.return}</button>}
      {open && !inFocus && !isOther && freePlace < 0 && <span className="px-3 text-xs text-text-secondary">{nextPlace < 0 ? m.box.full : m.box.addsRow}</span>}
      {past && !task.done && <button className={smallButton} onClick={() => requestRecord(task.title, freePlace, task)}>{m.task.doneThisDay}</button>}
      <button className={smallButton} onClick={() => openForm({ kind: 'edit', id: task.id })}>{m.editDetails}</button>
      {open && !future && <>
        <button className={smallButton} onClick={() => act({type:'start',id:task.id,started:!task.started})}>
          {task.started ? m.markNotStarted : m.markStarted}
        </button>
        <button className={smallButton} onClick={() => complete(task)}>{m.complete}</button>
      </>}
      {task.done && doneDate && doneDate !== doc!.day.date && <button className={smallButton} onClick={() => openDay(doneDate)}>
        {m.box.openDated(shortDate(doneDate, locale))}
      </button>}
    </>;
  }
  const stepOf = (task: Task) => tasks.find(t => t.id === task.parentId)?.title;
  function renderTask(task: Task, allowDrag = true, mini = false) {
    if (past && mini) return <PastRow key={task.id} task={task} flavourFor={flavourFor} doneOn={doneOn} onMark={requestMark}/>;
    const completion = task.done && !day.closed ? day.completions.find(c => c.taskId === task.id) : undefined;
    const doneDate = task.done ? doneOn(task.id) : undefined;
    return <TaskRow key={task.id} overhead={mini} task={task} stepOf={stepOf(task)} selected={selectedId===task.id} unsaved={unsavedFor(task)} changed={changedIds.has(task.id)}
      onDelete={!task.done ? ()=>requestDelete(task.id) : undefined}
      onUndo={completion && (() => undo(completion.id))}
      doneNote={doneDate ? (doneDate === doc!.day.date ? m.doneToday : m.doneOn(shortDate(doneDate, locale))) : undefined}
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
      onAdd={title=>act({type:'step',id:id(),parentId:task.id,title},m.steps.added)}
      // The step's own pastry shows it and reopens it; a pop-up would cover the next step.
      onComplete={t=>complete(t,false)}
      onUndo={t=>{const c=doc!.day.completions.find(c=>c.taskId===t.id);if(c)undo(c.id);}}
      onRename={(t,title)=>act({type:'edit',id:t.id,title})}
      onMove={(t,direction)=>act({type:'stepMove',id:t.id,direction})}
      onRemove={t=>ask({title:m.ask.removeStep,subject:{...t,flavour:savedFlavourFor(t)},danger:true,confirmLabel:m.ask.removeStepConfirm,cancelLabel:m.ask.removeStepKeep,
        description:m.ask.removeStepNote,onConfirm:()=>act({type:'delete',id:t.id},m.steps.removed)}, deletionSubject(t.id))}/>;
  }
  const inspector = (form || view==='box' && !past && !future) ? <DetailsPanel
    form={form?.kind === 'edit' && !formTask ? null : form} task={formTask} closed={day.closed} next={next} canCycle={recommendations.length>=2}
    categories={doc.categories??{}} draft={selectedDraft?.changes}
    panelRef={inspectorPanel} headingRef={detailsHeading} recommendedHeadingRef={focusHeading}
    flavourFor={flavourFor} savedFlavourFor={savedFlavourFor} steps={renderSteps}
    replaced={replaced.length ? fieldNames(replaced, m, locale) : undefined}
    onClose={()=>finishForm()}
    onDraft={changeDraft}
    onSave={(task, details) => {
      if (currentDocument() !== doc) { explain(m.updates.reviewAgain); return; }
      if (act({type:'edit',id:task.id,...details},m.task.updated)) finishForm(true);
    }}
    onDiscard={()=>finishForm(true)}
    onDelete={requestDelete}
    onAlreadyDone={title=>{act({type:'already',id:id(),completionId:id(),title},m.task.accomplished(taskTitle(title)),true);finishForm();}}
    onEditNext={taskId=>openForm({kind:'edit',id:taskId})}
    onCycle={cycle}/> : null;

  function chooseView(item: View) {
    setView(item); setForm(null); setSlot(null);
    if(item==='box') setViewDate(null);
  }
  function openDay(date: string) { setForm(null); setViewDate(date); setView('box'); setSlot(null); setSkip(null); }
  const showToday = () => { setForm(null); setViewDate(null); setSlot(null); setSkip(null); };
  const dayCount = future ? planned.length + other.filter(t => !t.done).length : day.completions.length;
  const dayCountLabel = (future ? m.day.plannedCount : m.day.accomplishedCount)(dayCount);
  const todayTasks = (t: Task) => day.slots.includes(t.id) || day.other.includes(t.id) || day.completions.some(c=>c.taskId===t.id);
  const statusMatches = (t: Task) => status === 'all' || status === 'completed' && t.done || status === 'open' && !t.done || status === 'today' && todayTasks(t);
  const dragTask = tasks.find(t=>t.id===dragId);
  const undoId = notice?.undoId;

  return <DndContext sensors={sensors} collisionDetection={placeFirst} autoScroll={AUTO_SCROLL}
    onDragStart={e => { setDragId(String(e.active.id)); setLifted(liftedPastry(e.activatorEvent)); }} onDragOver={e => setOverId(String(e.over?.id ?? ''))} onDragCancel={stopDrag} onDragEnd={dragEnd}>
    <div ref={page} data-dragging={dragId ? true : undefined} className="h-dvh overflow-y-auto bg-background text-text-primary">
      {/* On phones the brand row (56 px and a line) scrolls away and only the views stay. */}
      <header className="sticky top-0 max-sm:-top-[57px] z-20 border-b border-border bg-surface">
        <div className="mx-auto flex max-w-[1500px] flex-wrap items-center gap-x-3 px-4 sm:px-6">
          <div className={headerRow}>
            <AppBrand name="Macaron" mark={<MacaronIcon width={HEADER_MARK}/>} title={m.home}/>
          </div>
          <nav aria-label={m.viewsLabel}
            className="order-last flex w-full flex-wrap gap-1 border-t border-border py-2 sm:order-none sm:ml-auto sm:w-auto sm:border-t-0 sm:py-0">
            {VIEWS.map(item => <button key={item}
              className={`touch:min-h-11 rounded-lg px-3 py-2 text-sm font-medium transition-colors motion-reduce:transition-none ${view === item ? 'bg-primary/10 text-primary shadow-[inset_0_-2px_0_var(--color-primary)]' : 'text-text-secondary hover:bg-surface-hover hover:text-text-primary'}`}
              aria-current={view === item ? 'page' : undefined} onClick={() => chooseView(item)}>
              {m.views[item]}
            </button>)}
          </nav>
        </div>
        {updates.length > 0 && <UpdateNotice changes={updates} onDismiss={dismissUpdates}/>}
      </header>
      <main className="mx-auto max-w-[1500px] space-y-5 px-4 py-5 sm:px-6">
        {missing.map(({ task, changes }) => {
          function dismiss() {
            discardDraft(task.id);
            if (task.id === selectedId) setForm(null);
          }
          return <section key={task.id} className={panel + ' border-framboise'}>
            <p role="alert" className="mb-3 break-words">{m.updates.missing(taskTitle(task.title))}</p>
            <TaskEditor task={task} draft={changes} categories={doc.categories ?? {}} savedFlavour={taskFlavour(doc, task)}
              onDraft={changes => changeDraft(task, changes)} saveLabel={m.updates.recover} cancelLabel={m.updates.discard}
              onCancel={() => ask({ title: m.updates.discard, description: m.updates.discardNote, danger: true,
                confirmLabel: m.updates.discard, onConfirm: dismiss })}
              onSave={details => {
                if (act({ type: 'recover', task, edits: { type: 'edit', id: id(), ...details } }, m.task.updated, true)) dismiss();
              }}/>
          </section>;
        })}
        <QuickCapture onAdd={capture}/>
        <StorageNotice importError={importError} onExport={exportDocument} onShare={canShare ? ()=>void shareDocument() : undefined} onImport={file=>void importDocument(file)}/>
        {error && <div role="alert" className="rounded-lg border border-framboise p-3 text-sm">
          {m.storage.problems[error]}{conflict ? <>
            <button className={`${button} ml-2`} onClick={exportDocument}>{m.storage.exportPage}</button>
            <button className={`${button} ml-2`} onClick={requestSaved}>{m.storage.loadOther}</button>
          </> : <button className={`${button} ml-2`} onClick={retry}>{m.storage.retrySave}</button>}
        </div>}
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <div>
            <div className="flex flex-wrap items-center gap-1 text-xs text-text-secondary">
              {view !== 'box' && <span>{formatDate(day.date, locale)}</span>}
              {view === 'box' && <>
                <button type="button" aria-label={m.day.previous} title={m.day.previous} onClick={()=>switchDay(-1)} className={button + ' px-2'}>
                  <ChevronLeft size={16}/>
                </button>
                <DatePicker label={m.day.choose} value={day.date}
                  onChange={date=>{if(date){setForm(null);setViewDate(date);setSlot(null);setSkip(null);}}}/>
                <button type="button" aria-label={m.day.next} title={m.day.next} onClick={()=>switchDay(1)} className={button + ' px-2'}>
                  <ChevronRight size={16}/>
                </button>
                {(future||past)&&<button className={smallButton} onClick={showToday}>{m.day.returnToToday}</button>}
              </>}
            </div>
            <h1 ref={pageHeading} tabIndex={-1} className="mt-1 font-serif text-3xl tracking-tight sm:text-4xl">
              {view === 'box' && (past || future) ? past ? m.day.past : m.day.planned : view === 'box' ? m.today : m.views[view]}
              {' '}{(view === 'box' || view === 'ideas') && <FrenchName name={view} className="text-lg"/>}
            </h1>
          </div>
          {view === 'box' && <div className="flex items-center gap-2 text-sm">
            <span className="flex items-center gap-1 rounded-full bg-pistache/10 px-3 py-1 text-pistache"
              title={dayCountLabel} aria-label={dayCountLabel}>
              {future
                ? <span aria-hidden="true" className="size-3 rounded-full border border-dashed border-current"/>
                : <Check size={15} aria-hidden="true"/>}
              {dayCount}
            </span>
            {todayEstimate > 0 && <span className="text-text-secondary">{m.day.remaining(todayEstimate)}</span>}
            {!future && !past && (day.closed
              ? <button className={button} onClick={() => act({ type: 'reopen' }, m.day.reopened)}>{m.day.reopen}</button>
              : <button className={button} onClick={() => {
                if (form) setForm(null);
                act({ type: 'close' }, m.day.closed);
                setSlot(null);
              }}>{m.day.close}</button>)}
          </div>}
        </div>
        <div className={view!=='box'&&form?'grid items-start gap-4 xl:grid-cols-[minmax(0,1fr)_minmax(300px,360px)]':''}>
          <div key={view} className="min-w-0 animate-in fade-in duration-200 motion-reduce:animate-none">
          {view === 'box' && <TodayView day={day} past={past} future={future} ahead={ahead}
            returning={!past && !!dragTask && !dragTask.done && (day.slots.includes(dragTask.id) || day.other.includes(dragTask.id))}
            staying={!!dragTask?.done}
            biting={!!dragTask && !dragTask.done && !day.other.includes(dragTask.id)}
            showcaseTasks={available.filter(searchMatches)} taskSearch={taskSearch} onTaskSearch={setTaskSearch}
            onShowAllTasks={() => setView('tasks')}
            smallBites={other} extras={extras} dayTasks={dayTasks} renderTask={renderTask}
            overhead={overhead} onToggleOverhead={()=>setOverhead(v=>!v)}
            onAlreadyDone={past ? ()=>openPicker(-1) : !day.closed && !future ? ()=>openForm({kind:'already'}) : undefined}
            box={past ? <PastBox day={day} tasks={dayTasks} overhead={overhead} landing={dragTask && landingOn(dragTask, overId)} flavourFor={flavourFor} doneOn={doneOn}
              onMark={requestMark} onAdd={openPicker}/> : <TodayBox key={day.date} day={day} tasks={dayTasks} flavourFor={flavourFor} unsavedFor={unsavedFor} changedFor={t=>changedIds.has(t.id)} overhead={overhead} future={future}
              dragging={!!dragTask} landing={dragTask && landingOn(dragTask, overId)}
              onResize={resize} onStart={(taskId,started)=>act({type:'start',id:taskId,started})}
              onPick={openPicker}
              onReturn={taskId => act({ type: 'return', id: taskId }, m.showcase.returned)}
              selectedId={selectedId} recommendedId={!form ? next?.id : undefined} onSelect={taskId => setSkip(taskId)}
              onUndo={undo} onMove={(from,to) => act({ type: 'move', from, to }, m.box.placeMoved)}
              onComplete={t => complete(t)} onDelete={requestDelete} onEdit={taskId => openForm({ kind:'edit', id:taskId })}
              onOther={taskId => { const t = tasks.find(t => t.id === taskId); if (t) addOther(t); }}/>}
            picker={slot !== null && (past || !day.closed) && <TaskPicker title={past ? m.picker.finished : undefined}
              onCreate={past ? title => { closePicker(); requestRecord(title, slot); } : undefined} panelRef={pickerPanel} inputRef={pickerInput}
              search={pickerSearch} onSearch={setPickerSearch} tasks={pickerTasks} flavourFor={flavourFor}
              onChoose={t => { closePicker(); if (past) requestRecord(t.title, slot, t); else plan(t,slot); }} onClose={closePicker}/>}
            inspector={inspector}/>}
          {view === 'tasks' && <section className={panel}>
            <details className="mb-4 rounded-xl border border-border p-3">
              <summary className="cursor-pointer font-medium text-primary">{m.tasks.categories} <span className="text-sm text-text-secondary">· {Object.keys(doc.categories ?? {}).length}</span></summary>
              <div className="mt-3">
                <CategoryManager categories={doc.categories ?? {}}
                  onChange={(category,flavour)=>act({type:'categoryFlavour',category,flavour})}/>
              </div>
            </details>
            <div className="flex flex-wrap gap-2">
              <input aria-label={m.tasks.search} placeholder={m.searchTasks} className={`${input} min-w-32 flex-1`} value={taskSearch}
                onChange={e => setTaskSearch(e.target.value)}/>
              <FilterSelect label={m.tasks.filterProject} value={project} onChange={setProject}
                options={[{value:'',label:m.tasks.allProjects},{value:'__inbox',label:m.tasks.inbox},...projects.map(p=>({value:p,label:p}))]}/>
              <FilterSelect label={m.tasks.filterStatus} value={status} onChange={s => setStatus(s as Status)}
                options={STATUSES.map(s=>({value:s,label:m.statuses[s]}))}/>
            </div>
            {tasks.some(t => !t.done && t.dueDate) && <div className="mt-4 rounded-xl border border-border bg-background p-3">
              <h2 className="font-serif text-lg">{m.tasks.deadlines}</h2>
              <div className="mt-2 flex flex-wrap gap-2">
                {tasks.filter(t => !t.done && t.dueDate).sort((a,b) => a.dueDate!.localeCompare(b.dueDate!)).map(t =>
                  <button key={t.id} className="rounded-lg border border-border bg-surface px-2 py-1 text-left text-xs hover:border-primary"
                    onClick={() => openForm({kind:'edit',id:t.id})}>
                    <span className={t.dueDate! < day.date ? 'text-framboise' : 'text-text-secondary'}>{shortDateWithYear(t.dueDate!, locale)}</span> · {taskTitle(t.title)}
                  </button>)}
              </div>
            </div>}
            <ul className="mt-4 grid gap-3 md:grid-cols-2">
              {tasks.filter(t => matches(t) && statusMatches(t)).map(t => renderTask(t,false))}
            </ul>
            {!tasks.length && <p className="mt-4 text-sm text-text-secondary">{m.tasks.empty}</p>}
            {!!tasks.length && !tasks.some(t => matches(t) && statusMatches(t)) && <p className="mt-4 text-sm text-text-secondary">{m.tasks.noMatch}</p>}
          </section>}
          {view === 'calendar' && <Calendar selectedId={selectedId} unsavedFor={unsavedFor} changedFor={t=>changedIds.has(t.id)} flavourFor={flavourFor} doc={doc}
            onEdit={t => openForm({kind:'edit',id:t.id})} onDelete={t => requestDelete(t.id)}
            onOpenDay={openDay}/>}
          {view === 'collection' && <Collection doc={doc} selectedDate={selectedBox} onSelect={setSelectedBox} onOpenDay={openDay}/>}
          {view === 'ideas' && <IdeasNotebook ideas={ideas}
            onAdd={()=>{const noteId=id();act({type:'idea',id:noteId,title:m.ideas.untitled});return noteId;}}
            onEdit={(noteId,title,body,topic)=>act({type:'ideaEdit',id:noteId,title,body,topic})}
            onPromote={noteId=>act({type:'promoteIdea',id:noteId,taskId:id(),untitled:m.ideas.untitled},m.ideas.promoted)}
            onRemove={note=>ask({title:m.ask.removeNote,subject:{title:note.title||m.ideas.untitled},danger:true,confirmLabel:m.ask.removeNoteConfirm,cancelLabel:m.ask.removeNoteKeep,
              description:note.taskId?m.ask.removeNoteLinked:m.ask.removeNoteText,
              onConfirm:()=>act({type:'removeIdea',id:note.id},m.ideas.removed)}, value => value.ideas.find(i => i.id === note.id))}/>}
          </div>
          {view!=='box' && inspector}
        </div>
        <footer className="flex flex-wrap items-center gap-3 border-t border-border py-3 text-xs text-text-secondary">
          <span role="status">{saving ? m.storage.saving : error ? m.storage.failed : m.storage.saved}</span>
          {unsavedTasks.length > 0 && <span className="text-framboise">
            {m.storage.unsaved(unsavedTasks.map(t => taskTitle(t.title)))}
          </span>}
          <div className="sm:ml-auto"><LanguageSwitcher/></div>
        </footer>
      </main>
      <div role="status" aria-live="polite"
        onMouseEnter={()=>setFeedbackHover(true)} onMouseLeave={()=>setFeedbackHover(false)}
        onFocus={()=>setFeedbackHover(true)} onBlur={e=>{if(!e.currentTarget.contains(e.relatedTarget))setFeedbackHover(false);}}
        className={`fixed inset-x-4 z-40 ${form ? 'top-24' : 'bottom-4'} mx-auto max-w-md ${popup ? '' : 'pointer-events-none'}`}
        style={form || !keyboardCovers ? undefined : { bottom: keyboardCovers + 16 }}>
        {notice?.kind === 'quiet' && <span className="sr-only">{notice.text}</span>}
        {popup && (notice || capturedTask) && <div className="animate-in fade-in rounded-xl border border-border bg-surface p-3 text-sm shadow-lg">
          <div className="flex items-center gap-2">
            {notice?.kind === 'info' ? <Info size={16} className="shrink-0 text-primary"/> : <Check size={16} className="shrink-0 text-pistache"/>}
            <span className="min-w-0 flex-1 break-words">{notice?.text ?? m.capture.captured(taskTitle(capturedTask?.title ?? ''))}</span>
            {undoId && !doc.day.closed && doc.day.completions.some(c=>c.id===undoId) &&
              <button className={smallButton} onClick={()=>undo(undoId)}>{m.undo}</button>}
          </div>
          {capturedTask && !capturedTask.done && <div className="mt-1 flex flex-wrap gap-1">
            {!day.closed && !day.slots.includes(capturedTask.id) && nextPlace>=0 && <button className={smallButton} onClick={()=>{
              plan(capturedTask, nextPlace, false);
              setView('box');
              // "Add to today" from another view must show today, not the last day viewed.
              if(!future)setViewDate(null);
              setCapturedId(null);
            }}>{future ? m.capture.addThisDay : m.capture.addToday}</button>}
            {!day.closed && !day.other.includes(capturedTask.id) && <button className={smallButton}
              onClick={()=>{addOther(capturedTask);setCapturedId(null);}}>
              {future ? m.bites.thisDay : m.bites.today}
            </button>}
            <button className={smallButton} onClick={()=>{openForm({kind:'edit',id:capturedTask.id});setCapturedId(null);}}>{m.capture.edit}</button>
            {!day.slots.includes(capturedTask.id)&&!day.other.includes(capturedTask.id)&&!form&&<button className={smallButton}
              onClick={() => {
                const latest = currentDocument();
                if (!latest || capturedSubject.current !== JSON.stringify(deletionSubject(capturedTask.id)(latest))) {
                  explain(m.updates.reviewAgain);
                  return;
                }
                act({type:'delete',id:capturedTask.id},m.capture.undone);
              }}>
              {m.capture.undo}
            </button>}
          </div>}
        </div>}
      </div>
    </div>
    {question && <ConfirmDialog question={question} onCancel={()=>dismissQuestion()}
      onConfirm={()=>{question.onConfirm();dismissQuestion(true);}}/>}
    <DragOverlay className="pointer-events-none" modifiers={[centerOnPointer]} dropAnimation={prefersReducedMotion() ? null : landOnPastry}>{dragTask && <div data-drag-preview className="drop-shadow-lg" style={{ width: lifted.width }}>
      <BoxMacaron overhead={lifted.overhead} step={!!dragTask.parentId} done={dragTask.done} started={dragTask.started} flavour={flavourFor(dragTask)}/>
    </div>}</DragOverlay>
  </DndContext>;
}
