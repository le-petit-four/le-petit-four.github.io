import { parse } from 'mathjs';
import type { MathNode, OperatorNode } from 'mathjs';
import { ComputeEngine } from '@cortex-js/compute-engine';
import type { AlgebraTransformationResult, FactorAnalysis } from './types';
import { extractDomainConstraints } from './domain';
import { convertMathJsToManifold } from '../evaluator';

const ce = new ComputeEngine();

/**
 * Unwraps MathJS ParenthesisNode wrappers recursively.
 */
export function unwrapParentheses(node: MathNode): MathNode {
  let curr = node;
  // @ts-expect-error mathjs types
  while (curr && curr.isParenthesisNode) {
    curr = (curr as any).content;
  }
  return curr;
}

/**
 * Checks if a mathjs node is strictly positive (> 0) over all real numbers.
 * Examples: e^x, exp(...), (x^2 + 1), constant > 0.
 */
export function isStrictlyPositiveNode(node: MathNode): boolean {
  if (!node) return false;
  const unwrapped = unwrapParentheses(node);

  // @ts-expect-error mathjs node types
  if (unwrapped.isConstantNode) {
    return (unwrapped as any).value > 0;
  }

  // @ts-expect-error mathjs node types
  if (unwrapped.isFunctionNode) {
    const fnName = (unwrapped as any).fn.name;
    if (fnName === 'exp') return true;
    if (fnName === 'pow' || fnName === 'power') {
      const base = unwrapParentheses((unwrapped as any).args[0]);
      if (base && (base.toString() === 'e' || (base as any).value === Math.E || (base as any).name === 'e')) {
        return true;
      }
    }
  }

  // @ts-expect-error mathjs node types
  if (unwrapped.isOperatorNode) {
    const opNode = unwrapped as OperatorNode;
    if (opNode.op === '^') {
      const base = unwrapParentheses(opNode.args[0]);
      const baseStr = base.toString().trim();
      if (baseStr === 'e' || baseStr === 'Math.E') return true;
    }
    // x^2 + k where k > 0
    if (opNode.op === '+') {
      const left = unwrapParentheses(opNode.args[0]);
      const right = unwrapParentheses(opNode.args[1]);
      
      // @ts-expect-error mathjs types
      if (left.isOperatorNode && left.op === '^' && left.args[1]?.value === 2 && right.isConstantNode && right.value > 0) {
        return true;
      }
      // @ts-expect-error mathjs types
      if (right.isOperatorNode && right.op === '^' && right.args[1]?.value === 2 && left.isConstantNode && left.value > 0) {
        return true;
      }
    }
  }

  return false;
}

/**
 * Strips strictly positive factors e^g(x,y) or (x^2 + 1) from equation residual F(x,y) = 0.
 * Transforms y * e^x - e^x = 0  ->  (y - 1) * e^x = 0  ->  y - 1 = 0
 */
export function cancelPositiveExponentialFactors(node: MathNode): { node: MathNode; analysis: FactorAnalysis } {
  const analysis: FactorAnalysis = {
    canceledFactors: [],
    preservedFactors: [],
    hasPositiveExponentialFactor: false
  };

  if (!node) return { node, analysis };

  const current = unwrapParentheses(node);

  // Check if expression is an operator (e.g. Subtraction or Multiplication)
  // @ts-expect-error mathjs node types
  if (current.isOperatorNode) {
    const opNode = current as OperatorNode;

    // Pattern: A * factor - factor  =>  (A - 1)
    if (opNode.op === '-') {
      const left = unwrapParentheses(opNode.args[0]);
      const right = unwrapParentheses(opNode.args[1]);

      const isRightPosExp = isStrictlyPositiveNode(right);

      // @ts-expect-error mathjs types
      if (left.isOperatorNode && left.op === '*') {
        const leftArgs: MathNode[] = (left as any).args.map(unwrapParentheses);
        const rightStr = right.toString();

        const matchingIndex = leftArgs.findIndex((arg: MathNode) => arg.toString() === rightStr);

        if (matchingIndex !== -1 && isRightPosExp) {
          analysis.canceledFactors.push(rightStr);
          analysis.hasPositiveExponentialFactor = true;

          const remainingArgs = leftArgs.filter((_: MathNode, idx: number) => idx !== matchingIndex);
          const remainingLeftStr = remainingArgs.length === 1 ? remainingArgs[0].toString() : `(${remainingArgs.map((a: MathNode) => a.toString()).join(' * ')})`;

          const newExprString = `${remainingLeftStr} - 1`;
          return {
            node: parse(newExprString),
            analysis
          };
        }
      }
    }

    // Pattern: (A - B) * factor = 0 => A - B = 0 (when factor > 0)
    if (opNode.op === '*') {
      const factors: MathNode[] = (opNode as any).args.map(unwrapParentheses);
      const nonCanceled: MathNode[] = [];

      for (const factor of factors) {
        if (isStrictlyPositiveNode(factor)) {
          const factorStr = factor.toString();
          analysis.canceledFactors.push(factorStr);
          analysis.hasPositiveExponentialFactor = true;
        } else {
          nonCanceled.push(factor);
          analysis.preservedFactors.push(factor.toString());
        }
      }

      if (analysis.canceledFactors.length > 0) {
        if (nonCanceled.length === 0) {
          return { node: parse('1'), analysis };
        }
        const newExprStr = nonCanceled.length === 1 ? nonCanceled[0].toString() : `(${nonCanceled.map((f: MathNode) => f.toString()).join(' * ')})`;
        return { node: parse(newExprStr), analysis };
      }
    }
  }

  return { node: current, analysis };
}

/**
 * Main Symbolic Simplification & Domain Analysis Engine
 */
export function transformEquation(mathjsString: string, latex?: string): AlgebraTransformationResult {
  const rootNode = unwrapParentheses(parse(mathjsString));

  let plotType: 'explicit-y' | 'explicit-x' | 'implicit' = 'explicit-y';
  let evalString = mathjsString;
  let canonicalMathJS = mathjsString;

  // @ts-expect-error mathjs types
  if (rootNode.isOperatorNode && rootNode.op === '==') {
    const left = unwrapParentheses((rootNode as any).args[0]);
    const right = unwrapParentheses((rootNode as any).args[1]);

    // @ts-expect-error mathjs types
    if (left.isSymbolNode && left.name === 'y') {
      plotType = 'explicit-y';
      evalString = right.toString();
    // @ts-expect-error mathjs types
    } else if (left.isSymbolNode && left.name === 'x') {
      plotType = 'explicit-x';
      evalString = right.toString();
    } else {
      plotType = 'implicit';
      canonicalMathJS = `${left.toString()} - (${right.toString()})`;
      evalString = canonicalMathJS;
    }
  }

  // Domain constraint extraction
  const parsedEvalNode = unwrapParentheses(parse(evalString));
  const domainConstraints = extractDomainConstraints(parsedEvalNode);

  // Perform Positive Factor Cancellation (Layer 1 CAS Pass)
  const { node: canceledNode, analysis: factorAnalysis } = cancelPositiveExponentialFactors(parsedEvalNode);

  let finalEvalNode = canceledNode;
  let simplifiedMathJS = canceledNode.toString();

  // Try ComputeEngine simplification
  if (factorAnalysis.canceledFactors.length === 0 && plotType === 'implicit') {
    try {
      const ceBoxed = ce.parse(simplifiedMathJS);
      const simplifiedCE = ceBoxed.simplify();
      if (simplifiedCE && simplifiedCE.json) {
        const ceMathJS = String(simplifiedCE);
        if (ceMathJS && ceMathJS !== 'Nothing' && !ceMathJS.includes('Error')) {
          try {
            const testParse = unwrapParentheses(parse(ceMathJS));
            if (ceMathJS.length < simplifiedMathJS.length) {
              finalEvalNode = testParse;
              simplifiedMathJS = ceMathJS;
            }
          } catch {
            // Fall back to canceledNode
          }
        }
      }
    } catch {
      // Fall back gracefully
    }
  }

  // If simplified implicit equation is of form y - c = 0, convert to explicit-y path y = c
  if (plotType === 'implicit') {
    const unwrappedFinal = unwrapParentheses(finalEvalNode);
    // @ts-expect-error mathjs types
    if (unwrappedFinal.isOperatorNode && unwrappedFinal.op === '-') {
      const left = unwrapParentheses((unwrappedFinal as any).args[0]);
      const right = unwrapParentheses((unwrappedFinal as any).args[1]);
      // @ts-expect-error mathjs types
      if (left.isSymbolNode && left.name === 'y' && right.isConstantNode) {
        plotType = 'explicit-y';
        const val = (right as any).value as number;
        finalEvalNode = parse(String(val));
        simplifiedMathJS = `y == ${val}`;
      }
    }
  }

  // Determine Pipeline Stage Classification
  let pipelineStage: 'explicit-fast-path' | 'layer-1-cas-simplified' | 'layer-2-implicit-quadtree' = 'layer-2-implicit-quadtree';

  if (plotType === 'explicit-y' || plotType === 'explicit-x') {
    pipelineStage = factorAnalysis.canceledFactors.length > 0 ? 'layer-1-cas-simplified' : 'explicit-fast-path';
  } else if (factorAnalysis.canceledFactors.length > 0 || simplifiedMathJS !== canonicalMathJS) {
    pipelineStage = 'layer-1-cas-simplified';
  }

  const manifoldNode = convertMathJsToManifold(finalEvalNode);

  return {
    originalLatex: latex,
    canonicalMathJS,
    simplifiedMathJS,
    simplifiedNode: manifoldNode,
    domainConstraints,
    factorAnalysis,
    pipelineStage,
    plotType,
    evalString: finalEvalNode.toString()
  };
}
