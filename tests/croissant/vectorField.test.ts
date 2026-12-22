import { describe, it, expect } from 'vitest';
import { parseExpression } from '../../src/apps/croissant/engine/evaluator';
import { buildGraphScene, createSceneCaches } from '../../src/apps/croissant/engine/graphScene';
import { sampleVectorField } from '../../src/apps/croissant/engine/vectorField';
import type { CellItem } from '../../src/apps/croissant/hooks/useExpressions';

function sample(latex: string, step = 1, half = 2) {
  const parsed = parseExpression(null, latex);
  const cell = { id: 'v', type: 'math', latex, mathJSON: parsed.mathJSON, visible: true, color: '#c74440', parsed } as CellItem;
  const [field] = buildGraphScene([cell], 'light', createSceneCaches()).cpuVectors;
  return sampleVectorField(field, { xMin: -half, xMax: half, yMin: -half, yMax: half }, step);
}
const xsOf = (arrows: { x: number }[]) => [...new Set(arrows.map((a) => a.x))];

describe('sampleVectorField', () => {
  it('covers the view and one step around it', () => {
    const arrows = sample('\\left[-y,x\\right]');
    expect(arrows).toHaveLength(49);
    expect(arrows).toContainEqual({ x: 3, y: -3, vx: 3, vy: 3, magnitude: Math.hypot(3, 3) });
  });

  it.each([
    '\\left[\\frac{\\sqrt{x}}{\\sqrt{x}},y\\right]',
    '\\begin{bmatrix}\\frac{\\sqrt{x}}{\\sqrt{x}}\\\\y\\end{bmatrix}',
    '\\left[y,\\left|\\ln x\\right|\\right]',
  ])('draws %s only for x > 0', (latex) => {
    expect(xsOf(sample(latex))).toEqual([1, 2, 3]);
  });

  it('leaves out an excluded value, also at a fractional step', () => {
    expect(xsOf(sample('\\left[\\frac{x}{x},y\\right]'))).toEqual([-3, -2, -1, 1, 2, 3]);
    for (const step of [0.1, 0.2]) {
      const xs = xsOf(sample('\\left[\\frac{x-0.3}{x-0.3},\\frac{y}{x}\\right]', step, 1));
      expect(xs.some((x) => Math.abs(x) < 1e-9)).toBe(false);
      expect(xs.some((x) => Math.abs(x - 0.3) < 1e-9)).toBe(false);
    }
  });
});

describe('a vector whose variables cancel', () => {
  it('is a field, not one constant vector', () => {
    expect(parseExpression(null, '\\left[\\frac{\\sqrt{x}}{\\sqrt{x}},2\\right]').isConstantVector).toBe(false);
    expect(xsOf(sample('\\left[\\frac{\\sqrt{x}}{\\sqrt{x}},2\\right]'))).toEqual([1, 2, 3]);
  });

  it('leaves true constants alone, and draws nothing for an undefined one', () => {
    expect(parseExpression(null, '\\left[\\sqrt{2},\\ln 3\\right]').isConstantVector).toBe(true);
    expect(sample('\\left[\\frac{\\sqrt{-1}}{\\sqrt{-1}},2\\right]')).toEqual([]);
  });
});
