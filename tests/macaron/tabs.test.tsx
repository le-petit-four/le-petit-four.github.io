// @vitest-environment happy-dom
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { useMacaron } from '../../src/apps/macaron/hooks/useMacaron';
import { emptyDocument, updateDocument, type StoredDocument } from '../../src/apps/macaron/model/day';

/** One stored document shared by every mounted "tab", refusing stale writes as IndexedDB does. */
const store = vi.hoisted(() => ({ value: null as unknown, fail: false, watchers: new Set<() => void>() }));
vi.mock('../../src/apps/macaron/model/storage', async importActual => {
  const { ConflictError } = await importActual<typeof import('../../src/apps/macaron/model/storage')>();
  return {
    ConflictError,
    watchStore: (changed: () => void) => { store.watchers.add(changed); return () => { store.watchers.delete(changed); }; },
    loadDocument: async () => structuredClone(store.value),
    saveDocument: async (doc: unknown, expected: unknown, overwrite = false) => {
      if (store.fail) throw new Error('Quota exceeded');
      if (!overwrite && JSON.stringify(store.value) !== JSON.stringify(expected)) throw new ConflictError();
      store.value = structuredClone(doc);
    },
  };
});

(globalThis as typeof globalThis & { IS_REACT_ACT_ENVIRONMENT: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
type Tab = ReturnType<typeof useMacaron>;
const roots: Root[] = [];
const settle = () => act(async () => { for (let i = 0; i < 40; i++) await Promise.resolve(); });

async function openTab() {
  const tab = { current: null as unknown as Tab };
  function Probe() { tab.current = useMacaron(); return null; }
  const root = createRoot(document.createElement('div'));
  roots.push(root);
  act(() => root.render(<Probe/>));
  await settle();
  return tab;
}
const focus = async () => { act(() => { window.dispatchEvent(new Event('focus')); }); await settle(); };
const add = async (tab: { current: Tab }, id: string) => { act(() => { tab.current.dispatch({ type: 'add', id, title: id }); }); await settle(); };
const titles = (tab: { current: Tab }) => tab.current.doc!.tasks.map(t => t.title);

beforeEach(() => {
  vi.useFakeTimers({ toFake: ['Date', 'setInterval', 'clearInterval'] });
  vi.setSystemTime(new Date(2026, 11, 15, 23, 50));
  store.fail = false;
  store.value = updateDocument(emptyDocument('2026-12-15'), { type: 'add', id: 'a', title: 'a' }) satisfies StoredDocument;
});
afterEach(() => {
  act(() => roots.splice(0).forEach(root => root.unmount()));
  vi.useRealTimers();
});

it('moves two open tabs to the new day without a conflict', async () => {
  const one = await openTab(), two = await openTab();
  vi.setSystemTime(new Date(2026, 11, 16, 0, 1));
  // Both timers fire at the same moment, so both tabs read the old document first.
  act(() => { vi.advanceTimersByTime(30_000); });
  await settle();
  for (const tab of [one, two]) {
    expect(tab.current.error).toBeNull();
    expect(tab.current.saving).toBe(false);
    expect(tab.current.doc!.day.date).toBe('2026-12-16');
  }
  await add(two, 'b');
  expect(two.current.error).toBeNull();
});

it('catches up with another tab on focus, then saves on top of it', async () => {
  const one = await openTab(), two = await openTab();
  await add(one, 'b');
  expect(titles(two)).toEqual(['a']);
  await focus();
  expect(titles(two)).toEqual(['a', 'b']);
  await add(two, 'c');
  expect(two.current.error).toBeNull();
  expect((store.value as { tasks: unknown[] }).tasks).toHaveLength(3);
});

/** What the browser does after a save: tell every window that watches. */
const announce = () => act(() => { store.watchers.forEach(changed => changed()); });

it('is up to date before it is clicked once another tab has saved, without a focus', async () => {
  const one = await openTab(), two = await openTab();
  await add(one, 'b');
  announce();
  await settle();
  expect(titles(two)).toEqual(['a', 'b']);
  await add(two, 'c');
  expect(two.current.error).toBeNull();
  expect((store.value as { tasks: unknown[] }).tasks).toHaveLength(3);
});

it('ends on the last of several quick saves by another tab', async () => {
  const one = await openTab(), two = await openTab();
  await add(one, 'b');
  // The read for this save is still under way when the next one is announced.
  announce();
  store.value = updateDocument(store.value as Parameters<typeof updateDocument>[0], { type: 'add', id: 'c', title: 'c' });
  announce();
  await settle();
  expect(titles(two)).toEqual(['a', 'b', 'c']);
});

it('keeps unsaved work in a real conflict until the user takes the other version', async () => {
  const one = await openTab(), two = await openTab();
  await add(one, 'b');
  await add(two, 'mine');
  expect(two.current.conflict).toBe(true);
  await focus();
  expect(titles(two)).toEqual(['a', 'mine']);
  await act(async () => { expect(await two.current.takeSaved()).toBe(true); });
  await settle();
  expect(titles(two)).toEqual(['a', 'b']);
  expect(two.current.conflict).toBe(false);
  await add(two, 'c');
  expect(two.current.error).toBeNull();
});

it('keeps the page when the store was emptied', async () => {
  const tab = await openTab();
  store.value = null;
  await focus();
  expect(titles(tab)).toEqual(['a']);
});

it('restores a backup during a conflict, over what the other tab stored', async () => {
  const one = await openTab(), two = await openTab();
  await add(one, 'b');
  await add(two, 'mine');
  expect(two.current.conflict).toBe(true);
  const backup = updateDocument(emptyDocument('2026-12-15'), { type: 'add', id: 'z', title: 'backup' });
  let saved: boolean | undefined;
  await act(async () => { saved = await two.current.replace(backup); });
  await settle();
  expect(saved).toBe(true);
  expect(two.current.error).toBeNull();
  expect(titles(two)).toEqual(['backup']);
  expect((store.value as { tasks: { title: string }[] }).tasks.map(t => t.title)).toEqual(['backup']);
  await add(two, 'c');
  expect(two.current.error).toBeNull();
});

it('does not report a backup as restored when it could not be saved', async () => {
  const tab = await openTab();
  store.fail = true;
  let saved: boolean | undefined;
  await act(async () => { saved = await tab.current.replace(emptyDocument('2026-12-15')); });
  await settle();
  expect(saved).toBe(false);
  expect(tab.current.error).toBe('save');
  expect((store.value as { tasks: unknown[] }).tasks).toHaveLength(1);
});

it('repairs a stored document that has a bad date, saves the repair and says so', async () => {
  store.value = { ...(store.value as object), tasks: [{ id: 'a', title: 'a', done: false, dueDate: '2026/12/25' }] };
  const tab = await openTab();
  expect(tab.current.repaired).toBe(true);
  expect(tab.current.error).toBeNull();
  expect(tab.current.doc!.tasks[0]).toEqual({ id: 'a', title: 'a', done: false });
  expect((store.value as { tasks: object[] }).tasks[0]).toEqual({ id: 'a', title: 'a', done: false });
});

it('keeps its own page when another tab stored a document it cannot use', async () => {
  const tab = await openTab();
  const damaged = { ...(store.value as object), day: { date: 'someday', slots: [], other: [], completions: [], closed: false } };
  store.value = damaged;
  await focus();
  expect(titles(tab)).toEqual(['a']);
  expect(tab.current.error).toBe('unreadable');
  expect(store.value).toEqual(damaged);
});

it('says what another tab changed until that is dismissed, and nothing about its own changes', async () => {
  const one = await openTab(), two = await openTab();
  await add(two, 'own');
  announce();
  await settle();
  expect(two.current.updates).toEqual([]);
  expect(one.current.updates).toEqual([{ kind: 'added', id: 'own', title: 'own' }]);
  await add(two, 'more');
  announce();
  await settle();
  expect(one.current.updates.map(c => c.kind)).toEqual(['added', 'added']);
  act(() => one.current.dismissUpdates());
  expect(one.current.updates).toEqual([]);
});

it('does not report the start of a new day', async () => {
  const one = await openTab(), two = await openTab();
  vi.setSystemTime(new Date(2026, 11, 16, 0, 1));
  await focus();
  announce();
  await settle();
  for (const tab of [one, two]) expect(tab.current.updates).toEqual([]);
});

it('does not report a version the person asked to load', async () => {
  const one = await openTab(), two = await openTab();
  await add(one, 'b');
  await add(two, 'mine');
  await act(async () => { await two.current.takeSaved(); });
  await settle();
  expect(titles(two)).toEqual(['a', 'b']);
  expect(two.current.updates).toEqual([]);
});
