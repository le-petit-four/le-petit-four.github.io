import { describe, it, expect } from 'vitest';
import { parseExpression } from '../../src/engine/evaluator';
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
});
