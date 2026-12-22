import { describe, it, expect } from 'vitest';
import { buildGraphScene, createSceneCaches } from '../../src/apps/croissant/engine/graphScene';
import { findImplicitHoles } from '../../src/apps/croissant/engine/implicitHoles';
import { parseExpression } from '../../src/apps/croissant/engine/evaluator';
import type { CellItem } from '../../src/apps/croissant/hooks/useExpressions';

function mathCell(id: string, latex: string): CellItem {
  const parsed = parseExpression(null, latex);
  return {
    id, type: 'math', latex, mathJSON: parsed.mathJSON, visible: true, color: '#c74440',
    mathjsString: parsed.mathjsString, evalString: parsed.evalString, plotType: parsed.plotType,
    isMatrix: parsed.isMatrix, isVector: parsed.isVector, parsed,
  } as CellItem;
}

const view = { xMin: -10, xMax: 10, yMin: -10, yMax: 10 };
const holesOf = (latex: string) => {
  const scene = buildGraphScene([mathCell('c', latex)], 'light', createSceneCaches());
  return scene.implicitHoles.flatMap((h) => findImplicitHoles(h.residual, h.constraints, view));
};

describe('implicit curves carry their excluded values to the overlay', () => {
  it('x/y = 1/y is the line x = 1 with a hole at (1, 0)', () => {
    const holes = holesOf('\\frac{x}{y}=\\frac{1}{y}');
    expect(holes).toHaveLength(1);
    expect(holes[0].x).toBeCloseTo(1, 3);
    expect(holes[0].y).toBeCloseTo(0, 3);
  });

  it('a hyperbola has an excluded value but no hole', () => {
    expect(holesOf('\\frac{1}{y}=x+y')).toEqual([]);
  });

  it('a curve with no excluded value is not scanned', () => {
    const scene = buildGraphScene([mathCell('c', 'x^2+y^2=9')], 'light', createSceneCaches());
    expect(scene.implicitHoles).toEqual([]);
  });

  it('marks no hole where an enforced constraint removes the curve', () => {
    const open = '(x+y)e^{\\frac{1}{x}}=e^{\\frac{1}{x}}';
    expect(holesOf(open)).toHaveLength(1);
    const cut = '(x+y)e^{\\frac{1}{x}+\\sqrt{-y}}=e^{\\frac{1}{x}+\\sqrt{-y}}';
    expect(holesOf(cut)).toEqual([]);
  });
});
