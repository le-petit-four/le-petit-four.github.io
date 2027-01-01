// @vitest-environment happy-dom
import { afterEach, describe, expect, it, vi } from 'vitest';
import { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { createMemoryRouter, RouterProvider } from 'react-router-dom';
import { emptyDocument, localDate, updateDocument } from '../../src/apps/macaron/model/day';
import MacaronApp from '../../src/apps/macaron/MacaronApp';

const storage = vi.hoisted(() => {
  class StorageError extends Error {
    readonly problem: string;
    constructor(problem: string) { super(problem); this.problem = problem; }
  }
  return {
    StorageError,
    ConflictError: class extends StorageError {},
    loadDocument: vi.fn(async (): Promise<unknown> => null),
    loadRaw: vi.fn(async (): Promise<unknown> => undefined),
    saveDocument: vi.fn(async () => {}),
    watchStore: vi.fn((_changed: () => void) => () => {}),
  };
});
vi.mock('../../src/apps/macaron/model/storage', () => storage);
/** Makes a part of the page throw while rendering, as an unforeseen fault in a saved document would. */
const fault = vi.hoisted(() => ({ on: false }));
vi.mock('../../src/apps/macaron/components/QuickCapture', async importActual => {
  const actual = await importActual<typeof import('../../src/apps/macaron/components/QuickCapture')>();
  return { QuickCapture: (props: Parameters<typeof actual.QuickCapture>[0]) => {
    if (fault.on) throw new Error('Render fault');
    return actual.QuickCapture(props);
  } };
});

(globalThis as typeof globalThis & { IS_REACT_ACT_ENVIRONMENT: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
let root: Root | undefined;
let host: HTMLDivElement | undefined;
let router: ReturnType<typeof createMemoryRouter> | undefined;

afterEach(() => {
  act(() => root?.unmount());
  host?.remove();
  root = undefined;
  host = undefined;
  vi.clearAllMocks();
});

async function mount() {
  host = document.createElement('div');
  document.body.append(host);
  root = createRoot(host);
  // The page is reached from the landing page, so Back has somewhere to go.
  router = createMemoryRouter([{ path: '/', element: <p>Landing page</p> }, { path: '/macaron', element: <MacaronApp /> }],
    { initialEntries: ['/', '/macaron'], initialIndex: 1 });
  await act(async () => { root?.render(<RouterProvider router={router!} />); });
}

function click(text: string) {
  const control = [...document.querySelectorAll('button')].find(b => b.textContent?.trim() === text);
  if (!control) throw new Error(`Missing button: ${text}`);
  act(() => control.click());
}

function enterTitle(title: string) {
  const field = document.querySelector('input')!;
  act(() => {
    Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')!.set!.call(field, title);
    field.dispatchEvent(new Event('input', { bubbles: true }));
  });
  act(() => { field.closest('form')!.dispatchEvent(new Event('submit', { bubbles: true, cancelable: true })); });
}

describe('Macaron page', () => {
  it('starts another view at its top, not where the last one was scrolled to', async () => {
    await mount();
    const page = host!.querySelector<HTMLElement>('.overflow-y-auto')!;
    page.scrollTop = 900;
    click('Calendar');
    expect(page.scrollTop).toBe(0);
  });

  it('takes the captured message away while the task picker is open', async () => {
    await mount();
    enterTitle('Return books');
    expect(host!.textContent).toContain('Undo capture');
    act(() => document.querySelector<HTMLButtonElement>('button[aria-label="Choose task for place 1"]')!.click());
    expect(host!.textContent).not.toContain('Undo capture');
  });

  it('captures, plans, completes and closes a day into the collection', async () => {
    await mount();
    enterTitle('Return books');
    click('Tasks & categories');
    act(() => document.querySelector<HTMLButtonElement>('button[aria-label="More options for Return books"]')!.click());
    click('Choose for today');
    click('Daily box');
    expect([...document.querySelectorAll('aside[aria-label="Recommended next"] button')].some(b=>b.textContent==='Done')).toBe(false);
    act(()=>document.querySelector<HTMLButtonElement>('[data-box-task]')!.click());
    expect(host?.textContent).toContain('Return books');
    click('Collection');
    expect(host?.textContent).toContain('1 accomplished');
    expect(host?.textContent).toContain('Live today');
    click('Daily box');
    click('Close day');
    click('Collection');
    expect(host?.textContent).toContain('1 accomplished');
    const box = [...document.querySelectorAll('button')].find(b => b.textContent?.includes('1 accomplished'))!;
    act(() => box.click());
    expect(host?.textContent).toContain('Return books');
    await act(async () => {});
    expect(storage.saveDocument).toHaveBeenCalled();
  });

  it('plans a captured task, makes a smaller step and undoes its completion', async () => {
    await mount();
    enterTitle('Prepare a sketch');
    click('Add to today');
    expect(host?.textContent).toContain('Recommended next');
    const step = document.querySelector('input[aria-label="A concrete next step"]') as HTMLInputElement;
    act(() => {
      Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')!.set!.call(step, 'Open the notebook');
      step.dispatchEvent(new Event('input', { bubbles: true }));
      step.closest('form')!.dispatchEvent(new Event('submit', { bubbles: true, cancelable: true }));
    });
    expect(host?.textContent).toContain('Prepare a sketch');
    act(() => document.querySelector<HTMLButtonElement>('button[aria-label="Complete step Open the notebook"]')!.click());
    expect(document.querySelector('[data-box-task][title="Started · hold to finish"]')).toBeTruthy();
    // The step shows its own result; a pop-up would cover the steps below it.
    expect([...document.querySelectorAll('button')].some(b => b.textContent === 'Undo')).toBe(false);
    act(() => document.querySelector<HTMLButtonElement>('button[aria-label="Reopen step Open the notebook"]')!.click());
    expect(document.querySelector('button[aria-label="Complete step Open the notebook"]')).toBeTruthy();
    expect(host?.textContent).toContain('Recommended next');
    await act(async () => {});
  });

  it('keeps capture available across views and clears it after saving', async () => {
    await mount();
    const field = document.querySelector('input[aria-label="New task title"]') as HTMLInputElement;
    expect(field).toBeTruthy();
    click('Tasks & categories');
    expect(document.querySelector('input[aria-label="New task title"]')).toBe(field);
    enterTitle('Plan the demo');
    expect(field.value).toBe('');
    expect(host?.textContent).toContain('Plan the demo');
    expect(document.activeElement).toBe(field);
    await act(async () => {});
  });
});

it('captures peripheral work, completes it, and offers visible undo without occupying a focus place', async () => {
  await mount();
  enterTitle('Wash the dishes');
  click('Small bite today');
  expect(host?.textContent).toContain('Petites bouchées');
  const complete = document.querySelector<HTMLButtonElement>('button[aria-label="Complete Wash the dishes"]')!;
  act(() => complete.click());
  expect(host?.textContent).toContain('Accomplished: Wash the dishes');
  expect(host?.textContent).toContain('0 / 3 places');
  click('Undo');
  expect(document.querySelector('button[aria-label="Complete Wash the dishes"]')).toBeTruthy();
  await act(async () => {});
});

it('opens an editor in context and preserves the draft across views', async () => {
  await mount();
  enterTitle('Draft report');
  click('Edit');
  const editor = document.querySelector('aside[aria-label="Task details"]')!;
  const field = editor.querySelector('form[aria-label="Edit task details"] input')!;
  act(() => {
    Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')!.set!.call(field, 'Revised draft');
    field.dispatchEvent(new Event('input', { bubbles: true }));
  });
  click('Calendar');
  expect(document.querySelector('aside[aria-label="Task details"]')).toBeNull();
  click('Tasks & categories');
  act(()=>document.querySelector<HTMLButtonElement>('[aria-label="Edit Draft report"]')!.click());
  expect(document.querySelector<HTMLInputElement>('aside[aria-label="Task details"] form[aria-label="Edit task details"] input')?.value).toBe('Revised draft');
  click('Save');
  expect(host?.textContent).toContain('Revised draft');
  await act(async () => {});
});

it('plans in the next day without occupying the current box, and expands deliberately', async () => {
  await mount();
  act(() => document.querySelector<HTMLButtonElement>('button[aria-label="Next day"]')!.click());
  expect(host?.textContent).toContain('Planned day');
  enterTitle('Tomorrow work');
  click('Add to this day');
  expect(host?.textContent).toContain('1 / 3 places');
  act(() => document.querySelector<HTMLButtonElement>('button[aria-label="Expand focus box"]')!.click());
  expect(host?.textContent).toContain('1 / 6 places');
  click('Return to today');
  expect(host?.textContent).toContain('0 / 3 places');
  act(() => document.querySelector<HTMLButtonElement>('button[aria-label="Next day"]')!.click());
  expect(host?.textContent).toContain('1 / 6 places');
  await act(async () => {});
});

it('stores an editable note separately from tasks until promotion', async () => {
  await mount();
  click('Ideas');
  click('New note');
  const title = document.querySelector<HTMLInputElement>('input[aria-label="Idea title"]')!;
  act(() => {
    Object.getOwnPropertyDescriptor(HTMLInputElement.prototype,'value')!.set!.call(title,'A thought');
    title.dispatchEvent(new Event('input',{bubbles:true}));
  });
  click('Tasks & categories');
  expect(host?.textContent).not.toContain('A thought');
  click('Ideas');
  expect(document.querySelector<HTMLInputElement>('input[aria-label="Idea title"]')?.value).toBe('A thought');
  click('Make task');
  click('Tasks & categories');
  expect(host?.textContent).toContain('A thought');
  await act(async () => {});
});

it('opens task details directly from the box panel and shows a centered task picker', async () => {
  await mount();
  enterTitle('Direct edit');
  act(()=>document.querySelector<HTMLButtonElement>('[aria-label="Choose task for place 1"]')!.click());
  const picker = document.querySelector('[role="dialog"][aria-label="Choose a task"]')!;
  expect(picker).toBeTruthy();
  act(()=>[...picker.querySelectorAll('button')].find(b=>b.textContent==='Direct edit')!.click());
  act(()=>document.querySelector<HTMLButtonElement>('[aria-label="Edit Direct edit"]')!.click());
  expect(document.querySelector('aside[aria-label="Task details"]')).toBeTruthy();
  click('Cancel');
  expect(document.querySelector('[data-box-task][title*="Planned"]')).toBeTruthy();
  await act(async()=>{});
});

it('highlights a selected macaron, keeps it open on outside clicks, remembers its draft and offers a visible delete confirmation', async ()=>{
  await mount();
  enterTitle('Color me');
  click('Add to today');
  act(()=>document.querySelector<HTMLButtonElement>('[aria-label="Edit Color me"]')!.click());
  expect(document.querySelector('[data-box-task]')?.parentElement?.className).toContain('ring-primary');
  const editor=document.querySelector('aside[aria-label="Task details"]')!;
  act(()=>editor.querySelector<HTMLButtonElement>('[aria-label="Citron"]')!.click());
  expect(editor.querySelector('svg.text-citron')).toBeTruthy();
  expect(document.querySelector('[data-box-task] svg')?.getAttribute('class')).toContain('text-citron');
  act(()=>editor.querySelector<HTMLButtonElement>('[aria-label="Add 30 minutes"]')!.click());
  act(()=>host!.querySelector('h1')!.click());
  expect(document.querySelector('aside[aria-label="Task details"]')).toBe(editor);
  expect(editor.parentElement?.querySelector('[aria-label="Daily box"]')).toBeTruthy();
  act(()=>editor.querySelector<HTMLButtonElement>('[aria-label="Close task details"]')!.click());
  expect(document.querySelector('aside[aria-label="Task details"]')).toBeNull();
  expect(document.querySelector('aside[aria-label="Recommended next"]')).toBeTruthy();
  act(()=>document.querySelector<HTMLButtonElement>('[aria-label="Edit Color me"]')!.click());
  expect(document.querySelector('[aria-label="Citron"][aria-pressed="true"]')).toBeTruthy();
  click('Save');
  expect(document.querySelector('[data-box-task] svg')?.getAttribute('class')).toContain('text-citron');
  click('Tasks & categories');
  act(()=>document.querySelector<HTMLButtonElement>('[aria-label="Delete Color me"]')!.click());
  expect(document.querySelector('dialog[open]')?.textContent).toContain('Delete this task');
  expect(document.querySelector('aside[aria-label="Task details"]')).toBeNull();
  click('Keep task');
  expect(document.querySelector('dialog[open]')).toBeNull();
  expect(document.querySelector('[aria-label="Edit Color me"]')).toBeTruthy();
  act(()=>document.querySelector<HTMLButtonElement>('[aria-label="Delete Color me"]')!.click());
  click('Confirm delete');
  expect(document.querySelector('[aria-label="Edit Color me"]')).toBeNull();
  await act(async()=>{});
});

it('offers themed status choices and adjacent expand/retract buttons', async()=>{
  await mount();
  const expand=document.querySelector<HTMLButtonElement>('[aria-label="Expand focus box"]')!;
  const shrink=document.querySelector<HTMLButtonElement>('[aria-label="Shrink focus box"]')!;
  expect(shrink.getAttribute('aria-disabled')).toBe('true');
  act(()=>expand.click());
  expect(shrink.getAttribute('aria-disabled')).toBe('false');
  expect(host?.textContent).toContain('0 / 6 places');
  act(()=>shrink.click());
  expect(host?.textContent).toContain('0 / 3 places');
  click('Tasks & categories');
  act(()=>document.querySelector<HTMLButtonElement>('[aria-label="Filter task status: Open"]')!.click());
  const option=document.querySelector<HTMLButtonElement>('[role="option"][aria-selected="true"]')!;
  expect(option.textContent).toContain('Open');
  act(()=>[...document.querySelectorAll<HTMLButtonElement>('[role="option"]')].find(b=>b.textContent==='Completed')!.click());
  expect(document.querySelector('[aria-label="Filter task status: Completed"]')).toBeTruthy();
  await act(async()=>{});
});

it('expands and retracts with one continuous pointer movement, without a second click changing capacity',async()=>{
  await mount();
  const expand=document.querySelector<HTMLButtonElement>('[aria-label="Expand focus box"]')!;
  const shrink=document.querySelector<HTMLButtonElement>('[aria-label="Shrink focus box"]')!;
  function drag(control:HTMLButtonElement,delta:number) {
    for(const [type,y] of [['pointerdown',100],['pointermove',100+delta],['pointerup',100+delta]] as const) {
      act(()=>control.dispatchEvent(new PointerEvent(type,{bubbles:true,isPrimary:true,pointerId:1,button:0,clientY:y})));
    }
    act(()=>control.dispatchEvent(new MouseEvent('click',{bubbles:true,detail:1})));
  }
  drag(expand,30);
  expect(host?.textContent).toContain('0 / 6 places');
  drag(shrink,-30);
  expect(host?.textContent).toContain('0 / 3 places');
  await act(async()=>{});
});

it('shows a local-only warning and backup controls on every view',async()=>{
  await mount();
  const banner=document.querySelector('[aria-label="Local storage and backups"]')!;
  expect(banner.textContent).toContain('Local storage only');
  expect(banner.textContent).toContain('IndexedDB');
  expect(banner.textContent).toContain('do not sync');
  expect(banner.textContent).toContain('Export a backup before switching devices');
  expect([...banner.querySelectorAll('button')].map(b=>b.textContent)).toEqual(expect.arrayContaining(['Export backup','Restore backup']));
  click('Calendar');
  expect(document.querySelector('[aria-label="Local storage and backups"]')).toBe(banner);
  await act(async()=>{});
});

function enterStep(title:string) {
  const field=document.querySelector<HTMLInputElement>('input[aria-label="A concrete next step"]')!;
  act(()=>{
    Object.getOwnPropertyDescriptor(HTMLInputElement.prototype,'value')!.set!.call(field,title);
    field.dispatchEvent(new Event('input',{bubbles:true}));
  });
  const add=document.querySelector<HTMLButtonElement>('button[aria-label="Add step"]')!;
  expect(add.disabled).toBe(false);
  act(()=>add.click());
  expect(field.value).toBe('');
}

it('adds steps using the visible button in a future box and while today is closed',async()=>{
  await mount();
  click('Close day');
  act(()=>document.querySelector<HTMLButtonElement>('[aria-label="Next day"]')!.click());
  enterTitle('Future project');
  click('Add to this day');
  act(()=>document.querySelector<HTMLButtonElement>('[aria-label="Edit Future project"]')!.click());
  enterStep('Prepare notes');
  expect(document.querySelector<HTMLInputElement>('[aria-label="Edit step Prepare notes"]')?.value).toBe('Prepare notes');
  expect(document.querySelector<HTMLButtonElement>('[aria-label="Complete step Prepare notes"]')?.disabled).toBe(true);
  click('Tasks & categories');
  act(()=>document.querySelector<HTMLButtonElement>('[aria-label="Edit Future project"]')!.click());
  enterStep('Make outline');
  expect(document.querySelector('[aria-label="Edit step Prepare notes"]')).toBeTruthy();
  expect(document.querySelector('[aria-label="Edit step Make outline"]')).toBeTruthy();
  await act(async()=>{});
});

it('reflects completion, correction, undo, and reopen in the live collection and calendar',async()=>{
  await mount();
  enterTitle('Live result');
  click('Add to today');
  act(()=>document.querySelector<HTMLButtonElement>('[data-box-task]')!.click());
  click('Collection');
  let box=document.querySelector<HTMLButtonElement>('[aria-label="Collection of accomplishments"] button')!;
  expect(box.textContent).toContain('1 accomplished');
  expect(box.textContent).toContain('Live today');
  act(()=>box.click());
  expect(document.querySelector('[aria-label="Collected macarons"]')?.textContent).toContain('Live result');
  click('Calendar');
  expect(document.querySelector('[aria-label$="1 accomplished"]')).toBeTruthy();
  click('Daily box');
  act(()=>document.querySelector<HTMLButtonElement>('[aria-label="Edit Live result"]')!.click());
  const title=document.querySelector<HTMLInputElement>('form[aria-label="Edit task details"] input')!;
  act(()=>{
    Object.getOwnPropertyDescriptor(HTMLInputElement.prototype,'value')!.set!.call(title,'Corrected result');
    title.dispatchEvent(new Event('input',{bubbles:true}));
  });
  act(()=>document.querySelector<HTMLButtonElement>('[aria-label="Lavande"]')!.click());
  click('Save');
  click('Collection');
  const detail=document.querySelector('[aria-label="Collected macarons"]')!;
  expect(detail.textContent).toContain('Corrected result');
  expect(detail.querySelector('svg.text-lavande')).toBeTruthy();
  click('Daily box');
  click('Close day');
  click('Collection');
  expect(document.querySelectorAll('[aria-label="Collection of accomplishments"] button[aria-expanded]')).toHaveLength(1);
  expect(host?.textContent).not.toContain('Live today');
  click('Daily box');click('Reopen today');
  act(()=>document.querySelector<HTMLButtonElement>('[aria-label="Undo Corrected result"]')!.click());
  click('Collection');
  box=document.querySelector<HTMLButtonElement>('[aria-label="Collection of accomplishments"] button')!;
  expect(box.textContent).toContain('0 accomplished');
  expect(document.querySelector('[aria-label="Collected macarons"]')?.textContent).toContain('No accomplishments recorded');
  await act(async()=>{});
});

it('uses separate shell, foot, and filling colors in the pastry art',async()=>{
  await mount();
  enterTitle('Pastry colors');
  click('Add to today');
  act(()=>document.querySelector<HTMLButtonElement>('[aria-label="Edit Pastry colors"]')!.click());
  act(()=>document.querySelector<HTMLButtonElement>('[aria-label="Pistache"]')!.click());
  const pastry=document.querySelector('[data-box-task] svg')!;
  expect(pastry.querySelector('[data-pastry-part="shell"]')?.getAttribute('fill')).toBe('var(--macaron-shell-pistache)');
  expect(pastry.querySelector('[data-pastry-part="foot"]')?.getAttribute('fill')).toContain('color-mix');
  expect(pastry.querySelector('[data-pastry-part="filling"]')?.getAttribute('fill')).toBe('currentColor');
  click('Save');
  act(()=>document.querySelector<HTMLButtonElement>('[aria-label="Toggle overhead tray view"]')!.click());
  expect(document.querySelector('[data-box-task] [data-pastry-part="shell"]')?.getAttribute('fill')).toBe('var(--macaron-shell-pistache)');
  await act(async()=>{});
});

it('deletes directly from a box card without opening details, and preserves another selected macaron',async()=>{
  await mount();
  enterTitle('Keep this');
  click('Add to today');
  enterTitle('Remove this');
  click('Add to today');
  act(()=>document.querySelector<HTMLButtonElement>('[aria-label="Edit Keep this"]')!.click());
  const editor=document.querySelector('aside[aria-label="Task details"]')!;
  act(()=>document.querySelector<HTMLButtonElement>('[data-box-task] ~ div [aria-label="Delete Remove this"]')!.click());
  const dialog=document.querySelector('dialog[open]')!;
  expect(dialog.textContent).toContain('Remove this');
  expect(document.querySelector('aside[aria-label="Task details"]')).toBe(editor);
  act(()=>dialog.dispatchEvent(new Event('cancel',{bubbles:true,cancelable:true})));
  expect(document.querySelector('dialog[open]')).toBeNull();
  expect(document.querySelector('[aria-label="Edit Remove this"]')).toBeTruthy();
  act(()=>document.querySelector<HTMLButtonElement>('[data-box-task] ~ div [aria-label="Delete Remove this"]')!.click());
  const confirm=[...document.querySelectorAll<HTMLButtonElement>('dialog[open] button')].find(b=>b.textContent==='Confirm delete')!;
  expect(document.activeElement).toBe(confirm);
  act(()=>confirm.dispatchEvent(new KeyboardEvent('keydown',{key:'Enter',bubbles:true,cancelable:true,repeat:true})));
  expect(document.querySelector('dialog[open]')).toBeTruthy();
  act(()=>confirm.dispatchEvent(new KeyboardEvent('keydown',{key:'Enter',bubbles:true,cancelable:true})));
  expect(document.querySelector('[aria-label="Edit Remove this"]')).toBeNull();
  expect(document.querySelector('aside[aria-label="Task details"]')).toBe(editor);
  expect(host?.textContent).toContain('1 / 3 places');
  await act(async()=>{});
});

it('dismisses ordinary action messages quickly but gives capture actions a little more time',async()=>{
  await mount();
  vi.useFakeTimers();
  try {
    enterTitle('Toast timing');
    expect(document.querySelector('[aria-live="polite"]')?.textContent).toContain('Captured');
    act(()=>vi.advanceTimersByTime(2300));
    expect(document.querySelector('[aria-live="polite"]')?.textContent).toContain('Captured');
    // A pointer resting over a now-informational toast must not keep it alive.
    act(()=>document.querySelector('[aria-live="polite"]')!.dispatchEvent(new MouseEvent('mouseover',{bubbles:true})));
    click('Add to today');
    expect(document.querySelector('[aria-live="polite"]')?.textContent).toContain('Placed');
    act(()=>vi.advanceTimersByTime(2200));
    expect(document.querySelector('[aria-live="polite"]')?.textContent).not.toContain('Placed');
    await act(async()=>{});
  } finally {vi.useRealTimers();}
});

function typeInto(field: HTMLInputElement | HTMLTextAreaElement, value: string) {
  const prototype = field instanceof HTMLTextAreaElement ? HTMLTextAreaElement.prototype : HTMLInputElement.prototype;
  act(() => {
    Object.getOwnPropertyDescriptor(prototype, 'value')!.set!.call(field, value);
    field.dispatchEvent(new Event('input', { bubbles: true }));
  });
}

it('saves only the details that were changed, so planning from a menu survives the editor',async()=>{
  await mount();
  enterTitle('Write the letter');
  click('Tasks & categories');
  act(()=>document.querySelector<HTMLButtonElement>('[aria-label="Edit Write the letter"]')!.click());
  const editor=document.querySelector('form[aria-label="Edit task details"]')!;
  // Planned from its menu while the details are open.
  act(()=>document.querySelector<HTMLButtonElement>('button[aria-label="More options for Write the letter"]')!.click());
  click('Choose for today');
  typeInto(editor.querySelector('textarea')!, 'Use the blue paper');
  click('Save');
  click('Daily box');
  expect(host?.textContent).toContain('1 / 3 places');
  // A kept draft also shows the task's current values for untouched fields.
  act(()=>document.querySelector<HTMLButtonElement>('[aria-label="Edit Write the letter"]')!.click());
  typeInto(document.querySelector<HTMLInputElement>('form[aria-label="Edit task details"] input')!, 'Write the long letter');
  act(()=>document.querySelector<HTMLButtonElement>('[aria-label="Close task details"]')!.click());
  act(()=>document.querySelector<HTMLButtonElement>('[aria-label="More options for Write the letter"]')!.click());
  click('Return to showcase');
  expect(host?.textContent).toContain('0 / 3 places');
  click('Tasks & categories');
  act(()=>document.querySelector<HTMLButtonElement>('[aria-label="More options for Write the letter"]')!.click());
  click('Choose for today');
  act(()=>document.querySelector<HTMLButtonElement>('[aria-label="Edit Write the letter"]')!.click());
  expect(document.querySelector<HTMLInputElement>('form[aria-label="Edit task details"] input')?.value).toBe('Write the long letter');
  expect(document.querySelector<HTMLButtonElement>('button[aria-label="Work on"]')?.textContent).not.toContain('Set date');
  click('Save');
  click('Daily box');
  expect(host?.textContent).toContain('1 / 3 places');
  expect(host?.textContent).toContain('Write the long letter');
  await act(async()=>{});
});

it('clears a detail the user empties',async()=>{
  await mount();
  enterTitle('Tidy the desk');
  click('Edit');
  typeInto(document.querySelector('form[aria-label="Edit task details"] textarea')!, 'Start with the drawer');
  click('Save');
  act(()=>document.querySelector<HTMLButtonElement>('[aria-label="Edit Tidy the desk"]')!.click());
  const notes=document.querySelector<HTMLTextAreaElement>('form[aria-label="Edit task details"] textarea')!;
  expect(notes.value).toBe('Start with the drawer');
  typeInto(notes, '');
  click('Save');
  act(()=>document.querySelector<HTMLButtonElement>('[aria-label="Edit Tidy the desk"]')!.click());
  expect(document.querySelector<HTMLTextAreaElement>('form[aria-label="Edit task details"] textarea')?.value).toBe('');
  await act(async()=>{});
});

it('focuses the title field when recording something already done',async()=>{
  await mount();
  click('Already done');
  expect(document.activeElement).toBe(document.querySelector('aside[aria-label="Task details"] input[aria-label="Task title"]'));
  await act(async()=>{});
});

it('shows today after adding a capture to today while a future day was last viewed',async()=>{
  await mount();
  act(()=>document.querySelector<HTMLButtonElement>('button[aria-label="Next day"]')!.click());
  click('Tasks & categories');
  enterTitle('Call the bakery');
  click('Add to today');
  expect(host?.querySelector('h1')?.textContent).not.toContain('Planned day');
  expect(host?.textContent).toContain('Today’s focus');
  expect(host?.textContent).toContain('1 / 3 places');
  await act(async()=>{});
});

it('closes a step menu with the first Escape and the details panel with the second',async()=>{
  await mount();
  enterTitle('Bake bread');
  click('Edit');
  enterStep('Weigh the flour');
  const escape=(target: Element)=>act(()=>target.dispatchEvent(new KeyboardEvent('keydown',{key:'Escape',bubbles:true,cancelable:true})));
  const panel=()=>document.querySelector('aside[aria-label="Task details"]');
  const trigger=panel()!.querySelector<HTMLButtonElement>('button[aria-label="More options for Weigh the flour"]')!;
  // From the trigger.
  act(()=>{trigger.focus();trigger.click();});
  expect(trigger.getAttribute('aria-expanded')).toBe('true');
  escape(trigger);
  expect(trigger.getAttribute('aria-expanded')).toBe('false');
  expect(panel()).toBeTruthy();
  expect(document.activeElement).toBe(trigger);
  // From inside the portaled menu.
  act(()=>trigger.click());
  const item=[...document.querySelectorAll<HTMLButtonElement>('button')].find(b=>b.textContent==='Move later')!;
  act(()=>item.focus());
  escape(item);
  expect(trigger.getAttribute('aria-expanded')).toBe('false');
  expect(panel()).toBeTruthy();
  expect(document.activeElement).toBe(trigger);
  // A nested date picker also closes on its own first.
  const workOn=document.querySelector<HTMLButtonElement>('button[aria-label="Work on"]')!;
  act(()=>{workOn.focus();workOn.click();});
  expect(workOn.getAttribute('aria-expanded')).toBe('true');
  escape(workOn);
  expect(workOn.getAttribute('aria-expanded')).toBe('false');
  expect(panel()).toBeTruthy();
  escape(trigger);
  expect(panel()).toBeNull();
  await act(async()=>{});
});

const popup=()=>document.querySelector('[aria-live="polite"] .shadow-lg');

it('shows no pop-up for a visible result, but explains a blocked one',async()=>{
  await mount();
  act(()=>document.querySelector<HTMLButtonElement>('[aria-label="Expand focus box"]')!.click());
  expect(host?.textContent).toContain('0 / 6 places');
  expect(popup()).toBeNull();
  expect(document.querySelector('[aria-live="polite"]')?.textContent).toContain('Box size updated');
  enterTitle('Last row');
  act(()=>document.querySelector<HTMLButtonElement>('[aria-label="Choose task for place 6"]')!.click());
  act(()=>[...document.querySelectorAll<HTMLButtonElement>('[role="dialog"] li button')][0].click());
  expect(popup()).toBeNull();
  act(()=>document.querySelector<HTMLButtonElement>('[aria-label="Shrink focus box"]')!.click());
  expect(popup()?.textContent).toContain('Empty the last row');
  expect(host?.textContent).toContain('1 / 6 places');
  await act(async()=>{});
});

it('refuses a duplicate category with a hint and keeps its color',async()=>{
  await mount();
  click('Tasks & categories');
  const field=document.querySelector<HTMLInputElement>('[aria-label="New category"]')!;
  const submit=()=>act(()=>{field.closest('form')!.dispatchEvent(new Event('submit',{bubbles:true,cancelable:true}));});
  const selected=()=>document.querySelector('[aria-label="Flavor for Work"] [aria-pressed="true"]')?.getAttribute('aria-label');
  typeInto(field,'Work');
  submit();
  expect(selected()).toBe('Framboise');
  act(()=>document.querySelector<HTMLButtonElement>('[aria-label="New category flavor"] [aria-label="Citron"]')!.click());
  typeInto(field,' work');
  expect(document.querySelector('#new-category-hint')?.textContent).toContain('“Work” already exists');
  submit();
  expect(selected()).toBe('Framboise');
  expect(document.querySelectorAll('[aria-label^="Flavor for"]')).toHaveLength(1);
  await act(async()=>{});
});

it('deletes from the Showcase list and drags a task by its card',async()=>{
  await mount();
  enterTitle('Listed');
  const title=document.querySelector<HTMLButtonElement>('[aria-label="Edit Listed"]')!;
  const pointer=(type:string,target:EventTarget,x:number,pointerType='mouse')=>act(()=>{
    target.dispatchEvent(new PointerEvent(type,{bubbles:true,cancelable:true,isPrimary:true,pointerId:1,button:0,clientX:x,clientY:10,pointerType}));
  });
  const pastries=()=>document.querySelectorAll('svg:has([data-pastry-part])').length;
  const before=pastries();
  // Touch on the card scrolls; only the pastry drags.
  pointer('pointerdown',title,10,'touch');
  pointer('pointermove',document,40,'touch');
  expect(pastries()).toBe(before);
  pointer('pointerup',document,40,'touch');
  pointer('pointerdown',title,10);
  pointer('pointermove',document,40);
  // Only the pastry follows the pointer, not the title.
  expect(pastries()).toBe(before+1);
  expect([...document.querySelectorAll('span')].filter(s=>s.textContent==='Listed').length).toBe(1);
  // The card it left is not faded; its pastry is hidden by the data-lifted rule.
  const left=title.closest<HTMLElement>('li')!;
  expect(left.hasAttribute('data-lifted')).toBe(true);
  expect(left.style.opacity).toBe('');
  pointer('pointerup',document,40);
  // dnd-kit swallows clicks for 50 ms after a drop.
  await act(async()=>{await new Promise(resolve=>setTimeout(resolve,80));});
  act(()=>document.querySelector<HTMLButtonElement>('[aria-label="Delete Listed"]')!.click());
  click('Confirm delete');
  expect(document.querySelector('[aria-label="Edit Listed"]')).toBeNull();
  await act(async()=>{});
});

it('corrects a past box only after a confirmation',async()=>{
  await mount();
  enterTitle('Forgotten');
  act(()=>document.querySelector<HTMLButtonElement>('[aria-label="Previous day"]')!.click());
  act(()=>document.querySelector<HTMLButtonElement>('[aria-label="Add something done to place 2"]')!.click());
  act(()=>[...document.querySelectorAll<HTMLButtonElement>('[role="dialog"] li button')][0].click());
  expect(document.querySelector('dialog[open]')?.textContent).toContain('Forgotten');
  click('Cancel');
  expect(document.querySelector('[aria-label="Mark not done: Forgotten"]')).toBeNull();
  act(()=>document.querySelector<HTMLButtonElement>('[aria-label="Add something done to place 2"]')!.click());
  act(()=>[...document.querySelectorAll<HTMLButtonElement>('[role="dialog"] li button')][0].click());
  click('Add to this day');
  expect(document.querySelector('[aria-label="1 accomplished"]')).toBeTruthy();
  // Something new goes to the small bites.
  click('Already done');
  typeInto(document.querySelector<HTMLInputElement>('[role="dialog"] input')!,'Watered plants');
  click('Add “Watered plants”');
  click('Add to this day');
  expect(document.querySelector('[aria-label="Small bites"]')?.textContent).toContain('Watered plants');
  act(()=>document.querySelector<HTMLButtonElement>('[aria-label="Mark not done: Forgotten"]')!.click());
  act(()=>[...document.querySelectorAll<HTMLButtonElement>('dialog[open] button')].find(b=>b.textContent==='Mark not done')!.click());
  click('Return to today');
  expect(document.querySelector('[aria-label="Delete Forgotten"]')).toBeTruthy();
  await act(async()=>{});
});

it('shows open tasks in the Showcase of a past day and records one there after asking',async()=>{
  await mount();
  enterTitle('Forgotten');
  act(()=>document.querySelector<HTMLButtonElement>('[aria-label="Previous day"]')!.click());
  const showcase=()=>document.querySelector('aside')!;
  expect(showcase().textContent).toContain('Showcase');
  expect(showcase().textContent).toContain('Forgotten');
  expect(showcase().textContent).toContain('record it as done that day');
  // A past day is closed, but its Showcase still drags.
  expect(showcase().querySelector<HTMLElement>('[data-drag-handle]')?.dataset.dragHandle).toBe('movable');
  act(()=>document.querySelector<HTMLButtonElement>('button[aria-label="More options for Forgotten"]')!.click());
  click('Done this day');
  expect(document.querySelector('dialog[open]')?.textContent).toContain('Forgotten');
  click('Add to this day');
  expect(document.querySelector('[aria-label="Mark not done: Forgotten"]')).toBeTruthy();
  expect(showcase().textContent).not.toContain('Forgotten');
  await act(async()=>{});
});

it('names the box tab for any day and keeps the day arrows beside the date',async()=>{
  await mount();
  expect([...document.querySelectorAll('nav button')].map(b=>b.textContent)).toContain('Daily box');
  const picker=document.querySelector('button[aria-label="Choose box date"]')!.parentElement!;
  expect(picker.previousElementSibling?.getAttribute('aria-label')).toBe('Previous day');
  expect(picker.nextElementSibling?.getAttribute('aria-label')).toBe('Next day');
});

it('asks in its own dialog before removing a note',async()=>{
  await mount();
  click('Ideas');
  click('New note');
  click('Remove note');
  const dialog=document.querySelector('dialog[open]')!;
  expect(dialog.textContent).toContain('Remove this note?');
  click('Keep note');
  expect(document.querySelector('[aria-label="Idea title"]')).toBeTruthy();
  click('Remove note');
  act(()=>[...document.querySelectorAll<HTMLButtonElement>('dialog[open] button')].find(b=>b.textContent==='Remove note')!.click());
  expect(document.querySelector('[aria-label="Idea title"]')).toBeNull();
  await act(async()=>{});
});

it('marks a finished task as staying in the box and offers undo there',async()=>{
  await mount();
  enterTitle('Finished');
  click('Add to today');
  expect(document.querySelector('[aria-label="Delete Finished"]')).toBeTruthy();
  act(()=>document.querySelector<HTMLButtonElement>('[data-box-task]')!.click());
  expect(document.querySelector('[title^="Done tasks stay in the box"]')?.textContent).toBe('Done');
  expect(document.querySelector('[aria-label="Delete Finished"]')).toBeNull();
  act(()=>document.querySelector<HTMLButtonElement>('[aria-label="Undo Finished"]')!.click());
  expect(document.querySelector('[data-box-task][title^="Planned"]')).toBeTruthy();
  await act(async()=>{});
});

function type(field: HTMLInputElement | HTMLTextAreaElement, value: string) {
  act(() => {
    Object.getOwnPropertyDescriptor(Object.getPrototypeOf(field), 'value')!.set!.call(field, value);
    field.dispatchEvent(new Event('input', { bubbles: true }));
  });
}
const press = (key: string, init: KeyboardEventInit = {}) =>
  act(() => { document.activeElement!.dispatchEvent(new KeyboardEvent('keydown', { key, bubbles: true, cancelable: true, ...init })); });

it('marks a task whose draft was closed unsaved, and asks before the page is left', async () => {
  await mount();
  enterTitle('Write notes');
  click('Edit');
  await act(async () => {});
  const leaves = () => window.dispatchEvent(new Event('beforeunload', { cancelable: true }));
  expect(leaves()).toBe(true);
  const notes = () => document.querySelector<HTMLTextAreaElement>('form[aria-label="Edit task details"] textarea')!;
  type(notes(), 'Keep this');
  act(() => document.querySelector<HTMLButtonElement>('button[aria-label="Close task details"]')!.click());
  const card = () => document.querySelector('button[aria-label="Edit Write notes"]')!;
  expect(card().textContent).toContain('Unsaved edits');
  expect(document.querySelector('footer')!.textContent).toContain('“Write notes”');
  expect(leaves()).toBe(false);
  act(() => document.querySelector<HTMLAnchorElement>('a[title="Back to Petit Four"]')!.click());
  expect(document.querySelector('dialog')!.textContent).toContain('Leave with unsaved edits?');
  click('Stay here');
  act(() => (card() as HTMLButtonElement).click());
  expect(notes().value).toBe('Keep this');
  click('Save');
  await act(async () => {});
  expect(card().textContent).not.toContain('Unsaved edits');
  expect(leaves()).toBe(true);
});

it('does not call a draft unsaved once it matches the task again', async () => {
  await mount();
  enterTitle('Same title');
  click('Edit');
  const title = document.querySelector<HTMLInputElement>('form[aria-label="Edit task details"] input')!;
  type(title, 'Other');
  expect(document.querySelector('footer')!.textContent).toContain('Unsaved edits');
  type(title, 'Same title');
  expect(document.querySelector('footer')!.textContent).not.toContain('Unsaved edits');
  await act(async () => {});
});

it('moves focus into a card menu, through its items and back to its button', async () => {
  await mount();
  enterTitle('Reach me');
  const trigger = document.querySelector<HTMLButtonElement>('button[aria-label="More options for Reach me"]')!;
  trigger.focus();
  act(() => trigger.click());
  const focused = () => document.activeElement!.textContent;
  expect(focused()).toBe('Choose for today');
  press('ArrowDown');
  expect(focused()).toBe('Small bite today');
  press('End');
  expect(focused()).toBe('Complete');
  press('Tab');
  expect(document.activeElement).toBe(trigger);
  expect(trigger.getAttribute('aria-expanded')).toBe('false');
  await act(async () => {});
});

it('closes the next pop-up by itself after one was used from the keyboard', async () => {
  vi.useFakeTimers();
  try {
    await mount();
    enterTitle('First');
    const action = [...document.querySelectorAll('button')].find(b => b.textContent === 'Small bite today')!;
    act(() => action.focus());
    act(() => action.click());
    enterTitle('Second');
    expect(host!.textContent).toContain('Undo capture');
    act(() => { vi.advanceTimersByTime(3300); });
    expect(host!.textContent).not.toContain('Undo capture');
    await act(async () => {});
  } finally { vi.useRealTimers(); }
});

it('asks before the home link drops changes that could not be saved', async () => {
  await mount();
  storage.saveDocument.mockRejectedValue(new Error('Quota exceeded'));
  enterTitle('Only on this page');
  await act(async () => {});
  expect(document.querySelector('[role="alert"]')!.textContent).toContain('could not be saved');
  act(() => document.querySelector<HTMLAnchorElement>('a[title="Back to Petit Four"]')!.click());
  expect(document.querySelector('dialog')!.textContent).toContain('Leave with unsaved changes?');
  click('Stay here');
  expect(host!.textContent).toContain('Only on this page');
  storage.saveDocument.mockResolvedValue(undefined);
});

it('offers an export of what is stored when the saved document cannot be read', async () => {
  const damaged = { version: 2, tasks: 'none' };
  storage.loadDocument.mockRejectedValueOnce(new storage.StorageError('unreadable'));
  storage.loadRaw.mockResolvedValueOnce(damaged);
  const exported: Blob[] = [];
  const createObjectURL = vi.spyOn(URL, 'createObjectURL').mockImplementation(blob => { exported.push(blob as Blob); return 'blob:macaron'; });
  await mount();
  expect(host!.textContent).toContain('could not be read');
  await act(async () => { [...document.querySelectorAll('button')].find(b => b.textContent === 'Export what is saved')!.click(); });
  expect(JSON.parse(await exported[0].text())).toEqual(damaged);
  createObjectURL.mockRestore();
});

it('says so when there is nothing stored to export', async () => {
  storage.loadDocument.mockRejectedValueOnce(new storage.StorageError('unreadable'));
  await mount();
  await act(async () => { [...document.querySelectorAll('button')].find(b => b.textContent === 'Export what is saved')!.click(); });
  expect(host!.textContent).toContain('Nothing saved could be read.');
});

it('shows a way to export instead of a blank page when rendering fails', async () => {
  const errors = vi.spyOn(console, 'error').mockImplementation(() => {});
  fault.on = true;
  try { await mount(); } finally { fault.on = false; }
  expect(host!.textContent).toContain('Macaron ran into a problem');
  expect([...document.querySelectorAll('button')].map(b => b.textContent)).toEqual(['Export what is saved', 'Reload']);
  errors.mockRestore();
});

it('asks before the browser’s Back drops changes that could not be saved, and goes back only on a yes', async () => {
  await mount();
  storage.saveDocument.mockRejectedValue(new Error('Quota exceeded'));
  enterTitle('Only on this page');
  await act(async () => {});
  await act(async () => { await router!.navigate(-1); });
  expect(document.querySelector('dialog')!.textContent).toContain('Leave with unsaved changes?');
  click('Stay here');
  expect(document.querySelector('dialog')).toBeNull();
  expect(router!.state.location.pathname).toBe('/macaron');
  expect(host!.textContent).toContain('Only on this page');
  await act(async () => { await router!.navigate(-1); });
  click('Leave without saving');
  await act(async () => {});
  expect(router!.state.location.pathname).toBe('/');
  expect(host!.textContent).toBe('Landing page');
  storage.saveDocument.mockResolvedValue(undefined);
});

it('goes back without a question when everything is saved', async () => {
  await mount();
  enterTitle('Saved');
  await act(async () => {});
  await act(async () => { await router!.navigate(-1); });
  expect(host!.textContent).toBe('Landing page');
});

it('shows what another tab changed, marks the card, and warns before a draft replaces it', async () => {
  const date = localDate();
  const doc = updateDocument(emptyDocument(date), { type: 'add', id: 'a', title: 'Call bank' });
  storage.loadDocument.mockResolvedValueOnce(doc);
  await mount();
  act(() => document.querySelector<HTMLButtonElement>('[aria-label="Edit Call bank"]')!.click());
  const field = document.querySelector<HTMLInputElement>('aside form input[required]')!;
  act(() => {
    Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')!.set!.call(field, 'Call my bank');
    field.dispatchEvent(new Event('input', { bubbles: true }));
  });
  const other = updateDocument(updateDocument(doc, { type: 'edit', id: 'a', title: 'Call the bank' }), { type: 'add', id: 'b', title: 'Buy flowers' });
  storage.loadDocument.mockResolvedValueOnce(other);
  await act(async () => { storage.watchStore.mock.lastCall![0](); });
  const notice = document.querySelector('section[aria-label="Changes from another tab"]')!;
  expect(notice.textContent).toContain('Updated from another tab: 1 task added, 1 other change.');
  expect(notice.querySelector('ul')!.hidden).toBe(true);
  click('Show');
  expect([...notice.querySelectorAll('li')].map(l => l.textContent)).toEqual(['Renamed “Call bank” to “Call the bank”.', 'Added “Buy flowers”.']);
  const marked = () => [...document.querySelectorAll('[data-drag-card]')].filter(c => c.textContent!.includes('Changed in another tab')).length;
  expect(marked()).toBe(2);
  expect(document.querySelector('aside [role="status"]')!.textContent).toBe('Also changed in another tab: Title. Saving here replaces that change.');
  expect(document.querySelector<HTMLInputElement>('aside form input[required]')!.value).toBe('Call my bank');
  act(() => document.querySelector<HTMLButtonElement>('button[aria-label="Dismiss"]')!.click());
  expect(document.querySelector('section[aria-label="Changes from another tab"]')).toBeNull();
  expect(marked()).toBe(0);
});

describe('drafts and confirmations across tabs', () => {
  const original = () => updateDocument(emptyDocument(localDate()), { type: 'add', id: 'a', title: 'Call bank' });
  const renamed = () => updateDocument(original(), { type: 'edit', id: 'a', title: 'Call tomorrow', notes: 'Extension 123' });
  const incoming = async (doc: ReturnType<typeof original>) => {
    storage.loadDocument.mockResolvedValueOnce(doc);
    await act(async () => { storage.watchStore.mock.lastCall![0](); });
  };
  const edit = (title = 'Call bank') => act(() => document.querySelector<HTMLButtonElement>(`[aria-label="Edit ${title}"]`)!.click());
  const title = () => document.querySelector<HTMLInputElement>('aside form input[required]')!;
  const warning = () => document.querySelector('aside [role="status"]')?.textContent;

  it('protects a deleted task’s draft on Back and recovers all its details in a single save', async () => {
    storage.loadDocument.mockResolvedValueOnce(original());
    await mount();
    edit();
    typeInto(title(), 'My draft');
    await incoming(renamed());
    await incoming(emptyDocument(localDate()));
    expect(window.dispatchEvent(new Event('beforeunload', { cancelable: true }))).toBe(false);
    await act(async () => { await router!.navigate(-1); });
    expect(document.querySelector('dialog')?.textContent).toContain('Leave with unsaved edits?');
    click('Stay here');
    click('Save as new task');
    await act(async () => {});
    expect(storage.saveDocument).toHaveBeenCalledTimes(1);
    expect(storage.saveDocument).toHaveBeenCalledWith(expect.objectContaining({
      tasks: [expect.objectContaining({ id: expect.not.stringMatching(/^a$/), title: 'My draft', notes: 'Extension 123', done: false })],
    }), expect.anything(), false);
    expect(host!.textContent).not.toContain('Save as new task');
    expect(window.dispatchEvent(new Event('beforeunload', { cancelable: true }))).toBe(true);
  });

  it('requires confirmation to discard a missing task’s draft', async () => {
    storage.loadDocument.mockResolvedValueOnce(original());
    await mount();
    edit();
    typeInto(title(), 'My draft');
    await incoming(emptyDocument(localDate()));
    click('Discard draft');
    act(() => document.querySelector<HTMLButtonElement>('dialog button:last-child')!.click());
    expect(host!.textContent).not.toContain('Save as new task');
    expect(storage.saveDocument).not.toHaveBeenCalled();
  });

  it('retains warnings after an addition absorbs a rename and after dismissing the notice', async () => {
    await mount();
    await incoming(original());
    edit();
    typeInto(title(), 'My draft');
    await incoming(renamed());
    expect(warning()).toContain('Title');
    act(() => document.querySelector<HTMLButtonElement>('button[aria-label="Dismiss"]')!.click());
    expect(warning()).toContain('Title');
    typeInto(title(), 'Call tomorrow');
    expect(warning()).toBeUndefined();
    await incoming(original());
    expect(title().value).toBe('Call bank');
  });

  it('uses the value at the first edit of each field and releases matching incoming values', async () => {
    storage.loadDocument.mockResolvedValueOnce(original());
    await mount();
    edit();
    typeInto(title(), 'Local title');
    await incoming(updateDocument(original(), { type: 'edit', id: 'a', title: 'Call bank', notes: 'Extension 123' }));
    typeInto(document.querySelector<HTMLTextAreaElement>('aside textarea')!, 'Extension 456');
    expect(warning()).toBeUndefined();
    await incoming(updateDocument(original(), { type: 'edit', id: 'a', title: 'Local title', notes: 'Extension 789' }));
    expect(warning()).toContain('Notes');
    expect(warning()).not.toContain('Title');
    await incoming(renamed());
    expect(title().value).toBe('Call tomorrow');
    expect(warning()).toBeUndefined();
  });

  it('rejects a stale delete and allows a fresh confirmation', async () => {
    storage.loadDocument.mockResolvedValueOnce(original());
    await mount();
    act(() => document.querySelector<HTMLButtonElement>('[aria-label="Delete Call bank"]')!.click());
    await incoming(renamed());
    click('Confirm delete');
    await act(async () => {});
    expect(storage.saveDocument).not.toHaveBeenCalled();
    expect(host!.textContent).toContain('Review it before trying again');
    act(() => document.querySelector<HTMLButtonElement>('[aria-label="Delete Call tomorrow"]')!.click());
    click('Confirm delete');
    await act(async () => {});
    expect(storage.saveDocument).toHaveBeenCalledTimes(1);
  });

  it('does not offer to recover a step the person removed here', async () => {
    const withStep = updateDocument(original(), { type: 'step', id: 's', parentId: 'a', title: 'Find number' });
    storage.loadDocument.mockResolvedValueOnce(withStep);
    await mount();
    edit('Find number');
    typeInto(title(), 'My draft');
    edit();
    act(() => document.querySelector<HTMLButtonElement>('[aria-label="Steps"] [aria-label="More options for Find number"]')!.click());
    click('Remove step');
    act(() => document.querySelector<HTMLButtonElement>('dialog button:last-child')!.click());
    await act(async () => {});
    expect(storage.saveDocument).toHaveBeenCalledTimes(1);
    expect(host!.textContent).not.toContain('Save as new task');
    expect(window.dispatchEvent(new Event('beforeunload', { cancelable: true }))).toBe(true);
  });

  it('allows unrelated work to arrive during confirmation', async () => {
    storage.loadDocument.mockResolvedValueOnce(original());
    await mount();
    act(() => document.querySelector<HTMLButtonElement>('[aria-label="Delete Call bank"]')!.click());
    await incoming(updateDocument(original(), { type: 'add', id: 'b', title: 'Keep me' }));
    click('Confirm delete');
    await act(async () => {});
    expect(storage.saveDocument).toHaveBeenCalledWith(expect.objectContaining({
      tasks: [expect.objectContaining({ id: 'b' })],
    }), expect.anything(), false);
  });
});

it('does not undo a capture another tab has since edited', async () => {
  await mount();
  enterTitle('Return books');
  await act(async () => {});
  const [saved] = storage.saveDocument.mock.lastCall as unknown as [ReturnType<typeof emptyDocument>];
  const edited = updateDocument(saved, { type: 'edit', id: saved.tasks[0].id, title: 'Return books', notes: 'Before 5' });
  storage.loadDocument.mockResolvedValueOnce(edited);
  await act(async () => { storage.watchStore.mock.lastCall![0](); });
  click('Undo capture');
  await act(async () => {});
  expect(storage.saveDocument).toHaveBeenCalledTimes(1);
  expect(host!.textContent).toContain('Review it before trying again');
});
