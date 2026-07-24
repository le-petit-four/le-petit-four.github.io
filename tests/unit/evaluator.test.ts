import { describe, it, expect } from 'vitest';
import { parseExpression } from '../../src/engine/evaluator';
import { compileToGLSL } from '../../src/engine/glsl-compiler';
import { materializeGhostFences } from '../../src/engine/latexUtils';
import type { ConstantNode, OperatorNode, AssignmentNode, EquationNode } from '../../src/engine/ast';

describe('Manifold AST Evaluator', () => {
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
    const res = parseExpression(mathJSON, 'y = \\sin(x)');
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
    expect(glsl).toBe('(log(mathCoord.x) / log(2.0))');
  });

  it('compiles odd power with sign preservation', () => {
    const res = parseExpression(["Power", "x", 3]);
    const glsl = compileToGLSL(res.node);
    expect(glsl).toBe('(sign(mathCoord.x) * pow(abs(mathCoord.x), 3.0))');
  });
});

describe('Ghost Bracket Cleaning', () => {
  it('strips null right ghost fence placeholders while preserving unclosed left brackets as-is', () => {
    const raw = '\\left(x + 1\\right.';
    expect(materializeGhostFences(raw)).toBe('\\left(x + 1');
  });

  it('preserves unfinished nested square brackets as-is without force autocompleting', () => {
    const raw = '\\left[ \\left[ 1, 2, \\left[ 3, 4 \\right] \\right]\\right.';
    expect(materializeGhostFences(raw)).toBe('\\left[ \\left[ 1, 2, \\left[ 3, 4 \\right] \\right]');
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

