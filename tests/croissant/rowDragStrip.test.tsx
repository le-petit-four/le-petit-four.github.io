// @vitest-environment happy-dom
import { describe, it, expect, afterEach, vi } from 'vitest';
import { act, createElement } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { DndContext, PointerSensor, useSensor, useSensors } from '@dnd-kit/core';
import { SortableContext, verticalListSortingStrategy } from '@dnd-kit/sortable';
import ExpressionRow from '../../src/apps/croissant/components/ExpressionRow';
import type { CellItem } from '../../src/apps/croissant/hooks/useExpressions';

(globalThis as any).IS_REACT_ACT_ENVIRONMENT = true;

let root: Root | null = null;
let host: HTMLElement | null = null;

afterEach(() => {
  act(() => root?.unmount());
  host?.remove();
  root = null;
  host = null;
});

const cell: CellItem = { id: 'a', type: 'plain', content: 'note', visible: true };

function Harness({ onDragStart }: { onDragStart: () => void }) {
  const sensors = useSensors(useSensor(PointerSensor, { activationConstraint: { distance: 5 } }));
  const noop = () => {};
  return createElement(DndContext, { sensors, onDragStart },
    createElement(SortableContext, { items: [cell], strategy: verticalListSortingStrategy },
      createElement(ExpressionRow, {
        expr: cell, updateExpression: noop, deleteExpression: noop, toggleVisibility: noop,
        setColor: noop, onEnter: noop,
      })));
}

// Rows used to be draggable only by the small grip button.
describe('the left edge of a row is a drag handle', () => {
  function pointer(type: string, target: EventTarget, y: number) {
    target.dispatchEvent(new PointerEvent(type, {
      bubbles: true, clientX: 10, clientY: y, button: 0, buttons: 1, isPrimary: true, pointerId: 1,
    }));
  }

  it('starts a drag from the strip, not from a plain press', () => {
    host = document.createElement('div');
    document.body.appendChild(host);
    root = createRoot(host);
    const onDragStart = vi.fn();
    act(() => root!.render(createElement(Harness, { onDragStart })));

    const strip = host.querySelector('[data-drag-strip]')!;
    expect(strip).not.toBeNull();
    expect(strip.className).toMatch(/inset-y-0/);

    act(() => pointer('pointerdown', strip, 100));
    act(() => pointer('pointerup', document, 100));
    expect(onDragStart).not.toHaveBeenCalled();

    act(() => pointer('pointerdown', strip, 100));
    act(() => pointer('pointermove', document, 120));
    expect(onDragStart).toHaveBeenCalledTimes(1);
    act(() => pointer('pointerup', document, 120));
  });
});

describe('hovering the drag strip darkens the grip dots', () => {
  it('styles the grip from the strip\'s hover, not only its own', () => {
    host = document.createElement('div');
    document.body.appendChild(host);
    root = createRoot(host);
    act(() => root!.render(createElement(Harness, { onDragStart: () => {} })));

    const strip = host.querySelector('[data-drag-strip]')!;
    const grip = host.querySelector('[data-drag-handle]')!;
    // The grip sits in an element that follows the strip, which the
    // `[data-drag-strip]:hover ~ * &` variant relies on.
    expect(strip.nextElementSibling?.contains(grip)).toBe(true);
    expect(grip.className).toContain('[[data-drag-strip]:hover~*_&]:text-text-primary');
  });
});
