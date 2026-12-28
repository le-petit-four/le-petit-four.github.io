// @vitest-environment happy-dom
import { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import ASTExplorerPanel from '../../src/apps/croissant/components/ASTExplorerPanel';
import { cellsFromSpecs } from '../../src/apps/croissant/hooks/useExpressions';

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

let root: Root;
let host: HTMLElement;

beforeEach(() => {
  host = document.body.appendChild(document.createElement('div'));
  root = createRoot(host);
  const cells = cellsFromSpecs([{ type: 'math', latex: 'y=x+1' }]);
  act(() => root.render(<ASTExplorerPanel expressions={cells} onClose={() => {}} layoutMode="full" onToggleLayoutMode={() => {}} />));
});
afterEach(() => {
  act(() => root.unmount());
  document.body.innerHTML = '';
});

const send = (target: EventTarget, type: string, pointerId = 1, isPrimary = true) => act(() => {
  target.dispatchEvent(Object.assign(new Event(type, { bubbles: true }), { pointerId, isPrimary, clientX: 50, clientY: 50, button: 0 }));
});
const toggles = () => host.querySelectorAll('[aria-label="Collapse subtree"], [title="Collapse subtree"]');
const zoomLabel = () => host.querySelector('[aria-label="Reset zoom to 100%"]')?.textContent;

describe('AST Explorer by touch', () => {
  it('collapses a node on a tap, not when the browser takes the finger or a second one lands', () => {
    const before = toggles().length;
    expect(before).toBeGreaterThan(0);
    const node = toggles()[0].closest('.touch-none')!;
    send(node, 'pointerdown');
    send(window, 'pointercancel');
    expect(toggles().length).toBe(before);
    send(node, 'pointerdown');
    send(window, 'pointerdown', 2, false);
    send(window, 'pointerup');
    expect(toggles().length).toBe(before);
    send(node, 'pointerdown');
    send(window, 'pointerup');
    expect(toggles().length).toBeLessThan(before);
  });

  // The zoom was rounded to a hundredth at every step, so small steps were lost.
  it('adds up the small steps of a slow pinch', () => {
    const panel = host.querySelector('.touch-pan-x')!;
    act(() => {
      for (let i = 0; i < 40; i++) {
        panel.dispatchEvent(Object.assign(new Event('wheel', { cancelable: true }), { ctrlKey: true, deltaY: -1, clientX: 0, clientY: 0 }));
      }
    });
    expect(zoomLabel()).toBe('113%');
  });
});
