// @vitest-environment happy-dom
import { describe, it, expect, afterEach, vi } from 'vitest';
import { act, createElement } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { DndContext } from '@dnd-kit/core';
import { SortableContext, verticalListSortingStrategy } from '@dnd-kit/sortable';
import ExpressionRow from '../../src/apps/croissant/components/ExpressionRow';
import { withLeavingCells, type LeavingCell } from '../../src/apps/croissant/hooks/useLeavingCells';
import type { CellItem } from '../../src/apps/croissant/hooks/useExpressions';

(globalThis as any).IS_REACT_ACT_ENVIRONMENT = true;

const c = (id: string) => ({ id });
const ids = (shown: { cell: { id: string }; leaving: boolean }[]) =>
  shown.map((s) => (s.leaving ? `(${s.cell.id})` : s.cell.id)).join(' ');

// Deleted rows used to vanish at once; they now stay in place while they close.
describe('withLeavingCells', () => {
  it('puts a leaving cell back below the row that was above it', () => {
    const leaving: LeavingCell<{ id: string }>[] = [{ cell: c('b'), anchorId: 'a', index: 1 }];
    expect(ids(withLeavingCells([c('a'), c('c')], leaving))).toBe('a (b) c');
  });

  it('puts a leaving first cell back at the top', () => {
    expect(ids(withLeavingCells([c('b')], [{ cell: c('a'), anchorId: null, index: 0 }]))).toBe('(a) b');
  });

  it('places cells anchored on other leaving cells (Backspace through several rows)', () => {
    // a b c d: d deleted (anchor c), then c (anchor b).
    const leaving = [
      { cell: c('d'), anchorId: 'c', index: 3 },
      { cell: c('c'), anchorId: 'b', index: 2 },
    ];
    expect(ids(withLeavingCells([c('a'), c('b')], leaving))).toBe('a b (c) (d)');
  });

  it('falls back to the index when the anchor has gone', () => {
    expect(ids(withLeavingCells([c('a'), c('c')], [{ cell: c('x'), anchorId: 'gone', index: 1 }]))).toBe('a (x) c');
  });

  it('drops a leaving id that is live again', () => {
    expect(ids(withLeavingCells([c('a')], [{ cell: c('a'), anchorId: null, index: 0 }]))).toBe('a');
  });
});

describe('a leaving row', () => {
  let root: Root | null = null;
  let host: HTMLElement | null = null;
  afterEach(() => {
    act(() => root?.unmount());
    host?.remove();
    root = null;
    host = null;
  });

  const cell: CellItem = { id: 'a', type: 'plain', content: 'note', visible: true };

  function render(isLeaving: boolean, onLeft: (id: string) => void) {
    const noop = () => {};
    act(() => root!.render(
      createElement(DndContext, null,
        createElement(SortableContext, { items: [], strategy: verticalListSortingStrategy },
          createElement(ExpressionRow, {
            expr: cell, updateExpression: noop, deleteExpression: noop, toggleVisibility: noop,
            setColor: noop, onEnter: noop, isLeaving, onLeft,
          }))),
    ));
  }

  it('is inert, and reports when it has closed (at once without animations)', () => {
    host = document.createElement('div');
    document.body.appendChild(host);
    root = createRoot(host);
    const onLeft = vi.fn();

    render(false, onLeft);
    const row = host.querySelector('[data-cell-id="a"]')!;
    expect(row.hasAttribute('inert')).toBe(false);
    expect(onLeft).not.toHaveBeenCalled();

    // Rendered again while still leaving: reported once only.
    (row as HTMLElement).animate = undefined as any;
    render(true, onLeft);
    render(true, onLeft);
    expect(row.hasAttribute('inert')).toBe(true);
    expect(row.classList.contains('cell-exit')).toBe(true);
    expect(onLeft).toHaveBeenCalledTimes(1);
    expect(onLeft).toHaveBeenCalledWith('a');
  });

  // Backspace in an empty cell left focus inside the closing row, so its
  // neighbour thought focus was taken and did not take it.
  it('does not keep its neighbour from taking a focus request', () => {
    host = document.createElement('div');
    document.body.appendChild(host);
    root = createRoot(host);
    const noop = () => {};
    const gone: CellItem = { id: 'gone', type: 'plain', content: '', visible: true };
    const row = (expr: CellItem, extra: object) => createElement(ExpressionRow, {
      key: expr.id, expr, updateExpression: noop, deleteExpression: noop, toggleVisibility: noop,
      setColor: noop, onEnter: noop, onFocusRequestHandled: noop, ...extra,
    });
    const draw = (neighbour: CellItem, leaving: boolean) => act(() => root!.render(
      createElement(DndContext, null,
        createElement(SortableContext, { items: [neighbour], strategy: verticalListSortingStrategy },
          row(neighbour, {}),
          row(gone, { isLeaving: leaving, onLeft: noop }))),
    ));

    draw(cell, false);
    const goneInput = host.querySelector<HTMLElement>('[data-cell-id="gone"] textarea, [data-cell-id="gone"] input')!;
    goneInput.focus();
    expect(document.activeElement).toBe(goneInput);

    // Keep the closing row on screen (no instant finish) while focus moves.
    const animate = HTMLElement.prototype.animate;
    HTMLElement.prototype.animate = function () {
      return { addEventListener: () => {}, cancel: () => {} } as unknown as Animation;
    };
    try {
      draw({ ...cell, focusRequest: { token: 1, caret: 'end' } }, true);
    } finally {
      HTMLElement.prototype.animate = animate;
    }
    expect(host.querySelector('[data-cell-id="a"]')!.contains(document.activeElement)).toBe(true);
  });
});
