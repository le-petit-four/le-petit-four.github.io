import { describe, it, expect } from 'vitest';
import { parseExpression } from '../../src/engine/evaluator';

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
