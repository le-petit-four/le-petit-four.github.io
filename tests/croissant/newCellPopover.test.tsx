// @vitest-environment happy-dom
import { describe, it, expect, afterEach, vi } from 'vitest';
import { act, createElement } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import NewCellPopover from '../../src/apps/croissant/components/NewCellPopover';

(globalThis as any).IS_REACT_ACT_ENVIRONMENT = true;

let root: Root | null = null;
let host: HTMLElement | null = null;

afterEach(() => {
  act(() => root?.unmount());
  host?.remove();
  root = null;
  host = null;
  document.body.innerHTML = '';
});

function renderPopover(withPlain = true) {
  const onAddMathCell = vi.fn();
  const onAddTextCell = vi.fn();
  const onAddPlainCell = vi.fn();
  host = document.createElement('div');
  document.body.appendChild(host);
  root = createRoot(host);
  act(() => {
    root!.render(
      createElement('div', null,
        createElement('button', { id: 'outside' }, 'outside'),
        createElement(NewCellPopover, {
          onAddMathCell,
          onAddTextCell,
          onAddPlainCell: withPlain ? onAddPlainCell : undefined,
        }),
      ),
    );
  });
  return { onAddMathCell, onAddTextCell, onAddPlainCell };
}

const trigger = () => document.querySelector<HTMLButtonElement>('button[aria-haspopup="menu"]')!;
// A closed menu or flyout stays mounted, inert, for its exit animation
// (usePresence), so "open" means present and not inert.
const menu = () => document.querySelector<HTMLElement>('[role="menu"]:not([inert])');
const items = () => [...document.querySelectorAll<HTMLButtonElement>('[role="menu"]:not([inert]) [role="menuitem"]')];
const flyout = () => document.querySelector('[role="dialog"]:not([inert])');
const templatesButton = () =>
  [...document.querySelectorAll('button')].find((b) => b.textContent === 'Templates')!;

function key(target: Element, k: string) {
  act(() => {
    target.dispatchEvent(new KeyboardEvent('keydown', { key: k, bubbles: true, cancelable: true }));
  });
}

describe('NewCellPopover: New cell menu', () => {
  it('has two toolbar buttons and opens the menu with three single-line items', () => {
    renderPopover();
    expect(trigger().textContent).toContain('New cell');
    expect(trigger().getAttribute('aria-expanded')).toBe('false');
    expect(menu()).toBeNull();

    act(() => trigger().click());
    expect(trigger().getAttribute('aria-expanded')).toBe('true');
    expect(menu()).not.toBeNull();
    expect(items().map((b) => b.textContent)).toEqual(['Math', 'Markdown', 'Plain text']);
    // Focus moves into the menu.
    expect(document.activeElement).toBe(items()[0]);
  });

  it.each([
    ['Math', 'onAddMathCell'],
    ['Markdown', 'onAddTextCell'],
    ['Plain text', 'onAddPlainCell'],
  ] as const)('choosing %s calls %s(\'\') and closes the menu', (label, cb) => {
    const callbacks = renderPopover();
    act(() => trigger().click());
    const item = items().find((b) => b.textContent === label)!;
    act(() => item.click());

    expect(callbacks[cb]).toHaveBeenCalledTimes(1);
    expect(callbacks[cb]).toHaveBeenCalledWith('');
    for (const other of Object.keys(callbacks) as (keyof typeof callbacks)[]) {
      if (other !== cb) expect(callbacks[other]).not.toHaveBeenCalled();
    }
    expect(menu()).toBeNull();
    expect(trigger().getAttribute('aria-expanded')).toBe('false');
  });

  it('Escape closes the menu and returns focus to the trigger', () => {
    renderPopover();
    act(() => trigger().click());
    key(items()[0], 'Escape');
    expect(menu()).toBeNull();
    expect(document.activeElement).toBe(trigger());
  });

  it('arrow keys move between items and wrap', () => {
    renderPopover();
    key(trigger(), 'ArrowDown');
    expect(document.activeElement).toBe(items()[0]);
    key(items()[0], 'ArrowDown');
    expect(document.activeElement).toBe(items()[1]);
    key(items()[1], 'ArrowUp');
    expect(document.activeElement).toBe(items()[0]);
    key(items()[0], 'ArrowUp');
    expect(document.activeElement).toBe(items()[2]);
    key(items()[2], 'Home');
    expect(document.activeElement).toBe(items()[0]);
  });

  it('closes on a mouse press outside', () => {
    renderPopover();
    act(() => trigger().click());
    act(() => {
      document.getElementById('outside')!.dispatchEvent(new MouseEvent('mousedown', { bubbles: true }));
    });
    expect(menu()).toBeNull();
  });

  it('omits Plain text when no plain-cell callback is given', () => {
    renderPopover(false);
    act(() => trigger().click());
    expect(items().map((b) => b.textContent)).toEqual(['Math', 'Markdown']);
  });

  it('never shows the menu and the Templates flyout together', () => {
    renderPopover();
    act(() => trigger().click());
    expect(menu()).not.toBeNull();

    act(() => templatesButton().click());
    expect(menu()).toBeNull();
    expect(flyout()).not.toBeNull();

    act(() => trigger().click());
    expect(menu()).not.toBeNull();
    expect(flyout()).toBeNull();
  });
});
