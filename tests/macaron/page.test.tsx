// @vitest-environment happy-dom
import { afterEach, describe, expect, it, vi } from 'vitest';
import { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { MemoryRouter } from 'react-router-dom';
import MacaronApp from '../../src/apps/macaron/MacaronApp';

const storage = vi.hoisted(() => ({
  loadDocument: vi.fn(async () => null),
  saveDocument: vi.fn(async () => {}),
}));
vi.mock('../../src/apps/macaron/model/storage', () => storage);

(globalThis as typeof globalThis & { IS_REACT_ACT_ENVIRONMENT: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
let root: Root | undefined;
let host: HTMLDivElement | undefined;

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
  await act(async () => { root?.render(<MemoryRouter><MacaronApp /></MemoryRouter>); });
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
  it('captures, plans, completes and closes a day into the collection', async () => {
    await mount();
    enterTitle('Return books');
    click('All tasks');
    act(() => document.querySelector<HTMLButtonElement>('button[aria-label="More options for Return books"]')!.click());
    click('Choose for today');
    click('Today');
    expect([...document.querySelectorAll('aside[aria-label="Recommended next"] button')].some(b=>b.textContent==='Done')).toBe(false);
    act(()=>document.querySelector<HTMLButtonElement>('[data-box-task]')!.click());
    expect(host?.textContent).toContain('Return books');
    click('Collection');
    expect(host?.textContent).toContain('1 accomplished');
    expect(host?.textContent).toContain('Live today');
    click('Today');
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
    click('Undo');
    expect(document.querySelector('button[aria-label="Complete step Open the notebook"]')).toBeTruthy();
    expect(host?.textContent).toContain('Recommended next');
    await act(async () => {});
  });

  it('keeps capture available across views and clears it after saving', async () => {
    await mount();
    const field = document.querySelector('input[aria-label="New task title"]') as HTMLInputElement;
    expect(field).toBeTruthy();
    click('All tasks');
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
  const editor = document.querySelector('aside[aria-label="Macaron details"]')!;
  const field = editor.querySelector('form[aria-label="Edit macaron metadata"] input')!;
  act(() => {
    Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')!.set!.call(field, 'Revised draft');
    field.dispatchEvent(new Event('input', { bubbles: true }));
  });
  click('Calendar');
  expect(document.querySelector('aside[aria-label="Macaron details"]')).toBeNull();
  click('All tasks');
  act(()=>document.querySelector<HTMLButtonElement>('[aria-label="Edit Draft report"]')!.click());
  expect(document.querySelector<HTMLInputElement>('aside[aria-label="Macaron details"] form[aria-label="Edit macaron metadata"] input')?.value).toBe('Revised draft');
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
  click('All tasks');
  expect(host?.textContent).not.toContain('A thought');
  click('Ideas');
  expect(document.querySelector<HTMLInputElement>('input[aria-label="Idea title"]')?.value).toBe('A thought');
  click('Make task');
  click('All tasks');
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
  expect(document.querySelector('aside[aria-label="Macaron details"]')).toBeTruthy();
  click('Cancel');
  expect(document.querySelector('[data-box-task][title*="Planned"]')).toBeTruthy();
  await act(async()=>{});
});

it('highlights a selected macaron, keeps it open on outside clicks, remembers its draft and offers a visible delete confirmation', async ()=>{
  await mount();
  enterTitle('Colour me');
  click('Add to today');
  act(()=>document.querySelector<HTMLButtonElement>('[aria-label="Edit Colour me"]')!.click());
  expect(document.querySelector('[data-box-task]')?.parentElement?.className).toContain('ring-primary');
  const editor=document.querySelector('aside[aria-label="Macaron details"]')!;
  act(()=>editor.querySelector<HTMLButtonElement>('[aria-label="Citron"]')!.click());
  expect(editor.querySelector('svg.text-citron')).toBeTruthy();
  expect(document.querySelector('[data-box-task] svg')?.getAttribute('class')).toContain('text-citron');
  act(()=>editor.querySelector<HTMLButtonElement>('[aria-label="Add 30 minutes"]')!.click());
  act(()=>host!.querySelector('h1')!.click());
  expect(document.querySelector('aside[aria-label="Macaron details"]')).toBe(editor);
  expect(editor.parentElement?.querySelector('[aria-label="Daily box"]')).toBeTruthy();
  act(()=>editor.querySelector<HTMLButtonElement>('[aria-label="Close macaron details"]')!.click());
  expect(document.querySelector('aside[aria-label="Macaron details"]')).toBeNull();
  expect(document.querySelector('aside[aria-label="Recommended next"]')).toBeTruthy();
  act(()=>document.querySelector<HTMLButtonElement>('[aria-label="Edit Colour me"]')!.click());
  expect(document.querySelector('[aria-label="Citron"][aria-pressed="true"]')).toBeTruthy();
  click('Save');
  expect(document.querySelector('[data-box-task] svg')?.getAttribute('class')).toContain('text-citron');
  click('All tasks');
  act(()=>document.querySelector<HTMLButtonElement>('[aria-label="Delete Colour me"]')!.click());
  expect(document.querySelector('dialog[open]')?.textContent).toContain('Delete this macaron');
  expect(document.querySelector('aside[aria-label="Macaron details"]')).toBeNull();
  click('Keep macaron');
  expect(document.querySelector('dialog[open]')).toBeNull();
  expect(document.querySelector('[aria-label="Edit Colour me"]')).toBeTruthy();
  act(()=>document.querySelector<HTMLButtonElement>('[aria-label="Delete Colour me"]')!.click());
  click('Confirm delete');
  expect(document.querySelector('[aria-label="Edit Colour me"]')).toBeNull();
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
  click('All tasks');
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
  click('All tasks');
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
  click('Today');
  act(()=>document.querySelector<HTMLButtonElement>('[aria-label="Edit Live result"]')!.click());
  const title=document.querySelector<HTMLInputElement>('form[aria-label="Edit macaron metadata"] input')!;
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
  click('Today');
  click('Close day');
  click('Collection');
  expect(document.querySelectorAll('[aria-label="Collection of accomplishments"] button')).toHaveLength(1);
  expect(host?.textContent).not.toContain('Live today');
  click('Today');click('Reopen today');
  act(()=>document.querySelector<HTMLButtonElement>('[aria-label="More options for Corrected result"]')!.click());
  click('Undo');
  click('Collection');
  box=document.querySelector<HTMLButtonElement>('[aria-label="Collection of accomplishments"] button')!;
  expect(box.textContent).toContain('0 accomplished');
  expect(document.querySelector('[aria-label="Collected macarons"]')?.textContent).toContain('No accomplishments recorded');
  await act(async()=>{});
});

it('uses separate shell, foot, and filling colours in the pastry art',async()=>{
  await mount();
  enterTitle('Pastry colours');
  click('Add to today');
  act(()=>document.querySelector<HTMLButtonElement>('[aria-label="Edit Pastry colours"]')!.click());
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

it('deletes directly from a box card menu without opening details, and preserves another selected macaron',async()=>{
  await mount();
  enterTitle('Keep this');
  click('Add to today');
  enterTitle('Remove this');
  click('Add to today');
  act(()=>document.querySelector<HTMLButtonElement>('[aria-label="Edit Keep this"]')!.click());
  const editor=document.querySelector('aside[aria-label="Macaron details"]')!;
  act(()=>document.querySelector<HTMLButtonElement>('[aria-label="More options for Remove this"]')!.click());
  const actions=[...document.querySelectorAll<HTMLButtonElement>('button')].filter(b=>b.textContent?.trim()==='Delete macaron');
  act(()=>actions[actions.length-1].click());
  const dialog=document.querySelector('dialog[open]')!;
  expect(dialog.textContent).toContain('Remove this');
  expect(document.querySelector('aside[aria-label="Macaron details"]')).toBe(editor);
  act(()=>dialog.dispatchEvent(new Event('cancel',{bubbles:true,cancelable:true})));
  expect(document.querySelector('dialog[open]')).toBeNull();
  expect(document.querySelector('[aria-label="Edit Remove this"]')).toBeTruthy();
  act(()=>document.querySelector<HTMLButtonElement>('[aria-label="More options for Remove this"]')!.click());
  const deleteOptions=[...document.querySelectorAll<HTMLButtonElement>('button')].filter(b=>b.textContent?.trim()==='Delete macaron');
  act(()=>deleteOptions[deleteOptions.length-1].click());
  const confirm=[...document.querySelectorAll<HTMLButtonElement>('dialog[open] button')].find(b=>b.textContent==='Confirm delete')!;
  expect(document.activeElement).toBe(confirm);
  act(()=>confirm.dispatchEvent(new KeyboardEvent('keydown',{key:'Enter',bubbles:true,cancelable:true,repeat:true})));
  expect(document.querySelector('dialog[open]')).toBeTruthy();
  act(()=>confirm.dispatchEvent(new KeyboardEvent('keydown',{key:'Enter',bubbles:true,cancelable:true})));
  expect(document.querySelector('[aria-label="Edit Remove this"]')).toBeNull();
  expect(document.querySelector('aside[aria-label="Macaron details"]')).toBe(editor);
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
  click('All tasks');
  act(()=>document.querySelector<HTMLButtonElement>('[aria-label="Edit Write the letter"]')!.click());
  const editor=document.querySelector('form[aria-label="Edit macaron metadata"]')!;
  // Planned from its menu while the details are open.
  act(()=>document.querySelector<HTMLButtonElement>('button[aria-label="More options for Write the letter"]')!.click());
  click('Choose for today');
  typeInto(editor.querySelector('textarea')!, 'Use the blue paper');
  click('Save');
  click('Today');
  expect(host?.textContent).toContain('1 / 3 places');
  // A kept draft also shows the task's current values for untouched fields.
  act(()=>document.querySelector<HTMLButtonElement>('[aria-label="Edit Write the letter"]')!.click());
  typeInto(document.querySelector<HTMLInputElement>('form[aria-label="Edit macaron metadata"] input')!, 'Write the long letter');
  act(()=>document.querySelector<HTMLButtonElement>('[aria-label="Close macaron details"]')!.click());
  act(()=>document.querySelector<HTMLButtonElement>('[aria-label="More options for Write the letter"]')!.click());
  click('Return to list');
  expect(host?.textContent).toContain('0 / 3 places');
  click('All tasks');
  act(()=>document.querySelector<HTMLButtonElement>('[aria-label="More options for Write the letter"]')!.click());
  click('Choose for today');
  act(()=>document.querySelector<HTMLButtonElement>('[aria-label="Edit Write the letter"]')!.click());
  expect(document.querySelector<HTMLInputElement>('form[aria-label="Edit macaron metadata"] input')?.value).toBe('Write the long letter');
  expect(document.querySelector<HTMLButtonElement>('button[aria-label="Work on"]')?.textContent).not.toContain('Set date');
  click('Save');
  click('Today');
  expect(host?.textContent).toContain('1 / 3 places');
  expect(host?.textContent).toContain('Write the long letter');
  await act(async()=>{});
});

it('clears a detail the user empties',async()=>{
  await mount();
  enterTitle('Tidy the desk');
  click('Edit');
  typeInto(document.querySelector('form[aria-label="Edit macaron metadata"] textarea')!, 'Start with the drawer');
  click('Save');
  act(()=>document.querySelector<HTMLButtonElement>('[aria-label="Edit Tidy the desk"]')!.click());
  const notes=document.querySelector<HTMLTextAreaElement>('form[aria-label="Edit macaron metadata"] textarea')!;
  expect(notes.value).toBe('Start with the drawer');
  typeInto(notes, '');
  click('Save');
  act(()=>document.querySelector<HTMLButtonElement>('[aria-label="Edit Tidy the desk"]')!.click());
  expect(document.querySelector<HTMLTextAreaElement>('form[aria-label="Edit macaron metadata"] textarea')?.value).toBe('');
  await act(async()=>{});
});

it('focuses the title field when recording something already done',async()=>{
  await mount();
  click('Already done');
  expect(document.activeElement).toBe(document.querySelector('aside[aria-label="Macaron details"] input[aria-label="Task title"]'));
  await act(async()=>{});
});

it('shows today after adding a capture to today while a future day was last viewed',async()=>{
  await mount();
  act(()=>document.querySelector<HTMLButtonElement>('button[aria-label="Next day"]')!.click());
  click('All tasks');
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
  const panel=()=>document.querySelector('aside[aria-label="Macaron details"]');
  const trigger=panel()!.querySelector<HTMLButtonElement>('button[aria-label="More options for Weigh the flour"]')!;
  // From the trigger.
  act(()=>{trigger.focus();trigger.click();});
  expect(trigger.getAttribute('aria-expanded')).toBe('true');
  escape(trigger);
  expect(trigger.getAttribute('aria-expanded')).toBe('false');
  expect(panel()).toBeTruthy();
  expect(document.activeElement).toBe(trigger);
  // From inside the portalled menu.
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
