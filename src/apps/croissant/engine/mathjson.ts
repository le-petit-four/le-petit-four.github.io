import { EngineError, type EngineMessage } from './engineMessage';

/** The message for a Cortex error node, `["Error", ...]`. */
export function cortexError(json: any): EngineMessage {
  const inner = json[1];
  const code = typeof inner === 'string' ? inner
    : Array.isArray(inner) ? (inner[0] === 'ErrorCode' && inner[1]) || inner[0]
    : undefined;
  if (!code) return { code: 'other', detail: '' };
  // Cortex quotes its codes: "'unexpected-delimiter'".
  return { code: 'syntax', cortex: String(code).replace(/'/g, '') };
}

/**
 * MathJSON heads of the one-argument functions `mathJSONToMathJS` maps, with
 * the name the user typed. Cortex reads a function name with nothing after it
 * (`\\sin`, `y=\\ln`) as a bare symbol of that name, not as a call.
 */
const FUNCTION_NAMES: Record<string, string> = {
  Sin: 'sin', Cos: 'cos', Tan: 'tan', Sec: 'sec', Csc: 'csc', Cot: 'cot',
  Arcsin: 'arcsin', Arccos: 'arccos', Arctan: 'arctan',
  Arcsec: 'arcsec', Arccsc: 'arccsc', Arccot: 'arccot', arccot: 'arccot',
  Sinh: 'sinh', Cosh: 'cosh', Tanh: 'tanh', Sech: 'sech', Csch: 'csch', Coth: 'coth',
  Arsinh: 'arsinh', Arcosh: 'arcosh', Artanh: 'artanh',
  Arsech: 'arsech', Arcsch: 'arcsch', Arcoth: 'arcoth',
  Ln: 'ln', Log: 'log', Exp: 'exp', Sinc: 'sinc', Sign: 'sgn',
  Floor: 'floor', Ceil: 'ceil', Ceiling: 'ceil', Round: 'round',
  Min: 'min', Max: 'max', erf: 'erf', erfc: 'erfc',
};

/** The typed name when `token` is a function name used without an argument. */
export function bareFunctionName(token: unknown): string | null {
  return typeof token === 'string' && Object.hasOwn(FUNCTION_NAMES, token) ? FUNCTION_NAMES[token] : null;
}

export function isPlaceholderOrTransientToken(token: any): boolean {
  if (typeof token !== 'string') return false;
  const lower = token.toLowerCase();
  return (
    lower === 'nothing' ||
    lower === 'placeholder' ||
    lower === 'selection' ||
    lower === 'topic_marker' ||
    lower === 'topic' ||
    lower === '_' ||
    lower.startsWith('topic_') ||
    lower.startsWith('marker_') ||
    lower.startsWith('placeholder_') ||
    lower.startsWith('prompt_')
  );
}

/**
 * Function names that reach the converter as a bare symbol inside a product
 * when written without brackets (`\operatorname{erf}x` is
 * `["Multiply", "erf", "x"]`). With brackets they arrive as proper function
 * heads; see DECLARED_FUNCTIONS in computeEngine.ts.
 */
const PREFIX_FUNCTION_SYMBOLS: Record<string, (arg: string) => string> = {
  erf: (a) => `erf(${a})`,
  erfc: (a) => `(1 - erf(${a}))`,
  arccot: (a) => `acot(${a})`,
  Sinc: (a) => `sinc(${a})`,
};

/** A prefix function symbol (`erf` in `erf x`) that the converter applies to the next factor. */
export function isPrefixFunctionSymbol(token: unknown): boolean {
  return typeof token === 'string' && Object.hasOwn(PREFIX_FUNCTION_SYMBOLS, token);
}

/** The value of a MathJSON integer literal, or null. */
function integerLiteral(json: any): number | null {
  if (typeof json === 'number' && Number.isInteger(json)) return json;
  if (json && typeof json === 'object' && !Array.isArray(json) && typeof json.num === 'string') {
    const n = Number(json.num);
    return Number.isInteger(n) ? n : null;
  }
  if (Array.isArray(json) && json[0] === 'Negate' && json.length === 2) {
    const n = integerLiteral(json[1]);
    return n === null ? null : -n;
  }
  return null;
}

/** [p, q] for a rational exponent p/q with integer literals, or null. */
function rationalLiteral(json: any): [number, number] | null {
  if (Array.isArray(json) && (json[0] === 'Rational' || json[0] === 'Divide') && json.length === 3) {
    const p = integerLiteral(json[1]);
    const q = integerLiteral(json[2]);
    if (p !== null && q !== null && q !== 0) return [p, q];
  }
  return null;
}

const isOdd = (n: number) => Math.abs(n) % 2 === 1;

export function mathJSONToMathJS(json: any): string {
  if (json === null || json === undefined) {
    throw new Error('Invalid MathJSON');
  }

  // Primitives
  if (typeof json === 'number') {
    return json.toString();
  }

  if (typeof json === 'string') {
    if (isPlaceholderOrTransientToken(json)) {
      throw new EngineError({ code: 'incomplete' });
    }
    // Map CE constants to MathJS constants
    if (json === 'Pi') return 'pi';
    if (json === 'ExponentialE') return 'e';
    if (json === 'Half') return '0.5';
    // Assume it's a variable name
    return json;
  }

  // Objects (Dictionaries) can appear in MathJSON (e.g. { num: "1.23" })
  if (!Array.isArray(json)) {
    if (json.num) return json.num;
    if (json.sym) {
      if (isPlaceholderOrTransientToken(json.sym)) {
        throw new EngineError({ code: 'incomplete' });
      }
      if (json.sym === 'Pi') return 'pi';
      if (json.sym === 'ExponentialE') return 'e';
      return json.sym;
    }
    throw new Error(`Unsupported MathJSON object: ${JSON.stringify(json)}`);
  }

  if (json.length === 0) {
    throw new Error('Empty MathJSON array');
  }

  const op = json[0];

  if (typeof op === 'string' && isPlaceholderOrTransientToken(op)) {
    throw new EngineError({ code: 'incomplete' });
  }

  // If the array represents an error
  if (op === 'Error' || op === 'ErrorCode') {
    throw new EngineError(cortexError(json));
  }

  // sin^{-1}(x) before canonical form (see parseLatexUncanceled) is
  // ["Apply", ["InverseFunction", "Sin"], "x"]; canonical form calls it Arcsin.
  const applied = op === 'Apply' && Array.isArray(json[1]) ? json[1] : null;
  if (applied?.[0] === 'InverseFunction' && /^(Sin|Cos|Tan|Sec|Csc|Cot)h?$/.test(applied[1])) {
    const name = applied[1].toLowerCase();
    return mathJSONToMathJS([`${name.endsWith('h') ? 'Ar' : 'Arc'}${name}`, ...json.slice(2)]);
  }

  // Intercept dynamically parsed operator names (like log_2 which Cortex might parse as a direct function invocation)
  if (typeof op === 'string') {
    if (/^log(_.*)?$/.test(op)) {
      const baseStr = op.startsWith('log_') ? op.substring(4) : '10';
      const base = baseStr.replace(/^{|}$/g, '');
      if (json.length > 1) {
        return `log(${mathJSONToMathJS(json[1])}, ${base})`;
      } else {
        throw new EngineError({ code: 'empty-function', name: 'log' });
      }
    }
    if (/^ln(_.*)?$/.test(op)) {
      if (json.length > 1) {
        return `log(${mathJSONToMathJS(json[1])})`;
      } else {
        throw new EngineError({ code: 'empty-function', name: 'ln' });
      }
    }
    if (/^lim(_.*)?$/.test(op)) {
      throw new EngineError({ code: 'not-evaluated', what: 'limits' });
    }
  }

  // Helper to map arguments recursively
  const args = json.slice(1).map(mathJSONToMathJS);

  switch (op) {
    case 'Equal':
      return `(${args[0]} == ${args[1]})`;

    case 'Rational':
      return `(${args[0]} / ${args[1]})`;

    // Basic Arithmetic
    case 'Add':
      return `(${args.join(' + ')})`;
    case 'Subtract':
      return `(${args[0]} - ${args[1] || 0})`; // Unary minus handled implicitly if args[1] undefined? No, Negate handles unary minus.
    case 'Negate':
      return `(-${args[0]})`;
    case 'Multiply': {
      // Intercept our \operatorname hacks for log/ln/lim
      // Cortex parses \operatorname{log}_2(x) as ["Multiply", "log_2", "x"]
      const transformedArgs: string[] = [];
      let i = 0;
      while (i < args.length) {
        const argStr = args[i];

        // Exact matches to prevent matching complex expressions that just happen to start with 'log'
        if (/^log(_.*)?$/.test(argStr)) {
          const baseStr = argStr.startsWith('log_') ? argStr.substring(4) : '10';
          const base = baseStr.replace(/^{|}$/g, '');
          if (i + 1 < args.length) {
            transformedArgs.push(`log(${args[i+1]}, ${base})`);
            i++; // Consume the next argument for the logarithm
          } else {
            throw new EngineError({ code: 'empty-function', name: 'log' });
          }
        } else if (/^ln(_.*)?$/.test(argStr)) {
          if (i + 1 < args.length) {
            transformedArgs.push(`log(${args[i+1]})`);
            i++;
          } else {
            throw new EngineError({ code: 'empty-function', name: 'ln' });
          }
        } else if (/^lim(_.*)?$/.test(argStr)) {
          throw new EngineError({ code: 'not-evaluated', what: 'limits' });
        } else if (PREFIX_FUNCTION_SYMBOLS[argStr] && i + 1 < args.length) {
          transformedArgs.push(PREFIX_FUNCTION_SYMBOLS[argStr](args[i + 1]));
          i++;
        } else {
          transformedArgs.push(argStr);
        }
        i++;
      }
      return `(${transformedArgs.join(' * ')})`;
    }
    case 'Divide':
      return `(${args[0]} / ${args[1]})`;
    case 'Power': {
      // x^(p/q) with q odd is real for negative x: (q-th root of x)^p. mathjs
      // would return a complex number there; the shader treats these
      // exponents the same way (exponentParity in glsl-compiler.ts).
      const ratio = rationalLiteral(json[2]);
      if (ratio && isOdd(ratio[1])) {
        const [p, q] = ratio[1] < 0 ? [-ratio[0], -ratio[1]] : ratio;
        return p === 1 ? `nthRoot(${args[0]}, ${q})` : `(nthRoot(${args[0]}, ${q}) ^ ${p})`;
      }
      // A negative numeric literal binds less tightly than ^ in mathjs.
      const base = args[0].startsWith('-') ? `(${args[0]})` : args[0];
      return `(${base} ^ ${args[1]})`;
    }
    case 'Root': {
      // MathJSON Root optionally has degree as second arg. If missing, it's 2.
      // Odd integer degrees are real for negative input (cube root of -8 is -2).
      const degree = json.length > 2 ? integerLiteral(json[2]) : 2;
      if (degree !== null && degree > 0 && isOdd(degree)) return `nthRoot(${args[0]}, ${degree})`;
      return `(${args[0]} ^ (1 / ${args[1] || 2}))`;
    }
    case 'Sqrt':
      return `sqrt(${args[0]})`;
    case 'Abs':
      return `abs(${args[0]})`;

    // Trigonometry
    case 'Sin': return `sin(${args[0]})`;
    case 'Cos': return `cos(${args[0]})`;
    case 'Tan': return `tan(${args[0]})`;
    case 'Asin':
    case 'Arcsin': return `asin(${args[0]})`;
    case 'Acos':
    case 'Arccos': return `acos(${args[0]})`;
    case 'Atan':
    case 'Arctan': return `atan(${args[0]})`;

    // Reciprocal trigonometry
    case 'Sec': return `sec(${args[0]})`;
    case 'Csc': return `csc(${args[0]})`;
    case 'Cot': return `cot(${args[0]})`;
    case 'Arcsec': return `asec(${args[0]})`;
    case 'Arccsc': return `acsc(${args[0]})`;
    case 'Arccot': return `acot(${args[0]})`;

    // Hyperbolic functions
    case 'Sinh': return `sinh(${args[0]})`;
    case 'Cosh': return `cosh(${args[0]})`;
    case 'Tanh': return `tanh(${args[0]})`;
    case 'Sech': return `sech(${args[0]})`;
    case 'Csch': return `csch(${args[0]})`;
    case 'Coth': return `coth(${args[0]})`;
    case 'Arsinh': return `asinh(${args[0]})`;
    case 'Arcosh': return `acosh(${args[0]})`;
    case 'Artanh': return `atanh(${args[0]})`;
    case 'Arcoth': return `acoth(${args[0]})`;
    case 'Arsech': return `asech(${args[0]})`;
    case 'Arcsch': return `acsch(${args[0]})`;

    // Rounding and extrema
    case 'Floor': return `floor(${args[0]})`;
    case 'Ceil':
    case 'Ceiling': return `ceil(${args[0]})`;
    case 'Round': return `round(${args[0]})`;
    case 'Min': return `min(${args.join(', ')})`;
    case 'Max': return `max(${args.join(', ')})`;

    // Logarithms
    case 'Ln':
      return `log(${args[0]})`; // MathJS natural log is log()
    case 'Log':
      // MathJSON Log has optional base. If missing, it's 10.
      return `log(${args[0]}, ${args[1] || 10})`;
    // log_2 before canonical form (see parseLatexUncanceled).
    case 'Lb':
      return `log(${args[0]}, 2)`;
    case 'Log10':
      return `log(${args[0]}, 10)`;

    // Calculus / Structure (graceful fallbacks if not supported directly by grapher)
    case 'Integrate':
      throw new EngineError({ code: 'not-evaluated', what: 'integrals' });
    case 'Derivative':
      throw new EngineError({ code: 'not-evaluated', what: 'derivatives' });
    case 'Sum':
      throw new EngineError({ code: 'not-evaluated', what: 'sums' });
    case 'Product':
      throw new EngineError({ code: 'not-evaluated', what: 'products' });
    case 'Limit':
      throw new EngineError({ code: 'not-evaluated', what: 'limits' });


    // Matrices and Vectors
    case 'List':
    case 'Sequence':
    case 'Tuple':
      return `[${args.join(', ')}]`;
    case 'Matrix':
      // ComputeEngine Matrix format is ["Matrix", ["List", ["List", 1, 2], ["List", 3, 4]]]
      if (json[1] && Array.isArray(json[1])) {
        return mathJSONToMathJS(json[1]);
      }
      return `[${args.join(', ')}]`;

    // MathJS supports implicit block resolution? We just unwrap Blocks.
    case 'Block':
    case 'Function': // Generic function definition wrapper?
    case 'Evaluate':
      return args[0];

    // x! is Gamma(x + 1), so it is defined for every real except the
    // negative integers (poles, where mathjs returns Infinity). mathjs `x!`
    // would throw for any negative x. gamma() is exact for small integers.
    case 'Factorial':
      return `gamma(${args[0]} + 1)`;
    case 'Gamma':
      return `gamma(${args[0]})`;

    case 'Sign':
      return `sign(${args[0]})`;
    case 'Mod':
      // mathjs mod is floored (x - y floor(x / y)), like GLSL mod().
      return `mod(${args[0]}, ${args[1]})`;

    // Functions/operators with exact matching names in MathJS
    case 'Exp':
      return `exp(${args[0]})`;

    // Declared in computeEngine.ts so that \operatorname{erf}(x) is a call.
    case 'erf':
      return `erf(${args[0]})`;
    case 'erfc':
      return `(1 - erf(${args[0]}))`;
    case 'arccot':
      return `acot(${args[0]})`;

    // Unnormalized sinc, sin(x) / x, registered in mathjsInstance.ts.
    case 'Sinc':
      return `sinc(${args[0]})`;

    case 'Binomial': {
      // binom(x, k) for a small non-negative integer k is the polynomial
      // x (x - 1) ... (x - k + 1) / k!, defined for every real x. Otherwise
      // use the Gamma form, which has the usual poles.
      const k = integerLiteral(json[2]);
      if (k !== null && k >= 0 && k <= 20) {
        if (k === 0) return '1';
        let factorial = 1;
        const factors: string[] = [];
        for (let j = 0; j < k; j++) {
          factors.push(j === 0 ? args[0] : `(${args[0]} - ${j})`);
          factorial *= j + 1;
        }
        return `((${factors.join(' * ')}) / ${factorial})`;
      }
      return `(gamma(${args[0]} + 1) / (gamma(${args[1]} + 1) * gamma(${args[0]} - ${args[1]} + 1)))`;
    }

    case 'Factorial2':
      // Double factorial, extended to the reals:
      // x!! = 2^(x/2) (pi/2)^((cos(pi x) - 1) / 4) Gamma(x/2 + 1).
      // Exact on integers (5!! = 15, 6!! = 48) and built from Gamma, so both
      // back ends share it.
      return `(2 ^ (${args[0]} / 2) * (pi / 2) ^ ((cos(pi * ${args[0]}) - 1) / 4) * gamma(${args[0]} / 2 + 1))`;

    case 'NotEqual':
      throw new EngineError({ code: 'inequality' });

    default:
      throw new EngineError({ code: 'unsupported', name: String(op) });
  }
}
