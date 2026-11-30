import { parse } from './mathjsInstance';
import type { MathNode, SymbolNode as MathSymbolNode, ConstantNode as MathConstantNode, OperatorNode as MathOperatorNode, AssignmentNode as MathAssignmentNode, FunctionNode as MathFunctionNode, ArrayNode as MathArrayNode } from 'mathjs';
import type { ExprNode } from './ast';
import { mathJSONToMathJS, formatCortexError, isPlaceholderOrTransientToken, bareFunctionName, emptyFunctionMessage, isPrefixFunctionSymbol } from './mathjson';
import { transformEquation, type DomainConstraint } from './algebra';
import { ce } from './computeEngine';


/**
 * Rewrites LaTeX that Cortex reads differently from a grapher's user before
 * parsing. `x!=y` is read as "x not equal to y"; in LaTeX "not equal" is
 * `\ne`, so `!=` here is a factorial followed by `=`. A space keeps them
 * apart (`x! =y` parses as x! = y).
 */
export function normalizeLatexForParse(latex: string): string {
  return latex.replace(/!=/g, '! =');
}

export function parseLatexToMathJSON(latex: string): any {
  try {
    if (!latex || latex.trim() === '') return null;
    return ce.parse(normalizeLatexForParse(latex)).json;
  } catch {
    return null;
  }
}

/**
 * Converts a mathjs AST Node into our expression AST (ExprNode).
 */
export function convertMathJsToExpr(node: MathNode): ExprNode {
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
        left: convertMathJsToExpr(opNode.args[0]),
        right: convertMathJsToExpr(opNode.args[1])
      };
    }

    return {
      type: 'Operator',
      operator: opNode.op,
      args: opNode.args.map(convertMathJsToExpr)
    };
  }

  // @ts-expect-error mathjs node types
  if (node.isAssignmentNode) {
    const assignNode = node as MathAssignmentNode;
    return {
      type: 'Assignment',
      name: assignNode.name,
      value: convertMathJsToExpr(assignNode.value)
    };
  }

  // @ts-expect-error mathjs node types
  if (node.isFunctionNode) {
    const fnNode = node as MathFunctionNode;
    return {
      type: 'Function',
      fn: fnNode.fn.name,
      args: fnNode.args.map(convertMathJsToExpr)
    };
  }

  // @ts-expect-error mathjs node types
  if (node.isParenthesisNode) {
    return convertMathJsToExpr((node as any).content);
  }

  // @ts-expect-error mathjs node types
  if (node.isArrayNode) {
    const arrNode = node as MathArrayNode;
    // We'll treat 1D arrays as 1xN matrices or N-dim vectors
    const elements = arrNode.items.map(item => {
      // @ts-expect-error mathjs node types
      if (item.isArrayNode) {
        return (item as MathArrayNode).items.map(convertMathJsToExpr);
      }
      return [convertMathJsToExpr(item)];
    });

    return {
      type: 'Matrix',
      elements
    };
  }

  return { type: 'Constant', value: 0 };
}

/**
 * Names a cell may use without defining them: the plot variables and the
 * constants both back ends know (mathjs, and the GLSL compiler's `Symbol`
 * case). mathjs knows more (`phi` is the golden ratio there, while `\phi`
 * is just a Greek letter to the user), so this list is explicit.
 */
export const KNOWN_SYMBOLS: ReadonlySet<string> = new Set(['x', 'y', 'pi', 'e', 'tau']);

const GREEK_DISPLAY: Record<string, string> = {
  alpha: 'α', beta: 'β', gamma: 'γ', delta: 'δ', epsilon: 'ε', zeta: 'ζ', eta: 'η',
  theta: 'θ', iota: 'ι', kappa: 'κ', lambda: 'λ', mu: 'μ', nu: 'ν', xi: 'ξ',
  rho: 'ρ', sigma: 'σ', upsilon: 'υ', phi: 'φ', chi: 'χ', psi: 'ψ', omega: 'ω',
};

/**
 * Symbols in a mathjs expression that are neither plot variables nor known
 * constants, in order of first appearance. Function names are not symbols.
 */
export function findUnknownSymbols(node: MathNode): string[] {
  const unknown: string[] = [];
  node.traverse((child, path) => {
    // @ts-expect-error mathjs node types
    if (!child.isSymbolNode || path === 'fn') return;
    const name = (child as MathSymbolNode).name;
    if (!KNOWN_SYMBOLS.has(name) && !unknown.includes(name)) unknown.push(name);
  });
  return unknown;
}

/** "Unknown constant a (...)" / "Unknown constants a, b (...)", Greek names as letters. */
export function unknownSymbolsMessage(names: readonly string[]): string {
  const shown = names.map((n) => GREEK_DISPLAY[n] ?? n).join(', ');
  return `Unknown constant${names.length > 1 ? 's' : ''} ${shown} (x, y, π, e, τ only for now)`;
}

export interface ParseResult {
  node: ExprNode;
  error?: string;
  isMatrix?: boolean;
  isVector?: boolean;
  /** True if 2D vector expression is free of x, y variables and evaluates to a constant numerical vector */
  isConstantVector?: boolean;
  /** Numerical [vx, vy] values extracted for constant 2D vectors rendered at (0,0) origin */
  constantVectorValue?: [number, number];
  mathjsString?: string;
  evalString?: string;
  plotType?: 'explicit-y' | 'explicit-x' | 'implicit';
  /**
   * Set for well-formed input that is shown but not evaluated or drawn
   * (integrals, derivatives, limits, sums, determinants, 3D vectors, 3x3
   * matrices). Not an error.
   */
  displayOnly?: string;
  /** Simplified residual F(x, y) of an implicit equation F = 0, for the GLSL compiler. */
  implicitNode?: ExprNode;
  mathJSON?: any;
  domainConstraints?: DomainConstraint[];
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
function isMissingArgument(arg: unknown): boolean {
  if (isPlaceholderOrTransientToken(arg)) return true;
  return Array.isArray(arg) && arg[0] === 'Error' && JSON.stringify(arg[1]) === JSON.stringify("'missing'");
}

function detectMathJSONError(json: any): string | null {
  if (!json) return null;

  if (typeof json === 'string') {
    if (isPlaceholderOrTransientToken(json)) {
      return 'Incomplete expression or missing argument';
    }
    const fn = bareFunctionName(json);
    return fn ? emptyFunctionMessage(fn) : null;
  }

  if (Array.isArray(json)) {
    if (json.length === 0) return null;
    const op = json[0];

    if (isPlaceholderOrTransientToken(op)) {
      return 'Incomplete expression or missing argument';
    }

    if (op === 'Error' || op === 'ErrorCode') {
      return formatCortexError(json);
    }

    // sin() and sin^2 with nothing after: the call exists but its argument
    // is Cortex's 'missing' error or a placeholder token.
    const fn = bareFunctionName(op);
    if (fn && json.length === 2 && isMissingArgument(json[1])) return emptyFunctionMessage(fn);

    // The head is a function name by position, not a bare one.
    for (let i = 1; i < json.length; i++) {
      // `erf x` is ["Multiply", "erf", "x"]; the converter makes it a call.
      if (op === 'Multiply' && i + 1 < json.length && isPrefixFunctionSymbol(json[i])) continue;
      const childErr = detectMathJSONError(json[i]);
      if (childErr) return childErr;
    }
  } else if (typeof json === 'object') {
    if (json.error) return String(json.error);
    if (json.sym && isPlaceholderOrTransientToken(json.sym)) {
      return 'Incomplete expression or missing argument';
    }
  }

  return null;
}

const DISPLAY_ONLY_HEADS: Record<string, string> = {
  Integrate: 'integrals',
  D: 'derivatives',
  Derivative: 'derivatives',
  PartialDerivative: 'derivatives',
  Limit: 'limits',
  Sum: 'sums',
  Product: 'products',
  Determinant: 'determinants',
};

/** First display-only operator found in a MathJSON tree, if any. */
function findDisplayOnlyHead(json: any): string | null {
  if (!Array.isArray(json) || json.length === 0) return null;
  if (typeof json[0] === 'string' && DISPLAY_ONLY_HEADS[json[0]]) return json[0];
  for (let i = 1; i < json.length; i++) {
    const found = findDisplayOnlyHead(json[i]);
    if (found) return found;
  }
  return null;
}

/** Drops `Limits` bounds so an indefinite integral's empty bounds are not read as missing input. */
function withoutLimits(json: any): any {
  if (!Array.isArray(json)) return json;
  return json.filter((part) => !(Array.isArray(part) && part[0] === 'Limits')).map(withoutLimits);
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

    const displayOnlyHead = findDisplayOnlyHead(mathJSON);
    if (displayOnlyHead) {
      const innerError = detectMathJSONError(withoutLimits(mathJSON));
      if (innerError) return { node: { type: 'Constant', value: 0 }, error: innerError };
      return {
        node: { type: 'Constant', value: 0 },
        mathJSON,
        displayOnly: `Display only: ${DISPLAY_ONLY_HEADS[displayOnlyHead]} are not evaluated yet`,
      };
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

    // Pass through Algebra Engine (Layer 1 CAS / Simplification & Domain Analysis)
    const algebraRes = transformEquation(mathjsString, latex);
    
    // The algebra layer owns plot classification: it returns the right-hand
    // side for y = f(x) / x = g(y), and the (possibly simplified) residual
    // F(x, y) for implicit equations F = 0.
    const evalString = algebraRes.evalString;
    const plotType: 'explicit-y' | 'explicit-x' | 'implicit' = algebraRes.plotType;
    const evalNode = parse(evalString);


    // Only 2D vectors and 2x2 matrices can be drawn; other shapes are shown only.
    // @ts-expect-error mathjs types
    if (rootNode.isArrayNode) {
      const rows = (rootNode as MathArrayNode).items;
      // @ts-expect-error mathjs types
      const cols = rows.length > 0 && rows[0].isArrayNode ? (rows[0] as MathArrayNode).items.length : 1;
      const isVectorShape = cols === 1;
      const drawable = isVectorShape ? rows.length === 2 : rows.length === 2 && cols === 2;
      if (!drawable) {
        return {
          node: convertMathJsToExpr(rootNode),
          mathjsString,
          mathJSON,
          displayOnly: isVectorShape
            ? `Display only: ${rows.length}D vectors are not drawn (2D only)`
            : `Display only: ${rows.length}×${cols} matrices are not drawn (2×2 only)`,
        };
      }
    }

    // No variables across rows yet: an undefined name would draw nothing
    // (or fail on the GPU) without saying why.
    const unknownSymbols = findUnknownSymbols(parsedNode);
    if (unknownSymbols.length > 0) {
      return {
        node: convertMathJsToExpr(rootNode),
        mathjsString,
        mathJSON,
        error: unknownSymbolsMessage(unknownSymbols),
      };
    }

    let isMatrix = false;
    let isVector = false;
    let isConstantVector = false;
    let constantVectorValue: [number, number] | undefined = undefined;

    // Test evaluation to accurately detect 2x2 matrices vs 2D vectors vs scalar functions
    try {
      const compiledEval = evalNode.compile();
      const res = compiledEval.evaluate({ x: 1, y: 1, e: Math.E, pi: Math.PI });
      const rawVal = res && typeof res.toArray === 'function' ? res.toArray() : res?.valueOf ? res.valueOf() : res;
      const val = rawVal && typeof rawVal.toArray === 'function' ? rawVal.toArray() : rawVal;

      if (Array.isArray(val)) {
        const is2x2 = val.length === 2 && Array.isArray(val[0]) && val[0].length === 2;
        if (is2x2) {
          // 2x2 Matrix (Linear Transformation)
          isMatrix = true;
        } else if (val.length === 2) {
          // 2D Vector / Vector Field
          isVector = true;
          const v0x = Array.isArray(val[0]) ? val[0][0] : val[0];
          const v0y = Array.isArray(val[1]) ? val[1][0] : val[1];

          if (Number.isFinite(v0x) && Number.isFinite(v0y)) {
            // Check if evaluation is invariant over varying x and y coordinates
            try {
              const res2 = compiledEval.evaluate({ x: 4.5, y: -7.2, e: Math.E, pi: Math.PI });
              const rawVal2 = res2 && typeof res2.toArray === 'function' ? res2.toArray() : res2?.valueOf ? res2.valueOf() : res2;
              const val2 = rawVal2 && typeof rawVal2.toArray === 'function' ? rawVal2.toArray() : rawVal2;

              if (Array.isArray(val2) && val2.length === 2) {
                const v1x = Array.isArray(val2[0]) ? val2[0][0] : val2[0];
                const v1y = Array.isArray(val2[1]) ? val2[1][0] : val2[1];

                if (Math.abs(v0x - v1x) < 1e-9 && Math.abs(v0y - v1y) < 1e-9) {
                  const res3 = compiledEval.evaluate({ x: -12.1, y: 18.9, e: Math.E, pi: Math.PI });
                  const rawVal3 = res3 && typeof res3.toArray === 'function' ? res3.toArray() : res3?.valueOf ? res3.valueOf() : res3;
                  const val3 = rawVal3 && typeof rawVal3.toArray === 'function' ? rawVal3.toArray() : rawVal3;

                  if (Array.isArray(val3) && val3.length === 2) {
                    const v2x = Array.isArray(val3[0]) ? val3[0][0] : val3[0];
                    const v2y = Array.isArray(val3[1]) ? val3[1][0] : val3[1];

                    if (Math.abs(v0x - v2x) < 1e-9 && Math.abs(v0y - v2y) < 1e-9) {
                      isConstantVector = true;
                      constantVectorValue = [v0x, v0y];
                    }
                  }
                }
              }
            } catch {
              // Ignore evaluation errors for test points
            }
          }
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

    const exprNode: ExprNode = convertMathJsToExpr(rootNode);

    return {
      node: exprNode,
      error: undefined,
      isMatrix,
      isVector,
      isConstantVector,
      constantVectorValue,
      mathjsString,
      evalString,
      plotType,
      implicitNode: plotType === 'implicit' ? algebraRes.simplifiedNode : undefined,
      mathJSON,
      domainConstraints: algebraRes.domainConstraints
    };

  } catch (error: any) {
    return {
      node: { type: 'Constant', value: 0 },
      error: error.message || 'Unknown error'
    };
  }
}
