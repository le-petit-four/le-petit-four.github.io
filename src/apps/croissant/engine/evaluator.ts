import { parse } from './mathjsInstance';
import type { MathNode, SymbolNode as MathSymbolNode, ConstantNode as MathConstantNode, OperatorNode as MathOperatorNode, AssignmentNode as MathAssignmentNode, FunctionNode as MathFunctionNode, ArrayNode as MathArrayNode } from 'mathjs';
import type { ExprNode } from './ast';
import { mathJSONToMathJS, cortexError, isPlaceholderOrTransientToken, bareFunctionName, isPrefixFunctionSymbol } from './mathjson';
import { EngineError, type EngineMessage, type NotEvaluated } from './engineMessage';
import { transformEquation, type DomainConstraint } from './algebra';
import { ce } from './computeEngine';
import { symbolsOf } from './symbols';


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
 * Like parseLatexToMathJSON, but only resolves what the notation means
 * (products, brackets, numbers) and simplifies nothing: canonical form turns
 * `a/a` into 1 and `1/(1/a)` into a, which loses where they are undefined.
 * Used to read the domain, not to evaluate.
 */
export function parseLatexUncanceled(latex: string): any {
  return ce.parse(normalizeLatexForParse(latex), { form: ['InvisibleOperator', 'Number', 'Flatten', 'Order'] }).json;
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
  return symbolsOf(node).filter(name => !KNOWN_SYMBOLS.has(name));
}

export interface ParseResult {
  node: ExprNode;
  error?: EngineMessage;
  isMatrix?: boolean;
  isVector?: boolean;
  /** True if a 2D vector reads neither x nor y, not even in a factor that cancels, and is finite and real */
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
  displayOnly?: EngineMessage;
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

function detectMathJSONError(json: any): EngineMessage | null {
  if (!json) return null;

  if (typeof json === 'string') {
    if (isPlaceholderOrTransientToken(json)) {
      return { code: 'incomplete' };
    }
    const fn = bareFunctionName(json);
    return fn ? { code: 'empty-function', name: fn } : null;
  }

  if (Array.isArray(json)) {
    if (json.length === 0) return null;
    const op = json[0];

    if (isPlaceholderOrTransientToken(op)) {
      return { code: 'incomplete' };
    }

    if (op === 'Error' || op === 'ErrorCode') {
      return cortexError(json);
    }

    // sin() and sin^2 with nothing after: the call exists but its argument
    // is Cortex's 'missing' error or a placeholder token.
    const fn = bareFunctionName(op);
    if (fn && json.length === 2 && isMissingArgument(json[1])) return { code: 'empty-function', name: fn };

    // The head is a function name by position, not a bare one.
    for (let i = 1; i < json.length; i++) {
      // `erf x` is ["Multiply", "erf", "x"]; the converter makes it a call.
      if (op === 'Multiply' && i + 1 < json.length && isPrefixFunctionSymbol(json[i])) continue;
      const childErr = detectMathJSONError(json[i]);
      if (childErr) return childErr;
    }
  } else if (typeof json === 'object') {
    if (json.error) return { code: 'syntax', cortex: String(json.error) };
    if (json.sym && isPlaceholderOrTransientToken(json.sym)) {
      return { code: 'incomplete' };
    }
  }

  return null;
}

const DISPLAY_ONLY_HEADS: Record<string, NotEvaluated> = {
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



/** Columns of a mathjs array literal: 1 for a vector `[a, b]` or `[[a], [b]]`. */
function arrayColumns(node: MathArrayNode): number {
  const first = node.items[0];
  // @ts-expect-error mathjs types
  return first && first.isArrayNode ? (first as MathArrayNode).items.length : 1;
}

/** Plain nested arrays from a mathjs result (a Matrix, an array or a scalar). */
function toPlain(value: any): any {
  const raw = value && typeof value.toArray === 'function' ? value.toArray() : value;
  return raw && typeof raw.toArray === 'function' ? raw.toArray() : raw;
}

const isFiniteNumber = (v: unknown): v is number => typeof v === 'number' && Number.isFinite(v);

const CONSTANT_SCOPE = { e: Math.E, pi: Math.PI };

/**
 * Entries of a 2x2 matrix that reads neither x nor y, or null unless all
 * four are finite real numbers (`sqrt(-1)` gives a complex number).
 */
function evaluateConstantMatrix(node: MathNode): number[][] | null {
  try {
    const val = toPlain(node.compile().evaluate({ ...CONSTANT_SCOPE }));
    if (!Array.isArray(val) || val.length !== 2) return null;
    if (!val.every((row) => Array.isArray(row) && row.length === 2 && row.every(isFiniteNumber))) return null;
    return val as number[][];
  } catch {
    return null;
  }
}

/** [vx, vy] of a 2D vector that reads neither x nor y, or null unless both are finite numbers. */
function evaluateConstantVector(node: MathNode): [number, number] | null {
  try {
    const val = toPlain(node.compile().evaluate({ ...CONSTANT_SCOPE }));
    if (!Array.isArray(val) || val.length !== 2) return null;
    const vx = Array.isArray(val[0]) ? val[0][0] : val[0];
    const vy = Array.isArray(val[1]) ? val[1][0] : val[1];
    return isFiniteNumber(vx) && isFiniteNumber(vy) ? [vx, vy] : null;
  } catch {
    return null;
  }
}

export function parseExpression(mathJSON: any, latex?: string): ParseResult {
  try {
    if (latex && latex.trim() !== '' && hasUnbalancedLatexBrackets(latex)) {
      return {
        node: { type: 'Constant', value: 0 },
        error: { code: 'unbalanced-brackets' }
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
        displayOnly: { code: 'not-evaluated', what: DISPLAY_ONLY_HEADS[displayOnlyHead] },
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
    const algebraRes = transformEquation(mathjsString, latex, parsedNode);
    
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
      const cols = arrayColumns(rootNode as MathArrayNode);
      const isVectorShape = cols === 1;
      const drawable = isVectorShape ? rows.length === 2 : rows.length === 2 && cols === 2;
      if (!drawable) {
        return {
          node: convertMathJsToExpr(rootNode),
          mathjsString,
          mathJSON,
          displayOnly: isVectorShape
            ? { code: 'vector-size', size: rows.length }
            : { code: 'matrix-size', rows: rows.length, cols },
        };
      }
    }

    // No variables across rows yet: an undefined name would draw nothing
    // (or fail on the GPU) without saying why.
    const names = symbolsOf(algebraRes.sourceNode);
    // The canonical form can bring in a name of its own: `1/0` is ComplexInfinity.
    const unknownSymbols = [...new Set([...names.filter(name => !KNOWN_SYMBOLS.has(name)), ...findUnknownSymbols(parsedNode)])];
    if (unknownSymbols.length > 0) {
      return {
        node: convertMathJsToExpr(rootNode),
        mathjsString,
        mathJSON,
        error: { code: 'unknown-symbols', names: unknownSymbols.map((n) => GREEK_DISPLAY[n] ?? n) },
      };
    }

    let isMatrix = false;
    let isVector = false;
    let isConstantVector = false;
    let constantVectorValue: [number, number] | undefined = undefined;

    // Classify by which symbols the cell reads, not by sampled values: a
    // sample can agree by accident (`sin(20 pi x)` is 0 at every sample).
    const readsXY = names.includes('x') || names.includes('y');
    const rowError = (error: EngineMessage): ParseResult => ({
      node: convertMathJsToExpr(rootNode),
      mathjsString,
      mathJSON,
      error,
    });

    // One trial evaluation gives the shape of the value (it also covers
    // arithmetic such as `2 * [[1, 0], [0, 1]]`, whose root is not an array)
    // and surfaces errors mathjs only raises when run. Only the shape is
    // read from it, never the values.
    let shape: 'scalar' | 'vector' | 'matrix' | 'other' = 'scalar';
    try {
      const val = toPlain(evalNode.compile().evaluate({ x: 1, y: 1, ...CONSTANT_SCOPE }));
      if (Array.isArray(val)) {
        if (val.length === 2 && Array.isArray(val[0]) && val[0].length === 2) shape = 'matrix';
        else if (val.length === 2) shape = 'vector';
        else shape = 'other';
      }
    } catch (evalErr: any) {
      if (evalErr.message && !evalErr.message.includes('Undefined symbol')) {
        return {
          node: { type: 'Constant', value: 0 },
          error: { code: 'other', detail: evalErr.message },
        };
      }
    }

    if (shape === 'matrix') {
      // A 2x2 matrix (linear transformation) is drawn once, so it cannot
      // read x or y.
      if (readsXY) return rowError({ code: 'matrix-not-constant' });
      if (!evaluateConstantMatrix(evalNode)) return rowError({ code: 'matrix-not-real' });
      isMatrix = true;
    } else if (shape === 'vector') {
      // 2D vector, or a vector field if it reads x or y. A remaining domain
      // constraint means it did as typed: `[x/x, 2]` is [1, 2] except at x = 0.
      isVector = true;
      if (!readsXY && algebraRes.domainConstraints.length === 0) {
        const value = evaluateConstantVector(evalNode);
        if (value) {
          isConstantVector = true;
          constantVectorValue = value;
        }
      }
    } else if (shape === 'scalar') {
      // A scalar with no `=` is drawn as y = f(x), which supplies only x.
      // @ts-expect-error mathjs types
      const isEquation = rootNode.isOperatorNode && (rootNode as MathOperatorNode).op === '==';
      // @ts-expect-error mathjs types
      const isAssignment = rootNode.isAssignmentNode;
      if (!isEquation && !isAssignment && names.includes('y')) {
        return rowError({ code: 'expression-uses-y' });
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
      error: error instanceof EngineError ? error.detail : { code: 'other', detail: error.message || '' }
    };
  }
}
