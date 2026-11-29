import { describe, it, expect } from 'vitest';
import { SAMPLES } from '../../src/apps/croissant/hooks/samples';
import { cellsFromSpecs, createEmptyPage, isPageEmpty, type MathCellItem } from '../../src/apps/croissant/hooks/useExpressions';

describe('new pages', () => {
  it('start with one empty math cell', () => {
    const page = createEmptyPage();
    expect(page).toHaveLength(1);
    expect(page[0].type).toBe('math');
    expect((page[0] as MathCellItem).latex).toBe('');
    expect(isPageEmpty(page)).toBe(true);
  });

  it('are not empty once any cell has content', () => {
    expect(isPageEmpty(cellsFromSpecs([{ type: 'math', latex: '' }, { type: 'text', content: ' ' }]))).toBe(true);
    expect(isPageEmpty(cellsFromSpecs([{ type: 'math', latex: '' }, { type: 'text', content: 'note' }]))).toBe(false);
    expect(isPageEmpty(cellsFromSpecs([{ type: 'math', latex: 'y=x' }]))).toBe(false);
  });
});

describe('whole-page samples', () => {
  it('have unique ids and at least one cell each', () => {
    expect(new Set(SAMPLES.map((s) => s.id)).size).toBe(SAMPLES.length);
    for (const s of SAMPLES) expect(s.cells.length).toBeGreaterThan(0);
  });

  it.each(SAMPLES.map((s) => [s.id, s] as const))('%s: every math cell parses and can be drawn', (_id, sample) => {
    const cells = cellsFromSpecs(sample.cells);
    expect(new Set(cells.map((c) => c.id)).size).toBe(cells.length);
    for (const cell of cells) {
      if (cell.type !== 'math') continue;
      expect(cell.error, cell.latex).toBeFalsy();
      expect(cell.displayOnly, cell.latex).toBeFalsy();
      expect(cell.evalString, cell.latex).toBeTruthy();
    }
  });

  it('draws the croissant outline and ridges as implicit curves, construction circles hidden', () => {
    const croissant = SAMPLES.find((s) => s.id === 'croissant')!;
    const math = cellsFromSpecs(croissant.cells).filter((c): c is MathCellItem => c.type === 'math');
    expect(math.every((c) => c.plotType === 'implicit')).toBe(true);
    expect(math.filter((c) => c.visible)).toHaveLength(4);
    expect(math.filter((c) => !c.visible).map((c) => c.latex)).toEqual(['x^2+y^2=36', '(x-3)^2+(y-2)^2=25']);
  });

  it('keeps sample text cells in preview and applies vector settings', () => {
    const field = cellsFromSpecs(SAMPLES.find((s) => s.id === 'vector-field')!.cells);
    expect((field[0] as MathCellItem).vectorRenderMode).toBe('field');
    expect(field.find((c) => c.type === 'text')).toMatchObject({ mode: 'preview' });
  });
});
