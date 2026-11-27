export function formatCortexError(json: any): string {
  let errorMsg = 'Unknown error';
  if (typeof json[1] === 'string') {
    errorMsg = json[1];
  } else if (Array.isArray(json[1])) {
    if (json[1][0] === 'ErrorCode' && json[1][1]) {
      errorMsg = json[1][1];
    } else {
      errorMsg = json[1][0] || 'Unknown error';
    }
  }

  // Cortex errors often contain literal single quotes, e.g. "'unexpected-delimiter'"
  // We also map common machine codes to friendly messages.
  const rawMsg = errorMsg.replace(/'/g, '');
  switch (rawMsg) {
    case 'unexpected-delimiter': return 'Unexpected delimiter';
    case 'missing': return 'Missing required argument';
    case 'incompatible-type': return 'Incompatible type or missing structure';
    case 'expected-closing-delimiter': return 'Expected closing delimiter';
    default: return rawMsg;
  }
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
      throw new Error('Parse Error: Incomplete expression or missing argument');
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
        throw new Error('Parse Error: Incomplete expression or missing argument');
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
    throw new Error('Parse Error: Incomplete expression or missing argument');
  }

  // If the array represents an error
  if (op === 'Error' || op === 'ErrorCode') {
    const friendlyMsg = formatCortexError(json);
    throw new Error(`Parse Error: ${friendlyMsg}`);
  }

  // Intercept dynamically parsed operator names (like log_2 which Cortex might parse as a direct function invocation)
  if (typeof op === 'string') {
    if (/^log(_.*)?$/.test(op)) {
      const baseStr = op.startsWith('log_') ? op.substring(4) : '10';
      const base = baseStr.replace(/^{|}$/g, '');
      if (json.length > 1) {
        return `log(${mathJSONToMathJS(json[1])}, ${base})`;
      } else {
        throw new Error('Parse Error: Missing required argument for logarithm');
      }
    }
    if (/^ln(_.*)?$/.test(op)) {
      if (json.length > 1) {
        return `log(${mathJSONToMathJS(json[1])})`;
      } else {
        throw new Error('Parse Error: Missing required argument for natural logarithm');
      }
    }
    if (/^lim(_.*)?$/.test(op)) {
      throw new Error('Limits not computationally supported yet');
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
            throw new Error('Parse Error: Missing required argument for logarithm');
          }
        } else if (/^ln(_.*)?$/.test(argStr)) {
          if (i + 1 < args.length) {
            transformedArgs.push(`log(${args[i+1]})`);
            i++;
          } else {
            throw new Error('Parse Error: Missing required argument for natural logarithm');
          }
        } else if (/^lim(_.*)?$/.test(argStr)) {
          throw new Error('Limits not computationally supported yet');
        } else {
          transformedArgs.push(argStr);
        }
        i++;
      }
      return `(${transformedArgs.join(' * ')})`;
    }
    case 'Divide':
      return `(${args[0]} / ${args[1]})`;
    case 'Power':
      return `(${args[0]} ^ ${args[1]})`;
    case 'Root':
      // MathJSON Root optionally has degree as second arg. If missing, it's 2.
      return `(${args[0]} ^ (1 / ${args[1] || 2}))`;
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
    case 'Log10':
      return `log(${args[0]}, 10)`;

    // Calculus / Structure (graceful fallbacks if not supported directly by grapher)
    case 'Integrate':
      throw new Error('Integration not computationally supported yet');
    case 'Derivative':
      throw new Error('Derivatives not computationally supported yet');
    case 'Sum':
      throw new Error('Summation not computationally supported yet');
    case 'Product':
      throw new Error('Products not computationally supported yet');
    case 'Limit':
      throw new Error('Limits not computationally supported yet');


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

    default:
      throw new Error(`Unsupported MathJSON operator: ${op}`);
  }
}
