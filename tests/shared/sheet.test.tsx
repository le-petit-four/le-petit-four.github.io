// @vitest-environment happy-dom
import { afterEach, expect, it, vi } from 'vitest';
import { act, createElement } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { Sheet } from '../../src/shared/ui/Sheet';
import { EXIT_MS } from '../../src/shared/motion/usePresence';

(globalThis as any).IS_REACT_ACT_ENVIRONMENT = true;
let root: Root;
afterEach(() => { act(() => root.unmount()); document.body.innerHTML = ''; vi.useRealTimers(); });

const onClose = vi.fn();
const dialog = () => document.querySelector('dialog');
const render = (open: boolean) => act(() => root.render(
  createElement(Sheet, { open, title: 'Colors', closeLabel: 'Close', onClose }, createElement('input')),
));
function mount() {
  onClose.mockClear();
  root = createRoot(document.body.appendChild(document.createElement('div')));
  render(true);
}
const fire = (target: Element, event: Event) => act(() => { target.dispatchEvent(event); });
const press = (target: Element) => fire(target, new Event('pointerdown', { bubbles: true }));
const click = (target: Element) => fire(target, new MouseEvent('click', { bubbles: true }));

it('opens as a named modal and stays mounted, inert, for its exit', () => {
  vi.useFakeTimers();
  mount();
  expect(dialog()!.open).toBe(true);
  expect(document.getElementById(dialog()!.getAttribute('aria-labelledby')!)!.textContent).toBe('Colors');
  render(false);
  expect(dialog()!.hasAttribute('inert')).toBe(true);
  act(() => vi.advanceTimersByTime(EXIT_MS));
  expect(dialog()).toBeNull();
});

it('closes on Escape without reaching the shortcuts of the page', () => {
  mount();
  const pageKey = vi.fn();
  window.addEventListener('keydown', pageKey);
  fire(document.querySelector('input')!, new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
  window.removeEventListener('keydown', pageKey);
  expect(pageKey).not.toHaveBeenCalled();

  const cancel = new Event('cancel', { cancelable: true });
  fire(dialog()!, cancel);
  expect(cancel.defaultPrevented).toBe(true);
  expect(onClose).toHaveBeenCalledTimes(1);
});

it('closes on a tap beside it, but not on a drag that started inside', () => {
  mount();
  press(document.querySelector('input')!);
  click(dialog()!);
  expect(onClose).not.toHaveBeenCalled();
  press(dialog()!);
  click(dialog()!);
  expect(onClose).toHaveBeenCalledTimes(1);
});
