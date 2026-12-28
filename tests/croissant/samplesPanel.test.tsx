// @vitest-environment happy-dom
import { describe, it, expect, afterEach, vi } from 'vitest';
import { act, createElement } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import SamplesPanel from '../../src/apps/croissant/components/SamplesPanel';
import { SAMPLES } from '../../src/apps/croissant/hooks/samples';

(globalThis as any).IS_REACT_ACT_ENVIRONMENT = true;

let root: Root | null = null;
let host: HTMLElement | null = null;
afterEach(() => {
  act(() => root?.unmount());
  host?.remove();
  root = null;
  host = null;
});

function render(replaceCount: number, stacked = false) {
  host = document.createElement('div');
  document.body.appendChild(host);
  root = createRoot(host);
  const onChoose = vi.fn();
  const onClose = vi.fn();
  act(() => root!.render(createElement(SamplesPanel, { onChoose, onClose, replaceCount, stacked })));
  return { onChoose, onClose };
}

const sampleButton = (id: string) => host!.querySelector<HTMLButtonElement>(`button[data-sample="${id}"]`);
const escape = (target: Element) =>
  act(() => { target.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true })); });

// Replacing a page used to ask with the browser's plain confirm() dialog.
describe('SamplesPanel', () => {
  const first = SAMPLES[0];

  it('loads at once when the page is empty', () => {
    const { onChoose } = render(0);
    act(() => sampleButton(first.id)!.click());
    expect(onChoose).toHaveBeenCalledWith(first);
  });

  it('asks in the panel before replacing cells, and Replace loads the sample', () => {
    const { onChoose } = render(3);
    act(() => sampleButton(first.id)!.click());
    expect(onChoose).not.toHaveBeenCalled();
    expect(host!.textContent).toContain('Replace your 3 cells with');
    const replace = host!.querySelector<HTMLButtonElement>(`button[data-confirm-sample="${first.id}"]`)!;
    expect(document.activeElement).toBe(replace);
    act(() => replace.click());
    expect(onChoose).toHaveBeenCalledWith(first);
  });

  it('Escape backs out of the question before it closes the panel', () => {
    const { onChoose, onClose } = render(1);
    act(() => sampleButton(first.id)!.click());
    expect(host!.textContent).toContain('Replace your cell with');
    escape(document.activeElement!);
    expect(onClose).not.toHaveBeenCalled();
    expect(sampleButton(first.id)).not.toBeNull();
    expect(document.activeElement).toBe(sampleButton(first.id));
    escape(document.activeElement!);
    expect(onClose).toHaveBeenCalledTimes(1);
    expect(onChoose).not.toHaveBeenCalled();
  });

  it('opens as a bottom sheet when stacked, with the same question', () => {
    const { onChoose } = render(2, true);
    expect(host!.querySelector('dialog')?.open).toBe(true);
    act(() => sampleButton(first.id)!.click());
    expect(onChoose).not.toHaveBeenCalled();
    // Taken, so the sheet does not close on the same key.
    const key = new KeyboardEvent('keydown', { key: 'Escape', bubbles: true, cancelable: true });
    act(() => { document.activeElement!.dispatchEvent(key); });
    expect(key.defaultPrevented).toBe(true);
    expect(sampleButton(first.id)).not.toBeNull();
  });
});
