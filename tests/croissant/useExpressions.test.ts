// @vitest-environment happy-dom
import { describe, it, expect, vi, afterEach } from 'vitest';
import { act, createElement, StrictMode } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { parseExpression } from '../../src/apps/croissant/engine/evaluator';
import type { CellItem, MathCellItem, TextCellItem, PlainCellItem } from '../../src/apps/croissant/hooks/useExpressions';
import { GRAPH_COLORS, useExpressions } from '../../src/apps/croissant/hooks/useExpressions';

describe('Expression template parsing', () => {
  it('pre-populates mathJSON, mathjsString, and isMatrix when parsing matrix template LaTeX', () => {
    const initialLatex = '\\begin{bmatrix} 0 & -1 \\\\ 1 & 0 \\end{bmatrix}';
    const parseRes = parseExpression(null, initialLatex);

    expect(parseRes.isMatrix).toBe(true);
    expect(parseRes.mathjsString).toBe('[[0, -1], [1, 0]]');
    expect(parseRes.mathJSON[0]).toBe('Matrix');
    expect(parseRes.mathJSON[1]).toEqual(["List", ["List", 0, -1], ["List", 1, 0]]);
    expect(parseRes.error).toBeUndefined();
  });

  it('pre-populates mathJSON, mathjsString, and isVector when parsing vector field template LaTeX', () => {
    const initialLatex = '\\begin{bmatrix} -y \\\\ x \\end{bmatrix}';
    const parseRes = parseExpression(null, initialLatex);

    expect(parseRes.isVector).toBe(true);
    expect(parseRes.isConstantVector).toBe(false);
    expect(parseRes.mathjsString).toBe('[[(-y)], [x]]');
    expect(parseRes.error).toBeUndefined();
  });

  it('detects constant vector template LaTeX and marks isConstantVector true', () => {
    const initialLatex = '\\begin{bmatrix} 3 \\\\ 4 \\end{bmatrix}';
    const parseRes = parseExpression(null, initialLatex);

    expect(parseRes.isVector).toBe(true);
    expect(parseRes.isConstantVector).toBe(true);
    expect(parseRes.constantVectorValue).toEqual([3, 4]);
  });
});

(globalThis as any).IS_REACT_ACT_ENVIRONMENT = true;

type HookApi = ReturnType<typeof useExpressions>;

/** Mounts useExpressions in a real React root (StrictMode, so updaters run twice). */
function renderUseExpressions(initial: CellItem[] = []) {
  const ref: { current: HookApi | null } = { current: null };
  const Probe = () => {
    ref.current = useExpressions(initial);
    return null;
  };
  const host = document.createElement('div');
  const root: Root = createRoot(host);
  act(() => root.render(createElement(StrictMode, null, createElement(Probe))));
  mounted.push(root);
  return {
    get api() { return ref.current!; },
    get cells() { return ref.current!.expressions; },
  };
}

const mounted: Root[] = [];
afterEach(() => {
  while (mounted.length) {
    const r = mounted.pop()!;
    act(() => r.unmount());
  }
  vi.restoreAllMocks();
});

describe('useExpressions: creating cells', () => {
  it('adds a Markdown cell with the text shape and a one-shot isNew flag', () => {
    const h = renderUseExpressions();
    act(() => h.api.addNewExpression(undefined, '# Hello World', 'text'));
    const cell = h.cells[0] as TextCellItem;
    expect(cell).toMatchObject({ type: 'text', content: '# Hello World', visible: true, isNew: true });
    expect((cell as any).latex).toBeUndefined();
  });

  it('adds a plain cell without math or Markdown fields', () => {
    const h = renderUseExpressions();
    act(() => h.api.addNewExpression(undefined, 'Simple note', 'plain'));
    const cell = h.cells[0] as PlainCellItem;
    expect(cell).toMatchObject({ type: 'plain', content: 'Simple note', visible: true });
    expect((cell as any).latex).toBeUndefined();
    expect((cell as any).mode).toBeUndefined();
  });

  it('adds a math cell, parses its content and stores the parse result', () => {
    const h = renderUseExpressions();
    act(() => h.api.addNewExpression(undefined, 'y = x^2', 'math'));
    const cell = h.cells[0] as MathCellItem;
    expect(cell).toMatchObject({ type: 'math', latex: 'y = x^2', color: GRAPH_COLORS[0], plotType: 'explicit-y' });
    expect(cell.parsed?.evalString).toBe(cell.evalString);
  });

  it('cycles GRAPH_COLORS by the number of math cells only', () => {
    const h = renderUseExpressions();
    act(() => {
      h.api.addNewExpression(undefined, '', 'math');
      h.api.addNewExpression(undefined, 'Note', 'text');
      h.api.addNewExpression(undefined, 'Plain', 'plain');
      h.api.addNewExpression(undefined, '', 'math');
    });
    const math = h.cells.filter((c) => c.type === 'math') as MathCellItem[];
    expect(math.map((c) => c.color)).toEqual([GRAPH_COLORS[0], GRAPH_COLORS[1]]);
  });

  it('B6: gives unique ids to cells added in the same millisecond', () => {
    vi.spyOn(Date, 'now').mockReturnValue(1_700_000_000_000);
    const h = renderUseExpressions();
    act(() => {
      for (let i = 0; i < 5; i++) h.api.addNewExpression(undefined, '', 'math');
    });
    // StrictMode double-invokes updaters; a pure updater still adds 5 cells.
    expect(h.cells).toHaveLength(5);
    expect(new Set(h.cells.map((c) => c.id)).size).toBe(5);
  });

  it('inserts below a given cell id and clears isNew once the cell is focused', () => {
    const h = renderUseExpressions();
    act(() => {
      h.api.addNewExpression(undefined, 'a', 'plain');
      h.api.addNewExpression(undefined, 'c', 'plain');
    });
    const firstId = h.cells[0].id;
    act(() => h.api.addNewExpressionAfterId(firstId, 'b', 'plain'));
    expect(h.cells.map((c) => (c as PlainCellItem).content)).toEqual(['a', 'b', 'c']);

    const newId = h.cells[1].id;
    expect((h.cells[1] as PlainCellItem).isNew).toBe(true);
    const before = h.cells;
    act(() => h.api.markCellSeen(newId));
    expect((h.cells[1] as PlainCellItem).isNew).toBe(false);
    // A second call is a no-op and keeps the same array (no re-render churn).
    const after = h.cells;
    act(() => h.api.markCellSeen(newId));
    expect(h.cells).toBe(after);
    expect(before).not.toBe(after);
  });
});

describe('useExpressions: updates respect cell types', () => {
  const seed = (): CellItem[] => [
    { id: 't', type: 'text', content: '# Important Note', visible: true },
    { id: 'p', type: 'plain', content: 'Simple log', visible: true },
  ];

  it('updateExpression does not coerce a text cell into math', () => {
    const h = renderUseExpressions(seed());
    act(() => h.api.updateExpression('t', 'bad', null));
    expect(h.cells[0]).toMatchObject({ type: 'text', content: '# Important Note' });
    expect((h.cells[0] as any).latex).toBeUndefined();
  });

  it('updateExpression does not coerce a plain cell into math', () => {
    const h = renderUseExpressions(seed());
    act(() => h.api.updateExpression('p', 'bad', null));
    expect(h.cells[1]).toMatchObject({ type: 'plain', content: 'Simple log' });
  });

  it('updateTextCell changes content and mode; updatePlainCell ignores text cells', () => {
    const h = renderUseExpressions(seed());
    act(() => h.api.updateTextCell('t', '# Edited', 'preview'));
    act(() => h.api.updatePlainCell('t', 'should not apply'));
    expect(h.cells[0]).toMatchObject({ type: 'text', content: '# Edited', mode: 'preview' });
  });
});
