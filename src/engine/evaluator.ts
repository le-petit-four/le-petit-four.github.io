import { parse } from 'mathjs';
import type { MathNode, SymbolNode as MathSymbolNode, ConstantNode as MathConstantNode, OperatorNode as MathOperatorNode, AssignmentNode as MathAssignmentNode, FunctionNode as MathFunctionNode, ArrayNode as MathArrayNode } from 'mathjs';
import type { ManifoldNode } from './ast';
import { mathJSONToMathJS, formatCortexError } from './mathjson';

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
  mathjsString?: string;
  evalString?: string;
  plotType?: 'explicit-y' | 'explicit-x' | 'implicit';
}

function is2x2Matrix(node: ManifoldNode): boolean {
  if (node.type === 'Matrix') {
    return node.elements.length === 2 && node.elements[0]?.length === 2;
  }
  if (node.type === 'Assignment') {
    return is2x2Matrix(node.value);
  }
  return false;
}

export function parseExpression(mathJSON: any): ParseResult {
  try {
    if (!mathJSON || mathJSON === 'Nothing' || (Array.isArray(mathJSON) && mathJSON[0] === 'Nothing')) {
      return { node: { type: 'Constant', value: 0 }, error: undefined }; // Treat as just an empty string for the UI, but we won't render it
    }

    // First, check if MathJSON itself is an Error node
    if (Array.isArray(mathJSON) && (mathJSON[0] === 'Error' || mathJSON[0] === 'ErrorCode')) {
      const friendlyMsg = formatCortexError(mathJSON);
      return { node: { type: 'Constant', value: 0 }, error: `Compute Engine: ${friendlyMsg}` };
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

    // Test for invalid function calls like "sin()" that parse but throw on evaluation
    try {
      evalNode.compile().evaluate({ x: 1, y: 1, e: Math.E, pi: Math.PI });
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
      isMatrix: is2x2Matrix(manifoldNode),
      mathjsString,
      evalString,
      plotType
    };

  } catch (error: any) {
    return {
      node: { type: 'Constant', value: 0 },
      error: error.message || 'Unknown error'
    };
  }
}
