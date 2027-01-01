// @vitest-environment happy-dom
import { afterEach, describe, expect, it, vi } from 'vitest';
import { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import App from '../../src/App';
// Loaded up front, so no test waits for the lazy route's first import.
import '../../src/apps/macaron/MacaronApp';
import { emptyDocument, localDate, updateDocument, type MacaronDocument } from '../../src/apps/macaron/model/day';
import { macaronMessages } from '../../src/apps/macaron/messages';

const storage = vi.hoisted(() => ({
  loadDocument: vi.fn<() => Promise<unknown>>(async () => null),
  saveDocument: vi.fn<(doc: unknown) => Promise<void>>(async () => {}),
}));
vi.mock('../../src/apps/macaron/model/storage', async original => ({
  ...await original<typeof import('../../src/apps/macaron/model/storage')>(), ...storage,
}));

(globalThis as typeof globalThis & { IS_REACT_ACT_ENVIRONMENT: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
let root: Root | undefined;
afterEach(() => { act(() => root?.unmount()); root = undefined; document.body.innerHTML = ''; vi.clearAllMocks(); });

async function open(path: string, doc: MacaronDocument | null = null) {
  storage.loadDocument.mockResolvedValue(doc);
  history.replaceState(null, '', path);
  root = createRoot(document.body.appendChild(document.createElement('div')));
  await act(async () => { root!.render(<App/>); });
  await vi.waitFor(() => expect(document.querySelector('h1')).toBeTruthy(), 4000);
}
const button = (text: string) => [...document.querySelectorAll('button')].find(b => b.textContent?.trim() === text)!;
const follow = (text: string) => act(async () => { [...document.querySelectorAll('a')].find(a => a.textContent === text)!.click(); });
const withTask = (title: string) => updateDocument(emptyDocument(localDate()), { type: 'add', id: 'a', title });

/** Every message as it reads, with sample values in the ones that take them. */
function texts(value: unknown): string[] {
  if (typeof value === 'string') return [value];
  if (typeof value === 'function') return [value.length === 1 && /\.map\(/.test(String(value)) ? value(['X']) : value(...Array(value.length).fill(2))];
  return Object.values(value as object).flatMap(texts);
}

describe('Macaron in other languages', () => {
  it('changes language without a question while a save has failed, since the page and its changes stay', async () => {
    storage.saveDocument.mockRejectedValue(new Error('Quota exceeded'));
    // A document from an earlier day is moved to today on load, which is a save.
    await open('/macaron', updateDocument(emptyDocument('2026-01-01'), { type: 'add', id: 'a', title: 'Kept' }));
    await vi.waitFor(() => expect(document.querySelector('[role="alert"]')).toBeTruthy());
    await follow('Français');
    expect(location.pathname).toBe('/fr/macaron');
    expect(document.querySelector('dialog')).toBeNull();
    expect(document.querySelector('[role="alert"]')).toBeTruthy();
    storage.saveDocument.mockResolvedValue(undefined);
  });

  it('spaces French punctuation so it cannot wrap away from its word', () => {
    for (const text of texts(macaronMessages.fr)) {
      expect(text).not.toMatch(/[^\u00a0\u202f][;?!»]/);
      expect(text).not.toMatch(/[^\u00a0]:/);
      expect(text).not.toMatch(/«[^\u00a0]|['"“”]/);
    }
  });

  it('uses full-width punctuation in Chinese', () => {
    for (const text of texts(macaronMessages['zh-cn'])) expect(text).not.toMatch(/[\u4e00-\u9fff][,:;?!()]|[,;?!()][\u4e00-\u9fff]/);
  });

  it('shows the page in French and records a note’s task under its French name', async () => {
    const doc = updateDocument(emptyDocument(localDate()), { type: 'idea', id: 'i', title: 'x' });
    await open('/fr/macaron', { ...doc, ideas: [{ id: 'i', title: '' }] });
    expect(document.querySelector('h1')!.textContent!.trim()).toBe('Aujourd’hui');
    expect(document.body.textContent).toContain('Petites bouchées');
    act(() => button('Idées').click());
    await act(async () => button('En faire une tâche').click());
    expect((storage.saveDocument.mock.lastCall![0] as MacaronDocument).tasks[0].title).toBe('Idée sans titre');
  });

  it('puts the cursor in the title field of "Already done" in any language', async () => {
    await open('/zh-cn/macaron');
    act(() => button(macaronMessages['zh-cn'].alreadyDone).click());
    expect(document.activeElement?.getAttribute('aria-label')).toBe('任务名称');
  });

  it('keeps the open panel and its unsaved edits when the language changes', async () => {
    await open('/macaron', withTask('Return books'));
    act(() => document.querySelector<HTMLButtonElement>('[aria-label="Edit Return books"]')!.click());
    const field = () => document.querySelector<HTMLInputElement>('aside form input[required]')!;
    act(() => {
      Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')!.set!.call(field(), 'Return all books');
      field().dispatchEvent(new Event('input', { bubbles: true }));
    });
    await follow('简体中文');
    expect(location.pathname).toBe('/zh-cn/macaron');
    expect(document.querySelector('dialog')).toBeNull();
    expect(document.body.textContent).toContain('任务详情');
    expect(field().value).toBe('Return all books');
  });

  it('words a storage problem in the language of the page', async () => {
    const { StorageError } = await import('../../src/apps/macaron/model/storage');
    storage.loadDocument.mockRejectedValue(new StorageError('unreadable'));
    history.replaceState(null, '', '/fr/macaron');
    root = createRoot(document.body.appendChild(document.createElement('div')));
    await act(async () => { root!.render(<App/>); });
    await vi.waitFor(() => expect(document.body.textContent).toContain(macaronMessages.fr.storage.problems.unreadable));
  });
});
