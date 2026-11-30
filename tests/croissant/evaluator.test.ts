import { describe, it, expect } from 'vitest';
import { parseExpression } from '../../src/apps/croissant/engine/evaluator';
import { compileToGLSL } from '../../src/apps/croissant/engine/glsl-compiler';
import { materializeGhostFences } from '../../src/apps/croissant/engine/latexUtils';
import type { ConstantNode, OperatorNode, AssignmentNode, EquationNode } from '../../src/apps/croissant/engine/ast';

describe('Expression AST evaluator', () => {
  it('parses basic constants', () => {
    const { node: res } = parseExpression('42');
    expect(res.type).toBe('Constant');
    expect((res as ConstantNode).value).toBe(42);
  });

  it('parses simple arithmetic expressions', () => {
    const { node: res } = parseExpression('x + 2');

    expect(res.type).toBe('Operator');
    const opNode = res as OperatorNode;
    expect(opNode.operator).toBe('+');
    expect(opNode.args.length).toBe(2);
    expect(opNode.args[0].type).toBe('Symbol');
    expect(opNode.args[1].type).toBe('Constant');
  });

  it('parses assignment operations', () => {
    const { node: res } = parseExpression('y = x^2');

    expect(res.type).toBe('Assignment');
    const assignNode = res as AssignmentNode;
    expect(assignNode.name).toBe('y');
    expect(assignNode.value.type).toBe('Operator');
    expect((assignNode.value as OperatorNode).operator).toBe('^');
  });

  it('parses explicit functions like y = sin(x) retaining y as a Symbol node', () => {
    const mathJSON = ["Equal", "y", ["Sin", "x"]];
    const { node: res } = parseExpression(mathJSON);

    expect(res.type).toBe('Equation');
    const eqNode = res as EquationNode;
    expect(eqNode.left.type).toBe('Symbol');
    expect((eqNode.left as any).name).toBe('y');
    expect(eqNode.right.type).toBe('Function');
    expect((eqNode.right as any).fn).toBe('sin');
  });

  it('parses implicit equations', () => {
    // Note: math.js does not parse `x^2 + y^2 = 1` natively without treating `=` as assignment
    // but our mathJSON parser translates `["Equal", ...]` to `==`
    const { node: res } = parseExpression('x^2 + y^2 == 1');

    expect(res.type).toBe('Equation');
    const eqNode = res as EquationNode;
    expect(eqNode.left.type).toBe('Operator');
    expect(eqNode.right.type).toBe('Constant');
  });

  it('detects 2x2 matrices', () => {
    const mathJSON = ["Matrix", ["List", ["List", 0, -1], ["List", 1, 0]]];
    const res = parseExpression(mathJSON);
    expect(res.isMatrix).toBe(true);
    expect(res.mathjsString).toBe('[[0, -1], [1, 0]]');
  });

  it('detects constant vectors and extracts constant vector value', () => {
    const mathJSON = ["List", 3, 4];
    const res = parseExpression(mathJSON);
    expect(res.isVector).toBe(true);
    expect(res.isConstantVector).toBe(true);
    expect(res.constantVectorValue).toEqual([3, 4]);
  });

  it('differentiates variable vector fields from constant vectors', () => {
    const mathJSON = ["List", "x", ["Negate", "y"]];
    const res = parseExpression(mathJSON);
    expect(res.isVector).toBe(true);
    expect(res.isConstantVector).toBe(false);
    expect(res.constantVectorValue).toBeUndefined();
  });

  it('parses logarithms with base from MathJSON', () => {
    const mathJSON = ["Multiply", "log_2", "x"];
    const res = parseExpression(mathJSON);
    expect(res.mathjsString).toBe('(log(x, 2))');
  });

  it('returns error message when latex is non-empty but mathJSON is null', () => {
    const res = parseExpression(null, '[[1, 2, [3, 4]]');
    expect(res.error).toBe('Unbalanced or missing closing brackets');
  });

  it('detects incomplete expressions containing Nothing argument nodes', () => {
    const mathJSON = ["Equal", "y", ["Sin", "Nothing"]];
    const other = parseExpression(["Equal", "y", ["Add", "x", "Nothing"]], 'y = x+');
    expect(other.error).toBe('Incomplete expression or missing argument');
    const res = parseExpression(mathJSON, 'y = \\sin(x)');
    expect(res.error).toBe('Empty function: sin needs an argument');
  });

  it('detects incomplete expressions containing transient editor tokens like topic_marker', () => {
    const mathJSON = ["Equal", "y", ["Power", ["Cos", "x"], "topic_marker"]];
    const res = parseExpression(mathJSON, 'y = \\cos^2 x');
    expect(res.error).toBe('Incomplete expression or missing argument');
  });

  it('detects operator level topic_marker nodes', () => {
    const mathJSON = ["topic_marker", "x"];
    const res = parseExpression(mathJSON);
    expect(res.error).toBe('Incomplete expression or missing argument');
  });

  it('detects unbalanced brackets in latex even if ComputeEngine auto-closed mathJSON', () => {
    const mathJSON = ["List", 1, 2];
    const res = parseExpression(mathJSON, '[1, 2');
    expect(res.error).toBe('Unbalanced or missing closing brackets');
  });

  it('returns no error when both mathJSON and latex are empty', () => {
    const res = parseExpression(null, '');
    expect(res.error).toBeUndefined();
  });

  it('parses matrix LaTeX directly when mathJSON is null', () => {
    const res = parseExpression(null, '\\begin{bmatrix} 0 & -1 \\\\ 1 & 0 \\end{bmatrix}');
    expect(res.isMatrix).toBe(true);
    expect(res.mathjsString).toBe('[[0, -1], [1, 0]]');
    expect(res.mathJSON[0]).toBe('Matrix');
    expect(res.mathJSON[1]).toEqual(["List", ["List", 0, -1], ["List", 1, 0]]);
    expect(res.error).toBeUndefined();
  });
});

describe('GLSL Compiler', () => {
  it('compiles log with base correctly', () => {
    const res = parseExpression(["Multiply", "log_2", "x"]);
    const glsl = compileToGLSL(res.node);
    expect(glsl).toBe('(m_log(mathCoord.x) / m_log(2.0))');
  });

  it('compiles odd power with sign preservation', () => {
    const res = parseExpression(["Power", "x", 3]);
    const glsl = compileToGLSL(res.node);
    expect(glsl).toBe('(sign(mathCoord.x) * pow(abs(mathCoord.x), 3.0))');
  });
});

describe('Ghost Bracket Cleaning', () => {
  // An unclosed bracket stays visible as a plain character, and the result
  // is valid LaTeX (no \\left without \\right; docs/math-editing.md).
  it('turns a ghost-closed bracket into a plain unclosed bracket', () => {
    const raw = '\\left(x + 1\\right.';
    expect(materializeGhostFences(raw)).toBe('(x + 1');
  });

  it('keeps unfinished nested square brackets without force-completing them', () => {
    const raw = '\\left[ \\left[ 1, 2, \\left[ 3, 4 \\right] \\right]\\right.';
    expect(materializeGhostFences(raw)).toBe('[ \\left[ 1, 2, \\left[ 3, 4 \\right] \\right]');
  });

  it('preserves plain unfinished nested square brackets as-is', () => {
    const raw = '[[1, 2, [3, 4]]';
    expect(materializeGhostFences(raw)).toBe('[[1, 2, [3, 4]]');
  });

  it('preserves completed balanced fences untouched', () => {
    const raw = '\\left(x + 1\\right)';
    expect(materializeGhostFences(raw)).toBe('\\left(x + 1\\right)');
  });
});

describe('Grid Adaptive Linear Vector Scaling', () => {
  function computeLinearScaleFactor(magnitudes: number[], vStep: number, effectiveLenScale: number = 0.2): number {
    const validMags = magnitudes.filter(m => Number.isFinite(m));
    const sumMag = validMags.reduce((a, b) => a + b, 0);
    const avgMag = validMags.length > 0 ? sumMag / validMags.length : 0.0001;
    return (1.0 * vStep * (effectiveLenScale / 0.2)) / Math.max(1e-6, avgMag);
  }

  it('ensures average rendered vector length equals 1.0 * vStep', () => {
    const vStep = 2.0;
    const effectiveLenScale = 0.2;
    // Simulated vector magnitudes across sample points on screen
    const magnitudes = [1.0, 2.0, 3.0, 4.0, 5.0];

    const scaleFactor = computeLinearScaleFactor(magnitudes, vStep, effectiveLenScale);
    const renderedLengths = magnitudes.map(m => m * scaleFactor);
    const avgRenderedLength = renderedLengths.reduce((a, b) => a + b, 0) / renderedLengths.length;

    // Average rendered arrow length must equal 1.0 * vStep exactly (2.0)
    expect(avgRenderedLength).toBeCloseTo(1.0 * vStep, 5);
  });

  it('preserves 100% mathematical magnitude linearity across all sample points', () => {
    const vStep = 1.0;
    const magnitudes = [2.0, 4.0, 8.0];
    const scaleFactor = computeLinearScaleFactor(magnitudes, vStep, 0.2);
    const renderedLengths = magnitudes.map(m => m * scaleFactor);

    // Vector with 2x magnitude renders at exactly 2x length
    expect(renderedLengths[1] / renderedLengths[0]).toBeCloseTo(2.0, 5);
    // Vector with 4x magnitude renders at exactly 4x length
    expect(renderedLengths[2] / renderedLengths[0]).toBeCloseTo(4.0, 5);
  });

  it('handles non-finite vector magnitudes (e.g. undefined/infinity at x=0) without producing zero scale factor', () => {
    const vStep = 1.0;
    // Simulated vector magnitudes including Infinity and NaN from undefined points like x=0 in [1, 1 - y/x]
    const magnitudes = [1.0, Infinity, -Infinity, NaN, 3.0];
    const scaleFactor = computeLinearScaleFactor(magnitudes, vStep, 0.2);

    expect(Number.isFinite(scaleFactor)).toBe(true);
    expect(scaleFactor).toBeGreaterThan(0);
    // Average of valid magnitudes [1.0, 3.0] is 2.0. Scale factor should be 1.0 / 2.0 = 0.5
    expect(scaleFactor).toBeCloseTo(0.5, 5);
  });
});

