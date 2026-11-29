// @vitest-environment happy-dom
import { describe, it, expect, afterEach } from 'vitest';
import { act, createElement, StrictMode } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { DndContext } from '@dnd-kit/core';
import { SortableContext } from '@dnd-kit/sortable';
import {
  applyEmptyCellBackspace,
  clearCellFocusRequest,
  planEmptyCellBackspace,
} from '../../src/apps/croissant/hooks/emptyCellBackspace';
import { useExpressions, type CellItem, type PlainCellItem, type TextCellItem } from '../../src/apps/croissant/hooks/useExpressions';
import ExpressionRow from '../../src/apps/croissant/components/ExpressionRow';

(globalThis as any).IS_REACT_ACT_ENVIRONMENT = true;

describe('planEmptyCellBackspace', () => {
  it('deletes the cell and focuses the previous one at its end', () => {
    expect(planEmptyCellBackspace(['a', 'b', 'c'], 'b')).toEqual({ deleteId: 'b', focusId: 'a', caret: 'end' });
    expect(planEmptyCellBackspace(['a', 'b', 'c'], 'c')).toEqual({ deleteId: 'c', focusId: 'b', caret: 'end' });
  });

  it('for the first cell, focuses the cell that takes its place, at its start', () => {
    expect(planEmptyCellBackspace(['a', 'b', 'c'], 'a')).toEqual({ deleteId: 'a', focusId: 'b', caret: 'start' });
  });

  it('never deletes the only cell, and ignores unknown ids', () => {
    expect(planEmptyCellBackspace(['a'], 'a')).toBeNull();
    expect(planEmptyCellBackspace(['a', 'b'], 'x')).toBeNull();
    expect(planEmptyCellBackspace([], 'a')).toBeNull();
  });
});

describe('applyEmptyCellBackspace / clearCellFocusRequest', () => {
  const cells = [{ id: 'a' }, { id: 'b' }, { id: 'c' }];

  it('removes the cell and attaches a one-shot focus request to the neighbour', () => {
    const next = applyEmptyCellBackspace(cells, 'b', 7);
    expect(next).toEqual([{ id: 'a', focusRequest: { token: 7, caret: 'end' } }, { id: 'c' }]);
    expect(next[1]).toBe(cells[2]);
  });

  it('returns the same array when nothing changes', () => {
    const only = [{ id: 'a' }];
    expect(applyEmptyCellBackspace(only, 'a', 1)).toBe(only);
    expect(clearCellFocusRequest(cells, 'a')).toBe(cells);
  });

  it('clears a focus request', () => {
    const next = applyEmptyCellBackspace(cells, 'a', 3);
    expect(next[0]).toEqual({ id: 'b', focusRequest: { token: 3, caret: 'start' } });
    const cleared = clearCellFocusRequest(next, 'b');
    expect(cleared[0]).toEqual({ id: 'b' });
    expect('focusRequest' in cleared[0]).toBe(false);
  });
});

// --- Rendered sidebar: useExpressions + ExpressionRow, wired as in CroissantApp.

const plain = (id: string, content: string): PlainCellItem => ({ id, type: 'plain', content, visible: true });
const text = (id: string, content: string, mode: 'raw' | 'preview' = 'raw'): TextCellItem =>
  ({ id, type: 'text', content, mode, visible: true });

type Api = ReturnType<typeof useExpressions>;
let root: Root | null = null;
let host: HTMLElement | null = null;
let api: Api | null = null;
let rerender: () => void = () => {};

function Sidebar({ initial }: { initial: CellItem[] }) {
  api = useExpressions(initial);
  const a = api;
  return createElement('div', null,
    createElement('input', { id: 'outside' }),
    createElement(DndContext, null,
      createElement(SortableContext, { items: a.expressions },
        a.expressions.map((expr) =>
          createElement(ExpressionRow, {
            key: expr.id,
            expr,
            updateExpression: a.updateExpression,
            updateTextCell: a.updateTextCell,
            updatePlainCell: a.updatePlainCell,
            deleteExpression: a.deleteExpression,
            toggleVisibility: a.toggleVisibility,
            setColor: a.setColor,
            onEnter: a.addNewExpressionAfterId,
            onBackspaceEmpty: a.deleteEmptyCellAndFocusNeighbour,
            onFocusRequestHandled: a.clearFocusRequest,
            onFocusCell: a.markCellSeen,
          }),
        ),
      ),
    ),
  );
}

function renderSidebar(initial: CellItem[]) {
  host = document.createElement('div');
  document.body.appendChild(host);
  root = createRoot(host);
  rerender = () => act(() => root!.render(createElement(StrictMode, null, createElement(Sidebar, { initial }))));
  rerender();
}

const textareas = () => [...document.querySelectorAll('textarea')];
const ids = () => api!.expressions.map((c) => c.id);

function backspace(target: HTMLElement, init: KeyboardEventInit = {}) {
  const ev = new KeyboardEvent('keydown', { key: 'Backspace', bubbles: true, cancelable: true, ...init });
  act(() => { target.dispatchEvent(ev); });
  return ev;
}

afterEach(() => {
  act(() => root?.unmount());
  host?.remove();
  root = null;
  host = null;
  api = null;
  document.body.innerHTML = '';
});

describe('Backspace in an empty cell (rendered rows)', () => {
  it('removes an empty plain cell and focuses the previous cell with the caret at its end', () => {
    renderSidebar([plain('a', 'hello'), plain('b', '')]);
    const [first, second] = textareas();
    act(() => second.focus());
    const ev = backspace(second);

    expect(ev.defaultPrevented).toBe(true);
    expect(ids()).toEqual(['a']);
    expect(textareas()).toHaveLength(1);
    expect(document.activeElement).toBe(first);
    expect(first.selectionStart).toBe(5);
    expect(first.selectionEnd).toBe(5);
    // The request was consumed and cleared from the store.
    expect(api!.expressions[0].focusRequest).toBeUndefined();
    // Nothing was deleted from the newly focused cell.
    expect((api!.expressions[0] as PlainCellItem).content).toBe('hello');
  });

  it('removes an empty first cell and focuses the next cell with the caret at its start', () => {
    renderSidebar([plain('a', ''), plain('b', 'world')]);
    const [first] = textareas();
    act(() => first.focus());
    backspace(first);

    expect(ids()).toEqual(['b']);
    const [remaining] = textareas();
    expect(document.activeElement).toBe(remaining);
    expect(remaining.selectionStart).toBe(0);
    expect(remaining.selectionEnd).toBe(0);
  });

  it('keeps the only cell and does not consume the key', () => {
    renderSidebar([plain('a', '')]);
    const [only] = textareas();
    act(() => only.focus());
    const ev = backspace(only);
    expect(ev.defaultPrevented).toBe(false);
    expect(ids()).toEqual(['a']);
    expect(document.activeElement).toBe(only);
  });

  it('leaves a non-empty cell alone (whitespace counts as content)', () => {
    renderSidebar([plain('a', 'x'), plain('b', 'y'), plain('c', ' ')]);
    const [, second, third] = textareas();
    act(() => second.focus());
    expect(backspace(second).defaultPrevented).toBe(false);
    act(() => third.focus());
    expect(backspace(third).defaultPrevented).toBe(false);
    expect(ids()).toEqual(['a', 'b', 'c']);
  });

  it('ignores auto-repeat and modified Backspace', () => {
    renderSidebar([plain('a', 'x'), plain('b', '')]);
    const [, second] = textareas();
    act(() => second.focus());
    expect(backspace(second, { repeat: true }).defaultPrevented).toBe(false);
    expect(backspace(second, { metaKey: true }).defaultPrevented).toBe(false);
    expect(backspace(second, { altKey: true }).defaultPrevented).toBe(false);
    expect(ids()).toEqual(['a', 'b']);
  });

  it('works from an empty Markdown cell into a Markdown cell', () => {
    renderSidebar([text('a', '# Title'), text('b', '')]);
    const [first, second] = textareas();
    act(() => second.focus());
    expect(backspace(second).defaultPrevented).toBe(true);
    expect(ids()).toEqual(['a']);
    expect(document.activeElement).toBe(first);
    expect(first.selectionStart).toBe(7);
  });

  it('switches a previewed Markdown note back to the editor to focus it', () => {
    renderSidebar([text('a', 'note', 'preview'), plain('b', '')]);
    expect(textareas()).toHaveLength(1);
    const [empty] = textareas();
    act(() => empty.focus());
    backspace(empty);

    expect(ids()).toEqual(['a']);
    const [editor] = textareas();
    expect(editor).toBeDefined();
    expect(editor.getAttribute('aria-label')).toBe('Markdown note editor');
    expect(document.activeElement).toBe(editor);
    expect(editor.selectionStart).toBe(4);
    expect((api!.expressions[0] as TextCellItem).mode).toBe('raw');
  });

  it('the focus request is one-shot: a later re-render does not re-focus', () => {
    renderSidebar([plain('a', 'abc'), plain('b', '')]);
    const [first, second] = textareas();
    act(() => second.focus());
    backspace(second);
    expect(document.activeElement).toBe(first);

    const outside = document.getElementById('outside') as HTMLInputElement;
    act(() => outside.focus());
    act(() => api!.updatePlainCell('a', 'abcd'));
    rerender();
    expect(document.activeElement).toBe(outside);
  });

  it('does not steal focus if it has moved elsewhere before the request is handled', () => {
    renderSidebar([plain('a', 'abc'), plain('b', 'x')]);
    const outside = document.getElementById('outside') as HTMLInputElement;
    act(() => outside.focus());
    // Request focus for a cell while the user is in another control.
    act(() => { api!.deleteEmptyCellAndFocusNeighbour('b'); });
    expect(ids()).toEqual(['a']);
    expect(document.activeElement).toBe(outside);
    expect(api!.expressions[0].focusRequest).toBeUndefined();
  });
});
