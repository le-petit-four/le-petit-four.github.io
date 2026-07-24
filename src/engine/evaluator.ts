import { parse } from 'mathjs';
import type { MathNode, SymbolNode as MathSymbolNode, ConstantNode as MathConstantNode, OperatorNode as MathOperatorNode, AssignmentNode as MathAssignmentNode, FunctionNode as MathFunctionNode, ArrayNode as MathArrayNode } from 'mathjs';
import { ComputeEngine } from '@cortex-js/compute-engine';
import type { ManifoldNode } from './ast';
import { mathJSONToMathJS, formatCortexError } from './mathjson';

const ce = new ComputeEngine();

export function parseLatexToMathJSON(latex: string): any {
  try {
    if (!latex || latex.trim() === '') return null;
    return ce.parse(latex).json;
  } catch {
    return null;
  }
}

/**
 * Converts a mathjs AST Node into our custom Manifold AST.
 */
export function convertMathJsToManifold(node: MathNode): ManifoldNode {
  // @ts-expect-error mathjs node types
  if (node.isConstantNode) {
    return {
      type: 'Constant',
      value: (node as MathConstantNode).value as number
    };
  }

  // @ts-expect-error mathjs node types
  if (node.isSymbolNode) {
    return {
      type: 'Symbol',
      name: (node as MathSymbolNode).name
    };
  }

  // @ts-expect-error mathjs node types
  if (node.isOperatorNode) {
    const opNode = node as MathOperatorNode;

    if (opNode.op === '==') {
      return {
        type: 'Equation',
        left: convertMathJsToManifold(opNode.args[0]),
        right: convertMathJsToManifold(opNode.args[1])
      };
    }

    return {
      type: 'Operator',
      operator: opNode.op,
      args: opNode.args.map(convertMathJsToManifold)
    };
  }

  // @ts-expect-error mathjs node types
  if (node.isAssignmentNode) {
    const assignNode = node as MathAssignmentNode;
    return {
      type: 'Assignment',
      name: assignNode.name,
      value: convertMathJsToManifold(assignNode.value)
    };
  }

  // @ts-expect-error mathjs node types
  if (node.isFunctionNode) {
    const fnNode = node as MathFunctionNode;
    return {
      type: 'Function',
      fn: fnNode.fn.name,
      args: fnNode.args.map(convertMathJsToManifold)
    };
  }

  // @ts-expect-error mathjs node types
  if (node.isParenthesisNode) {
    return convertMathJsToManifold((node as any).content);
  }

  // @ts-expect-error mathjs node types
  if (node.isArrayNode) {
    const arrNode = node as MathArrayNode;
    // We'll treat 1D arrays as 1xN matrices or N-dim vectors
    const elements = arrNode.items.map(item => {
      // @ts-expect-error mathjs node types
      if (item.isArrayNode) {
        return (item as MathArrayNode).items.map(convertMathJsToManifold);
      }
      return [convertMathJsToManifold(item)];
    });

    return {
      type: 'Matrix',
      elements
    };
  }

  return { type: 'Constant', value: 0 };
}

export interface ParseResult {
  node: ManifoldNode;
  error?: string;
  isMatrix?: boolean;
  isVector?: boolean;
  mathjsString?: string;
  evalString?: string;
  plotType?: 'explicit-y' | 'explicit-x' | 'implicit';
  mathJSON?: any;
}

export function hasUnbalancedLatexBrackets(latex: string): boolean {
  let parens = 0;
  let brackets = 0;
  let braces = 0;
  let escaped = false;

  for (let i = 0; i < latex.length; i++) {
    const char = latex[i];
    if (escaped) {
      escaped = false;
      continue;
    }
    if (char === '\\') {
      escaped = true;
      continue;
    }
    if (char === '(') parens++;
    else if (char === ')') parens--;
    else if (char === '[') brackets++;
    else if (char === ']') brackets--;
    else if (char === '{') braces++;
    else if (char === '}') braces--;

    if (parens < 0 || brackets < 0 || braces < 0) return true;
  }

  return parens !== 0 || brackets !== 0 || braces !== 0;
}

/**
 * Traverses MathJSON structure recursively to find any Cortex error nodes.
 */
function detectMathJSONError(json: any): string | null {
  if (!json) return null;

  if (json === 'Nothing') {
    return 'Incomplete expression or missing argument';
  }

  if (Array.isArray(json)) {
    if (json.length === 0) return null;
    const op = json[0];

    if (op === 'Nothing') {
      return 'Incomplete expression or missing argument';
    }

    if (op === 'Error' || op === 'ErrorCode') {
      return formatCortexError(json);
    }

    for (let i = 1; i < json.length; i++) {
      const childErr = detectMathJSONError(json[i]);
      if (childErr) return childErr;
    }
  } else if (typeof json === 'object') {
    if (json.error) return String(json.error);
  }

  return null;
}

export function parseExpression(mathJSON: any, latex?: string): ParseResult {
  try {
    if (latex && latex.trim() !== '' && hasUnbalancedLatexBrackets(latex)) {
      return {
        node: { type: 'Constant', value: 0 },
        error: 'Unbalanced or missing closing brackets'
      };
    }

    if ((mathJSON === null || mathJSON === undefined) && latex && latex.trim() !== '') {
      mathJSON = parseLatexToMathJSON(latex);
    }

    const errorMsg = detectMathJSONError(mathJSON);
    if (errorMsg) {
      return {
        node: { type: 'Constant', value: 0 },
        error: errorMsg
      };
    }

    if (!mathJSON || mathJSON === 'Nothing' || (Array.isArray(mathJSON) && (mathJSON.length === 0 || mathJSON[0] === 'Nothing'))) {
      return { node: { type: 'Constant', value: 0 }, error: undefined }; // Treat as blank line
    }

    // Convert MathJSON to MathJS strict string
    const mathjsString = mathJSONToMathJS(mathJSON);

    // Parse the mathematically strict string with mathjs
    const parsedNode = parse(mathjsString);

    // Remove parentheses for analysis
    let rootNode = parsedNode;
    // @ts-expect-error mathjs types
    while (rootNode.isParenthesisNode) {
      rootNode = (rootNode as any).content;
    }

    let evalString = mathjsString;
    let plotType: 'explicit-y' | 'explicit-x' | 'implicit' = 'explicit-y';
    let evalNode = parsedNode;

    // @ts-expect-error mathjs types
    if (rootNode.isOperatorNode && rootNode.op === '==') {
      const left = (rootNode as any).args[0];
      const right = (rootNode as any).args[1];

      if (left.isSymbolNode && left.name === 'y') {
        plotType = 'explicit-y';
        evalNode = right;
        evalString = right.toString();
      } else if (left.isSymbolNode && left.name === 'x') {
        plotType = 'explicit-x';
        evalNode = right;
        evalString = right.toString();
      } else {
        plotType = 'implicit';
        evalString = `(${left.toString()}) - (${right.toString()})`;
        evalNode = parse(evalString);
      }
    }

    let isMatrix = false;
    let isVector = false;

    // Test evaluation to accurately detect 2x2 matrices vs 2D vectors vs scalar functions
    try {
      const res = evalNode.compile().evaluate({ x: 1, y: 1, e: Math.E, pi: Math.PI });
      const rawVal = res && typeof res.toArray === 'function' ? res.toArray() : res?.valueOf ? res.valueOf() : res;
      const val = rawVal && typeof rawVal.toArray === 'function' ? rawVal.toArray() : rawVal;

      if (Array.isArray(val)) {
        if (val.length === 2 && Array.isArray(val[0]) && val[0].length === 2) {
          // 2x2 Matrix (Linear Transformation)
          isMatrix = true;
        } else if (val.length === 2) {
          // 2D Vector / Vector Field
          isVector = true;
        }
      }
    } catch (evalErr: any) {
      if (evalErr.message && !evalErr.message.includes('Undefined symbol')) {
        return {
           node: { type: 'Constant', value: 0 },
           error: evalErr.message,
        };
      }
    }

    const manifoldNode = convertMathJsToManifold(parsedNode);

    return {
      node: manifoldNode,
      error: undefined,
      isMatrix,
      isVector,
      mathjsString,
      evalString,
      plotType,
      mathJSON
    };

  } catch (error: any) {
    return {
      node: { type: 'Constant', value: 0 },
      error: error.message || 'Unknown error'
    };
  }
}
