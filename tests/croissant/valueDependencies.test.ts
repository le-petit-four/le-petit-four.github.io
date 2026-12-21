import { describe, it, expect } from 'vitest';
import { parseExpression } from '../../src/apps/croissant/engine/evaluator';
import { buildGraphScene, createSceneCaches } from '../../src/apps/croissant/engine/graphScene';
import { describeEngineMessage } from '../../src/apps/croissant/messages/engineMessages';
import type { CellItem } from '../../src/apps/croissant/hooks/useExpressions';

// Classification reads which symbols a cell uses instead of sampling values.

function mathCell(id: string, latex: string): CellItem {
  const parsed = parseExpression(null, latex);
  return {
    id, type: 'math', latex, mathJSON: parsed.mathJSON, visible: true, color: '#c74440',
    mathjsString: parsed.mathjsString, evalString: parsed.evalString, plotType: parsed.plotType,
    isMatrix: parsed.isMatrix, isVector: parsed.isVector, parsed,
  } as CellItem;
}

const vec = (a: string, b: string) => `\\begin{bmatrix} ${a} \\\\ ${b} \\end{bmatrix}`;
const mat = (a: string, b: string, c: string, d: string) =>
  `\\begin{bmatrix} ${a} & ${b} \\\\ ${c} & ${d} \\end{bmatrix}`;

describe('vector constancy comes from the symbols read', () => {
  // sin(20 pi x) is nearly 0 at every old sample point.
  it('a vector field that is zero at the sample points is not constant', () => {
    const res = parseExpression(null, vec('\\sin(20\\pi x)', '0'));
    expect(res.error).toBeUndefined();
    expect(res.isVector).toBe(true);
    expect(res.isConstantVector).toBe(false);
    expect(res.constantVectorValue).toBeUndefined();
  });

  it('a vector that reads neither x nor y is constant, with its value', () => {
    const a = parseExpression(null, vec('1', '2'));
    expect(a.isVector).toBe(true);
    expect(a.isConstantVector).toBe(true);
    expect(a.constantVectorValue).toEqual([1, 2]);

    const b = parseExpression(null, vec('\\pi', 'e'));
    expect(b.isConstantVector).toBe(true);
    expect(b.constantVectorValue![0]).toBeCloseTo(Math.PI, 12);
    expect(b.constantVectorValue![1]).toBeCloseTo(Math.E, 12);
  });

  it('vector fields that read x or y still work', () => {
    for (const latex of [vec('x', 'y'), vec('-y', 'x')]) {
      const res = parseExpression(null, latex);
      expect(res.error, latex).toBeUndefined();
      expect(res.isVector, latex).toBe(true);
      expect(res.isConstantVector, latex).toBe(false);
    }
  });
});

describe('matrices', () => {
  it('a matrix that reads x or y is an error, not the identity', () => {
    const res = parseExpression(null, mat('x', '0', '0', 'y'));
    expect(res.error).toEqual({ code: 'matrix-not-constant' });
    expect(res.isMatrix).toBeFalsy();
    expect(res.mathjsString).toBeDefined();
    expect(res.mathJSON).toBeDefined();
  });

  it('a matrix with a non-real entry is an error', () => {
    const res = parseExpression(null, mat('\\sqrt{-1}', '0', '0', '1'));
    expect(res.error).toEqual({ code: 'matrix-not-real' });
    expect(res.isMatrix).toBeFalsy();
  });

  it('constant matrices are drawn with numeric entries', () => {
    const plain = mathCell('m1', mat('2', '0', '0', '1'));
    const irrational = mathCell('m2', mat('\\pi', '\\sqrt{2}', '0', '1'));
    for (const cell of [plain, irrational]) {
      const parsed = (cell as { parsed: ReturnType<typeof parseExpression> }).parsed;
      expect(parsed.error).toBeUndefined();
      expect(parsed.isMatrix).toBe(true);
    }
    const scene = buildGraphScene([plain, irrational], 'light', createSceneCaches());
    expect(scene.cpuMatrices.map((m) => m.id)).toEqual(['m1', 'm2']);
    expect(scene.cpuMatrices[0].matrix).toEqual([[2, 0], [0, 1]]);
    const [[a, b], [c, d]] = scene.cpuMatrices[1].matrix;
    expect(a).toBeCloseTo(Math.PI, 12);
    expect(b).toBeCloseTo(Math.SQRT2, 12);
    expect([c, d]).toEqual([0, 1]);
  });
});

describe('a bare expression cannot read y', () => {
  it('reports expression-uses-y', () => {
    for (const latex of ['y^2-1', 'x+y', 'y']) {
      expect(parseExpression(null, latex).error, latex).toEqual({ code: 'expression-uses-y' });
    }
  });

  it('expressions in x and equations are unaffected', () => {
    for (const latex of ['x^2', '\\sin(x)', 'x^2+y^2=4', 'x=y^2']) {
      expect(parseExpression(null, latex).error, latex).toBeUndefined();
    }
  });

  it('an unknown constant is reported first', () => {
    expect(parseExpression(null, 'y+a').error).toEqual({ code: 'unknown-symbols', names: ['a'] });
  });
});

describe('wording of the new codes', () => {
  it('each code has a sentence', () => {
    expect(describeEngineMessage({ code: 'matrix-not-constant' })).toBe('A transformation matrix cannot use x or y');
    expect(describeEngineMessage({ code: 'matrix-not-real' })).toBe('Every matrix entry must be a real number');
    expect(describeEngineMessage({ code: 'expression-uses-y' }))
      .toBe('An expression with y needs an equals sign, as in y^2 - 1 = 0');
  });
});
