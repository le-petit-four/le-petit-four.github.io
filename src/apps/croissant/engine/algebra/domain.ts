import type { DomainConstraint } from './types';
import type { EvalFunction, FunctionNode, MathNode, OperatorNode, SymbolNode } from 'mathjs';
import { compile, parse } from '../mathjsInstance';
import { dependsOn } from '../symbols';
import { unwrapParentheses } from './simplifier';

/** `a * name + b`; `name` is undefined for a constant. */
interface LinearForm { name?: string; a: number; b: number }

/** Reads an expression as linear in one variable, or null if it is not. */
function linearForm(node: MathNode): LinearForm | null {
  const n = unwrapParentheses(node) as any;
  const constant = variableFreeValue(n);
  if (constant !== null) return Number.isFinite(constant) ? { a: 0, b: constant } : null;
  if (n.isSymbolNode) return { name: (n as SymbolNode).name, a: 1, b: 0 };
  if (!n.isOperatorNode) return null;

  const { op, args } = n as OperatorNode;
  const left = linearForm(args[0]);
  if (!left) return null;
  if (args.length === 1) {
    if (op === '-') return { ...left, a: -left.a, b: -left.b };
    return op === '+' ? left : null;
  }
  const right = linearForm(args[1]);
  if (!right || (left.name && right.name && left.name !== right.name)) return null;
  const name = left.name ?? right.name;
  if (op === '+') return { name, a: left.a + right.a, b: left.b + right.b };
  if (op === '-') return { name, a: left.a - right.a, b: left.b - right.b };
  if (op === '*' && !(left.name && right.name)) {
    const [form, k] = left.name ? [left, right.b] : [right, left.b];
    return { name, a: form.a * k, b: form.b * k };
  }
  if (op === '/' && !right.name && right.b !== 0) return { name, a: left.a / right.b, b: left.b / right.b };
  return null;
}

/**
 * Solves a denominator that is linear in one variable, however it is written
 * (`x/2`, `-2x`, `x - 1 + 1`): a*x + b != 0 => x != -b/a
 */
export function solveLinearNonZero(node: MathNode): { varName: string; forbiddenValue: number; solvedLatex: string } | null {
  const form = linearForm(node);
  if (!form?.name || form.a === 0) return null;
  const forbiddenValue = -form.b / form.a + 0; // + 0 turns -0 into 0
  if (!Number.isFinite(forbiddenValue)) return null;
  return { varName: form.name, forbiddenValue, solvedLatex: `${form.name} \\neq ${forbiddenValue}` };
}

/** Exponent bases that are positive everywhere, so any real power of them is defined. */
function isPositiveConstant(node: MathNode): boolean {
  const value = variableFreeValue(node);
  return value !== null && value > 0;
}

/**
 * True for exponentials and their products and quotients, which are never 0.
 * Testing them would be wrong far out, where floating point rounds them to 0.
 */
function isNeverZero(node: MathNode): boolean {
  const n = unwrapParentheses(node) as any;
  const value = variableFreeValue(n);
  if (value !== null) return value !== 0 && !Number.isNaN(value);
  if (n.isFunctionNode) return (n as FunctionNode).fn.name === 'exp';
  if (!n.isOperatorNode) return false;
  const { op, args } = n as OperatorNode;
  if (op === '^') return isPositiveConstant(args[0]);
  if (op === '*') return args.every(isNeverZero);
  if (op === '/' || (op === '-' && args.length === 1)) return isNeverZero(args[0]);
  return false;
}

/** Value of an expression that reads no variable, or null. */
function variableFreeValue(node: MathNode): number | null {
  if (dependsOn(node, 'x') || dependsOn(node, 'y')) return null;
  try {
    const value = node.compile().evaluate({ ...PREDICATE_CONSTANTS });
    return typeof value === 'number' ? value : null;
  } catch {
    return null;
  }
}

/**
 * Traverses a mathjs AST node to identify the real domain each operation in it
 * needs: nonzero denominators, log arguments > 0, even root arguments >= 0,
 * inverse function arguments in range, and bases of negative or fractional
 * powers. Every nested operation reports its own constraint, so a tested
 * expression never has to report that it is itself undefined.
 *
 * Poles that floating point never hits exactly (tan, sec, gamma) are left out.
 */
export function extractDomainConstraints(node: MathNode): DomainConstraint[] {
  const constraints: DomainConstraint[] = [];
  const seen = new Set<string>();

  const add = (constraint: DomainConstraint, tested: MathNode) => {
    // A constant that satisfies its constraint (`sqrt(2)`) restricts nothing.
    const value = variableFreeValue(tested);
    if (constraint.type !== 'real-power' && value !== null && satisfiesConstraint(constraint.type, value)) return;
    const key = `${constraint.type}:${constraint.targetMathJS}:${constraint.forbiddenValue ?? ''}`;
    if (!seen.has(key)) {
      seen.add(key);
      constraints.push(constraint);
    }
  };

  const addNonZero = (tested: MathNode, reason: string) => {
    const target = unwrapParentheses(tested);
    if (isNeverZero(target)) return;
    const testedMathJS = target.toString();
    const solved = solveLinearNonZero(target);
    if (solved) {
      add({
        type: 'non-zero',
        targetLatex: solved.solvedLatex,
        targetMathJS: `${solved.varName} != ${solved.forbiddenValue}`,
        description: `${solved.varName} ≠ ${solved.forbiddenValue} (${reason} restriction)`,
        testedMathJS,
        forbiddenVar: solved.varName,
        forbiddenValue: solved.forbiddenValue
      }, target);
    } else {
      add({
        type: 'non-zero',
        targetLatex: `${testedMathJS} \\neq 0`,
        targetMathJS: `${testedMathJS} != 0`,
        description: `${testedMathJS} ≠ 0 (${reason} restriction)`,
        testedMathJS
      }, target);
    }
  };

  const addSign = (type: 'strictly-positive' | 'non-negative', tested: MathNode, reason: string) => {
    const testedMathJS = tested.toString();
    const strict = type === 'strictly-positive';
    add({
      type,
      targetLatex: `${testedMathJS} ${strict ? '>' : '\\ge'} 0`,
      targetMathJS: `${testedMathJS} ${strict ? '>' : '>='} 0`,
      description: `${testedMathJS} ${strict ? '>' : '≥'} 0 (${reason} restriction)`,
      testedMathJS
    }, tested);
  };

  const visitPower = (base: MathNode, exponent: MathNode) => {
    if (isPositiveConstant(base)) return;
    const power = variableFreeValue(exponent);
    if (power === null) {
      const b = base.toString();
      const e = exponent.toString();
      add({
        type: 'real-power',
        testedMathJS: b,
        exponentMathJS: e,
        targetMathJS: `(${b}) > 0 or ((${b}) == 0 and (${e}) >= 0) or ((${b}) < 0 and floor(${e}) == (${e}))`,
        targetLatex: `(${b})^{${e}} \\in \\mathbb{R}`,
        description: `(${b})^(${e}) must be real`
      }, base);
    } else if (Number.isInteger(power)) {
      if (power < 0) addNonZero(base, 'Negative power');
    } else {
      addSign(power < 0 ? 'strictly-positive' : 'non-negative', base, 'Power domain');
    }
  };

  const visitFunction = (name: string, args: MathNode[]) => {
    const arg = args[0];
    const derived = (expr: string) => parse(expr);
    switch (name) {
      case 'log':
      case 'ln':
      case 'log10':
        addSign('strictly-positive', arg, 'Logarithm domain');
        if (args.length > 1) {
          addSign('strictly-positive', args[1], 'Logarithm base');
          addNonZero(derived(`(${args[1]}) - 1`), 'Logarithm base');
        }
        break;
      case 'sqrt':
        addSign('non-negative', arg, 'Square root domain');
        break;
      case 'asin':
      case 'acos':
        addSign('non-negative', derived(`1 - abs(${arg})`), 'Inverse function domain');
        break;
      case 'asec':
      case 'acsc':
        addSign('non-negative', derived(`abs(${arg}) - 1`), 'Inverse function domain');
        break;
      case 'acosh':
        addSign('non-negative', derived(`(${arg}) - 1`), 'Inverse function domain');
        break;
      case 'atanh':
        addSign('strictly-positive', derived(`1 - abs(${arg})`), 'Inverse function domain');
        break;
      case 'acoth':
        addSign('strictly-positive', derived(`abs(${arg}) - 1`), 'Inverse function domain');
        break;
      case 'asech':
        addSign('strictly-positive', arg, 'Inverse function domain');
        addSign('non-negative', derived(`1 - (${arg})`), 'Inverse function domain');
        break;
      case 'acsch':
      case 'coth':
      case 'csch':
        addNonZero(arg, 'Division by zero');
        break;
      case 'cot':
      case 'csc':
        addNonZero(derived(`sin(${arg})`), 'Division by zero');
        break;
    }
  };

  const traverse = (currentNode: MathNode) => {
    if (!currentNode) return;

    // @ts-expect-error mathjs node types
    if (currentNode.isOperatorNode) {
      const { op, args } = currentNode as OperatorNode;
      if (op === '/') addNonZero(args[1], 'Division by zero');
      if (op === '^') visitPower(args[0], args[1]);
    }

    // @ts-expect-error mathjs node types
    if (currentNode.isFunctionNode) {
      const fnNode = currentNode as FunctionNode;
      if (fnNode.args.length > 0) visitFunction(fnNode.fn.name.toLowerCase(), fnNode.args);
    }

    // Recurse into children
    currentNode.forEach(child => traverse(child));
  };

  traverse(node);
  return constraints;
}

/** Whether a tested value satisfies a constraint of this type. */
export function satisfiesConstraint(type: DomainConstraint['type'], value: number, exponent?: unknown): boolean {
  if (type === 'real-power') {
    if (typeof exponent !== 'number' || !Number.isFinite(exponent)) return false;
    return value > 0 || (value === 0 ? exponent >= 0 : Number.isInteger(exponent));
  }
  if (type === 'non-zero') return value !== 0;
  if (type === 'strictly-positive') return value > 0;
  return value >= 0;
}

const PREDICATE_CONSTANTS = { e: Math.E, pi: Math.PI, tau: 2 * Math.PI };

/**
 * One predicate `(x, y) => defined` for the constraints, or undefined when
 * there are none. NaN, a non-real value and an expression that throws count as
 * not defined. An infinite value does not: a denominator that overflows
 * (`1 / e^(x^2)` far out) is still nonzero. `compileFn` lets a caller pass a
 * cached compile; it must be the app's mathjs compile.
 */
export function domainPredicate(
  constraints: readonly DomainConstraint[] | undefined,
  compileFn: (expr: string) => EvalFunction = compile
): ((x: number, y: number) => boolean) | undefined {
  if (!constraints || constraints.length === 0) return undefined;
  const tests = constraints.map((c) => ({
    type: c.type,
    fn: compileFn(c.testedMathJS),
    exponent: c.exponentMathJS ? compileFn(c.exponentMathJS) : undefined,
  }));
  return (x: number, y: number) => {
    const scope = { x, y, ...PREDICATE_CONSTANTS };
    for (const t of tests) {
      try {
        const value: unknown = t.fn.evaluate(scope);
        if (typeof value !== 'number' || Number.isNaN(value) || !satisfiesConstraint(t.type, value, t.exponent?.evaluate(scope))) return false;
      } catch {
        return false;
      }
    }
    return true;
  };
}
