// @vitest-environment happy-dom
import { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { DndContext } from '@dnd-kit/core';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { TodayBox } from '../../src/apps/macaron/components/TodayBox';
import { BoxMacaron } from '../../src/apps/macaron/components/BoxMacaron';
import { emptyDocument, landingPlace, updateDocument, type MacaronDocument } from '../../src/apps/macaron/model/day';

(globalThis as typeof globalThis & { IS_REACT_ACT_ENVIRONMENT: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
let host: HTMLDivElement;
let root: Root;
beforeEach(() => {
  vi.useFakeTimers();
  host = document.createElement('div');
  document.body.append(host);
  root = createRoot(host);
});
afterEach(() => { act(() => root.unmount()); host.remove(); vi.useRealTimers(); });

function withTasks(count: number, placed: number): MacaronDocument {
  let doc = emptyDocument('2026-12-15');
  for (let i = 0; i < count; i++) doc = updateDocument(doc, { type: 'add', id: `t${i}`, title: `Task ${i}` });
  for (let i = 0; i < placed; i++) doc = updateDocument(doc, { type: 'plan', id: `t${i}`, slot: i });
  return doc;
}

it('adds a row when a task is planned just past a full box', () => {
  const full = withTasks(4, 3);
  expect(landingPlace(full.day, full.tasks[3], 0)).toBe(3);
  expect(landingPlace(full.day, full.tasks[3], null)).toBe(3);
  expect(updateDocument(full, { type: 'plan', id: 't3', slot: 5 }).day.slots).toEqual(['t0', 't1', 't2', null, null, 't3']);
  expect(updateDocument(full, { type: 'plan', id: 't3', slot: 6 })).toBe(full);
});

it('uses the first free place for a taken one, swaps placed tasks, and stops at 30 places', () => {
  const doc = withTasks(4, 2);
  expect(landingPlace(doc.day, doc.tasks[3], 0)).toBe(2);
  expect(landingPlace(doc.day, doc.tasks[0], 1)).toBe(1);
  expect(landingPlace(doc.day, doc.tasks[0], 0)).toBeUndefined();
  expect(landingPlace(doc.day, doc.tasks[0], null)).toBeUndefined();
  const largest = { ...doc.day, slots: Array<string | null>(30).fill('x') };
  expect(landingPlace(largest, doc.tasks[3], 4)).toBeUndefined();
  expect(updateDocument({ ...doc, day: largest }, { type: 'plan', id: 't3', slot: 30 }).day).toBe(largest);
});

it('opens a row after a short rest over a full box and closes it when the drag ends elsewhere', () => {
  const { day, tasks } = withTasks(4, 3);
  const nothing = () => {};
  const render = (dragging: boolean, landing?: number) => act(() => root.render(<DndContext>
    <TodayBox day={day} tasks={tasks} flavourFor={() => 'citron'} dragging={dragging} landing={landing} onStart={nothing} onResize={nothing}
      onPick={nothing} onReturn={nothing} onSelect={nothing} onUndo={nothing} onMove={nothing} onComplete={nothing} onEdit={nothing} onDelete={nothing} onOther={nothing}/>
  </DndContext>));
  const free = () => host.querySelectorAll('[aria-label^="Choose task for place"]').length;
  render(true, 3);
  expect(free()).toBe(0);
  // Passing over on the way to somewhere else does not move the page.
  act(() => vi.advanceTimersByTime(100));
  render(true);
  act(() => vi.advanceTimersByTime(1000));
  expect(free()).toBe(0);
  render(true, 3);
  act(() => vi.advanceTimersByTime(250));
  expect(free()).toBe(3);
  render(true);
  expect(free()).toBe(3);
  render(false);
  expect(free()).toBe(0);
});

it('draws a step without feet, unlike a main task, in the same color', () => {
  act(() => root.render(<><div id="task"><BoxMacaron done flavour="citron"/></div><div id="step"><BoxMacaron step done flavour="citron"/></div></>));
  expect(host.querySelectorAll('#task [data-pastry-part="foot"]').length).toBe(2);
  expect(host.querySelectorAll('#step [data-pastry-part="foot"]').length).toBe(0);
  expect(host.querySelector('#step [data-pastry-part="shell"]')?.getAttribute('fill')).toBe('var(--macaron-shell-citron)');
});
