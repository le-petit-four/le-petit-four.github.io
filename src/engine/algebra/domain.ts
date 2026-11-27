import type { DomainConstraint } from './types';
import type { MathNode, OperatorNode, SymbolNode } from 'mathjs';
import { unwrapParentheses } from './simplifier';

/**
 * Numeric value of a constant node, including a negated constant (`-1`), which
 * is how the compute engine writes `x - 1` (as `x + -1`). null otherwise.
 */
function constantValue(node: MathNode): number | null {
  const n = unwrapParentheses(node) as any;
  if (n?.isConstantNode && typeof n.value === 'number') return n.value;
  if (n?.isOperatorNode && n.op === '-' && n.args.length === 1) {
    const inner = constantValue(n.args[0]);
    return inner === null ? null : -inner;
  }
  return null;
}

/**
 * Solves simple linear non-zero denominator expressions: A*x + B != 0 => x != -B/A
 */
export function solveLinearNonZero(node: MathNode): { varName: string; forbiddenValue: number; solvedLatex: string } | null {
  const unwrapped = unwrapParentheses(node);
  if (!unwrapped) return null;

  // @ts-expect-error mathjs node types
  if (unwrapped.isSymbolNode) {
    const sym = unwrapped as SymbolNode;
    return { varName: sym.name, forbiddenValue: 0, solvedLatex: `${sym.name} \\neq 0` };
  }

  // @ts-expect-error mathjs node types
  if (unwrapped.isOperatorNode) {
    const opNode = unwrapped as OperatorNode;

    if (opNode.op === '+' || opNode.op === '-') {
      const left = unwrapParentheses(opNode.args[0]);
      const right = unwrapParentheses(opNode.args[1]);

      // Pattern: x + c  or  x - c
      const rightConst = constantValue(right);
      const leftConst = constantValue(left);
      // @ts-expect-error mathjs node types
      if (left.isSymbolNode && rightConst !== null) {
        const sym = left as SymbolNode;
        const c = rightConst;
        const forbiddenValue = opNode.op === '+' ? -c : c;
        return {
          varName: sym.name,
          forbiddenValue,
          solvedLatex: `${sym.name} \\neq ${forbiddenValue}`
        };
      }

      // Pattern: c + x  or  c - x
      // @ts-expect-error mathjs node types
      if (right.isSymbolNode && leftConst !== null) {
        const sym = right as SymbolNode;
        const c = leftConst;
        const forbiddenValue = opNode.op === '+' ? -c : c;
        return {
          varName: sym.name,
          forbiddenValue,
          solvedLatex: `${sym.name} \\neq ${forbiddenValue}`
        };
      }
    }

    // Pattern: c * x
    if (opNode.op === '*') {
      const left = unwrapParentheses(opNode.args[0]);
      const right = unwrapParentheses(opNode.args[1]);

      // @ts-expect-error mathjs node types
      if (left.isConstantNode && right.isSymbolNode) {
        const sym = right as SymbolNode;
        return { varName: sym.name, forbiddenValue: 0, solvedLatex: `${sym.name} \\neq 0` };
      }
      // @ts-expect-error mathjs node types
      if (right.isConstantNode && left.isSymbolNode) {
        const sym = left as SymbolNode;
        return { varName: sym.name, forbiddenValue: 0, solvedLatex: `${sym.name} \\neq 0` };
      }
    }
  }

  return null;
}

/**
 * Traverses a mathjs AST node to identify mathematical domain restrictions:
 * 1. Division by zero: denominator != 0 (e.g., x + 1 != 0 => x != -1)
 * 2. Logarithms: argument > 0
 * 3. Square roots: argument >= 0
 */
export function extractDomainConstraints(node: MathNode): DomainConstraint[] {
  const constraints: DomainConstraint[] = [];
  const seen = new Set<string>();

  const addConstraint = (constraint: DomainConstraint) => {
    const key = `${constraint.type}:${constraint.targetMathJS}:${constraint.forbiddenValue ?? ''}`;
    if (!seen.has(key)) {
      seen.add(key);
      constraints.push(constraint);
    }
  };

  const traverse = (currentNode: MathNode) => {
    if (!currentNode) return;

    // @ts-expect-error mathjs node types
    if (currentNode.isOperatorNode) {
      const opNode = currentNode as OperatorNode;
      if (opNode.op === '/' && opNode.args.length >= 2) {
        const denomNode = unwrapParentheses(opNode.args[1]);
        const denomStr = denomNode.toString();

        // Ignore constant non-zero numbers like / 2
        if (denomStr !== '1' && isNaN(Number(denomStr))) {
          const solved = solveLinearNonZero(denomNode);
          if (solved) {
            addConstraint({
              type: 'non-zero',
              targetLatex: solved.solvedLatex,
              targetMathJS: `${solved.varName} != ${solved.forbiddenValue}`,
              description: `${solved.varName} ≠ ${solved.forbiddenValue} (Division by zero restriction)`,
              forbiddenVar: solved.varName,
              forbiddenValue: solved.forbiddenValue
            });
          } else {
            addConstraint({
              type: 'non-zero',
              targetLatex: `${denomStr} \\neq 0`,
              targetMathJS: `${denomStr} != 0`,
              description: `${denomStr} ≠ 0 (Division by zero restriction)`
            });
          }
        }
      }
    }

    // @ts-expect-error mathjs node types
    if (currentNode.isFunctionNode) {
      const fnNode = currentNode as any;
      const fnName = fnNode.fn.name.toLowerCase();

      if ((fnName === 'log' || fnName === 'ln' || fnName === 'log10') && fnNode.args.length > 0) {
        const argStr = fnNode.args[0].toString();
        addConstraint({
          type: 'strictly-positive',
          targetLatex: `${argStr} > 0`,
          targetMathJS: `${argStr} > 0`,
          description: `${argStr} > 0 (Logarithm domain restriction)`
        });
      } else if (fnName === 'sqrt' && fnNode.args.length > 0) {
        const argStr = fnNode.args[0].toString();
        addConstraint({
          type: 'non-negative',
          targetLatex: `${argStr} \\ge 0`,
          targetMathJS: `${argStr} >= 0`,
          description: `${argStr} ≥ 0 (Square root domain restriction)`
        });
      }
    }

    // Recurse into children
    currentNode.forEach(child => traverse(child));
  };

  traverse(node);
  return constraints;
}
