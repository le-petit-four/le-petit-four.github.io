import type { ExprNode } from './ast';

export class GLSLCompileError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'GLSLCompileError';
  }
}

/**
 * Classifies a constant exponent for real-valued powers of a negative base.
 * 'even': b^e = |b|^e (even integer, or p/q with p even and q odd).
 * 'odd':  b^e = sign(b)|b|^e (odd integer, or p/q with p and q odd).
 * 'none': undefined for b < 0.
 */
function exponentParity(exp: ExprNode): 'even' | 'odd' | 'none' {
  const intParity = (v: number): 'even' | 'odd' | 'none' =>
    Number.isInteger(v) ? (Math.abs(v) % 2 === 0 ? 'even' : 'odd') : 'none';

  if (exp.type === 'Constant') return intParity(exp.value);
  if (exp.type === 'Operator' && exp.operator === '-' && exp.args.length === 1) return exponentParity(exp.args[0]);
  if (exp.type === 'Operator' && exp.operator === '/' && exp.args[0].type === 'Constant' && exp.args[1].type === 'Constant') {
    const num = intParity(exp.args[0].value);
    const den = intParity(exp.args[1].value);
    if (den !== 'odd' || num === 'none') return 'none';
    return num;
  }
  return 'none';
}

/** Functions compiled to `m_<name>(...)` helpers defined in the shader preamble. */
const GLSL_HELPER_FUNCTIONS = new Set([
  'sec', 'csc', 'cot', 'asec', 'acsc', 'acot',
  'sinh', 'cosh', 'tanh', 'sech', 'csch', 'coth',
  'asinh', 'acosh', 'atanh', 'acoth', 'asech', 'acsch',
  'gamma', 'erf', 'sinc',
  // Domain-checked versions of GLSL built-ins: out of domain they return
  // GLSL_UNDEFINED, as mathjs returns NaN or a complex number (not drawn).
  'sqrt', 'asin', 'acos',
]);

/**
 * Value the shader uses for "undefined here". It is constant over any
 * undefined region, so the gradient there is zero and nothing is drawn, and
 * the second-difference test rejects the boundary of the region.
 */
export const GLSL_UNDEFINED = '1e30';

/**
 * Gamma function for the shader; x! compiles to m_gamma(x + 1).
 *
 * m_lgamma_pos is ln Gamma(z) for z >= 0.5: the recurrence
 * Gamma(z) = Gamma(z + k) / (z (z + 1) ... (z + k - 1)) shifts z to >= 7,
 * where the Stirling series below is accurate to ~1e-9, far below float32
 * rounding. Working in logs keeps every intermediate in range.
 *
 * x < 0.5 uses the reflection formula Gamma(x) = pi / (sin(pi x) Gamma(1 - x)),
 * with sin(pi x) evaluated on the reduced argument x - round(x) so it stays
 * accurate far from the origin. The poles (0, -1, -2, ...) and anything at or
 * beyond 1e30 in magnitude (Gamma(x) for x > ~29.4, where exp() would also
 * overflow float32 near 35) return the undefined sentinel. A real pole is
 * only hit exactly on a sampled integer; next to one the residual just
 * changes sign through a huge value, which the curvature test rejects.
 *
 * tests/unit/gamma.test.ts ports this to JS with float32 rounding.
 */
export const GLSL_GAMMA_SOURCE = `
    float m_lgamma_pos(float z) {
      float prod = 1.0;
      for (int i = 0; i < 7; i++) {
        if (z < 7.0) { prod *= z; z += 1.0; }
      }
      float zi = 1.0 / z;
      float zi2 = zi * zi;
      return (z - 0.5) * log(z) - z + 0.918938533
        + zi * (0.0833333333 - zi2 * (0.00277777778 - zi2 * 0.000793650794))
        - log(prod);
    }
    float m_gamma(float x) {
      float g;
      if (x >= 0.5) {
        float lg = m_lgamma_pos(x);
        if (lg > 69.0) return ${GLSL_UNDEFINED};
        g = exp(lg);
      } else {
        float n = floor(x + 0.5);
        float r = x - n;
        if (r == 0.0) return ${GLSL_UNDEFINED};
        float s = sin(3.14159265 * r) * (mod(n, 2.0) == 0.0 ? 1.0 : -1.0);
        g = 3.14159265 / s * exp(-m_lgamma_pos(1.0 - x));
      }
      return abs(g) < ${GLSL_UNDEFINED} ? g : ${GLSL_UNDEFINED};
    }`;

/**
 * Compiles an ExprNode into a valid GLSL float expression string.
 * @param node The AST node
 * @param varPrefix The prefix for x and y variables (e.g. 'mathCoord')
 */
export function compileToGLSL(node: ExprNode, varPrefix: string = 'mathCoord'): string {
  switch (node.type) {
    case 'Constant':
      return Number.isInteger(node.value) ? `${node.value}.0` : `${node.value}`;

    case 'Symbol':
      if (node.name === 'x') return `${varPrefix}.x`;
      if (node.name === 'y') return `${varPrefix}.y`;
      if (node.name === 'pi' || node.name === 'PI') return '3.14159265359';
      if (node.name === 'e' || node.name === 'E') return '2.71828182846';
      if (node.name === 'tau') return '6.28318530718';

      // If it's an unrecognized symbol (e.g. 'a', 'b'), throw so it doesn't draw everywhere
      throw new GLSLCompileError(`Unrecognized symbol: ${node.name}`);

    case 'Operator':
      if (node.operator === '+') {
        if (node.args.length === 1) return `(+${compileToGLSL(node.args[0], varPrefix)})`;
        return `(${compileToGLSL(node.args[0], varPrefix)} + ${compileToGLSL(node.args[1], varPrefix)})`;
      }
      if (node.operator === '-') {
        if (node.args.length === 1) return `(-${compileToGLSL(node.args[0], varPrefix)})`;
        return `(${compileToGLSL(node.args[0], varPrefix)} - ${compileToGLSL(node.args[1], varPrefix)})`;
      }
      if (node.operator === '*') return `(${compileToGLSL(node.args[0], varPrefix)} * ${compileToGLSL(node.args[1], varPrefix)})`;
      if (node.operator === '/') return `(${compileToGLSL(node.args[0], varPrefix)} / ${compileToGLSL(node.args[1], varPrefix)})`;
      if (node.operator === '^') {
        const baseGLSL = compileToGLSL(node.args[0], varPrefix);
        const expGLSL = compileToGLSL(node.args[1], varPrefix);
        const parity = exponentParity(node.args[1]);
        // Even integer: b^n = |b|^n. Odd integer or odd root (1/3, 2/5 with odd
        // denominator and numerator): sign-preserving. For variable exponents
        // mpow checks integer parity at the sampled point.
        if (parity === 'even') return `pow(abs(${baseGLSL}), ${expGLSL})`;
        if (parity === 'odd') return `(sign(${baseGLSL}) * pow(abs(${baseGLSL}), ${expGLSL}))`;
        return `mpow(${baseGLSL}, ${expGLSL})`;
      }
      throw new GLSLCompileError(`Unsupported operator: ${node.operator}`);

    case 'Function':
      const fnName = node.fn.toLowerCase();
      // m_log is undefined for x <= 0 (mathjs: -Infinity or complex).
      if (fnName === 'log') {
        const valGLSL = compileToGLSL(node.args[0], varPrefix);
        if (node.args.length >= 2) {
          const baseGLSL = compileToGLSL(node.args[1], varPrefix);
          return `(m_log(${valGLSL}) / m_log(${baseGLSL}))`;
        }
        return `m_log(${valGLSL})`;
      }
      if (fnName === 'ln') return `m_log(${compileToGLSL(node.args[0], varPrefix)})`;
      if (fnName === 'log10') return `(m_log(${compileToGLSL(node.args[0], varPrefix)}) / log(10.0))`;
      if (['sin', 'cos', 'tan', 'atan', 'abs', 'exp', 'floor', 'ceil', 'sign'].includes(fnName)) {
        return `${fnName}(${compileToGLSL(node.args[0], varPrefix)})`;
      }
      // mathjs mod(x, 0) is x; GLSL mod(x, 0.0) is NaN.
      if (fnName === 'mod' && node.args.length === 2) {
        return `m_mod(${compileToGLSL(node.args[0], varPrefix)}, ${compileToGLSL(node.args[1], varPrefix)})`;
      }
      // nthRoot(x, n) comes only with an odd integer n (mathjson.ts), which
      // is real for negative x: sign-preserving, like odd powers below.
      if (fnName === 'nthroot' && node.args.length === 2) {
        const baseGLSL = compileToGLSL(node.args[0], varPrefix);
        const degreeGLSL = compileToGLSL(node.args[1], varPrefix);
        if (exponentParity(node.args[1]) === 'odd') {
          return `(sign(${baseGLSL}) * pow(abs(${baseGLSL}), 1.0 / ${degreeGLSL}))`;
        }
        return `mpow(${baseGLSL}, 1.0 / ${degreeGLSL})`;
      }
      // Half away from zero, as mathjs round() does (round(-2.5) = -3).
      if (fnName === 'round') {
        const argGLSL = compileToGLSL(node.args[0], varPrefix);
        return `(sign(${argGLSL}) * floor(abs(${argGLSL}) + 0.5))`;
      }
      // Reciprocal, hyperbolic and inverse hyperbolic functions are defined as
      // helpers in the fragment shader preamble (GLSL ES 1.0 lacks them).
      if (GLSL_HELPER_FUNCTIONS.has(fnName)) {
        return `m_${fnName}(${compileToGLSL(node.args[0], varPrefix)})`;
      }
      if ((fnName === 'min' || fnName === 'max') && node.args.length >= 1) {
        return node.args
          .map((arg) => compileToGLSL(arg, varPrefix))
          .reduce((acc, cur) => `${fnName}(${acc}, ${cur})`);
      }
      throw new GLSLCompileError(`Unsupported function: ${node.fn}`);

    case 'Equation':
      return `(${compileToGLSL(node.left, varPrefix)} - ${compileToGLSL(node.right, varPrefix)})`;

    case 'Assignment':
      const leftSymbol = { type: 'Symbol', name: node.name } as const;
      return `(${compileToGLSL(leftSymbol, varPrefix)} - ${compileToGLSL(node.value, varPrefix)})`;

    case 'Matrix':
      throw new GLSLCompileError('Matrices cannot be compiled to standard GLSL floats.');

    default:
      throw new GLSLCompileError(`Unsupported node type: ${(node as any).type}`);
  }
}

/** Variable name the implicit-curve GLSL must be compiled with (`compileToGLSL(node, IMPLICIT_GLSL_VAR)`). */
export const IMPLICIT_GLSL_VAR = 'p';

export interface CompiledExpression {
  id: string;
  /** GLSL float expression of the residual F(p.x, p.y), compiled with IMPLICIT_GLSL_VAR. */
  glsl: string;
  color: [number, number, number];
}

/**
 * Generates the full fragment shader string.
 */
export function generateFragmentShader(compiledExpressions: CompiledExpression[]): string {
  // One function per implicit curve so the residual can be sampled at
  // neighboring pixels to estimate its gradient.
  const residualFns = compiledExpressions
    .map((expr, i) => `    float F${i}(vec2 ${IMPLICIT_GLSL_VAR}) { return ${expr.glsl}; }`)
    .join('\n');

  let shaderCode = `
    precision highp float;

    uniform vec2 u_resolution;
    uniform vec2 u_viewMin;
    uniform vec2 u_viewMax;
    uniform float u_gridStep;
    uniform float u_dpr;
    uniform vec3 u_bgColor;
    uniform vec3 u_gridColor;
    uniform vec3 u_axisColor;
    uniform float u_gridOpacity;
    uniform float u_showMajor;
    uniform float u_showMinor;

    bool realPowerDomain(float b, float e) {
      return b > 0.0 || (b == 0.0 ? e >= 0.0 : floor(e) == e);
    }

    float mpow(float b, float e) {
      if (!realPowerDomain(b, e)) return ${GLSL_UNDEFINED};
      if (e == 0.0) return 1.0;
      if (b == 0.0) return 0.0;
      float magnitude = pow(abs(b), e);
      return b < 0.0 && mod(e, 2.0) == 1.0 ? -magnitude : magnitude;
    }

    float m_sqrt(float x) { return x >= 0.0 ? sqrt(x) : ${GLSL_UNDEFINED}; }
    float m_log(float x) { return x > 0.0 ? log(x) : ${GLSL_UNDEFINED}; }
    float m_asin(float x) { return abs(x) <= 1.0 ? asin(x) : ${GLSL_UNDEFINED}; }
    float m_acos(float x) { return abs(x) <= 1.0 ? acos(x) : ${GLSL_UNDEFINED}; }
    float m_mod(float x, float y) { return y == 0.0 ? x : mod(x, y); }
    // Abramowitz and Stegun 7.1.26, |error| < 1.5e-7 (float32 rounding is 6e-8).
    float m_erf(float x) {
      float t = 1.0 / (1.0 + 0.3275911 * abs(x));
      float poly = t * (0.254829592 + t * (-0.284496736 + t * (1.421413741 + t * (-1.453152027 + t * 1.061405429))));
      return sign(x) * (1.0 - poly * exp(-x * x));
    }
    float m_sinc(float x) { return abs(x) < 1e-4 ? 1.0 - x * x / 6.0 : sin(x) / x; }
    float m_sec(float x) { return 1.0 / cos(x); }
    float m_csc(float x) { return 1.0 / sin(x); }
    float m_cot(float x) { return cos(x) / sin(x); }
    float m_asec(float x) { return abs(x) >= 1.0 ? acos(1.0 / x) : ${GLSL_UNDEFINED}; }
    float m_acsc(float x) { return abs(x) >= 1.0 ? asin(1.0 / x) : ${GLSL_UNDEFINED}; }
    float m_acot(float x) { return atan(1.0 / x); }
    float m_sinh(float x) { return 0.5 * (exp(x) - exp(-x)); }
    float m_cosh(float x) { return 0.5 * (exp(x) + exp(-x)); }
    float m_tanh(float x) { float t = exp(-2.0 * abs(x)); return sign(x) * (1.0 - t) / (1.0 + t); }
    float m_sech(float x) { return 1.0 / m_cosh(x); }
    float m_csch(float x) { return 1.0 / m_sinh(x); }
    float m_coth(float x) { return 1.0 / m_tanh(x); }
    float m_asinh(float x) { return sign(x) * log(abs(x) + sqrt(x * x + 1.0)); }
    float m_acosh(float x) { return x >= 1.0 ? log(x + sqrt(x * x - 1.0)) : ${GLSL_UNDEFINED}; }
    float m_atanh(float x) { return abs(x) < 1.0 ? 0.5 * log((1.0 + x) / (1.0 - x)) : ${GLSL_UNDEFINED}; }
    float m_acoth(float x) { return abs(x) > 1.0 ? 0.5 * log((x + 1.0) / (x - 1.0)) : ${GLSL_UNDEFINED}; }
    float m_asech(float x) { return (x > 0.0 && x <= 1.0) ? log((1.0 + sqrt(1.0 - x * x)) / x) : ${GLSL_UNDEFINED}; }
    float m_acsch(float x) { return x != 0.0 ? m_asinh(1.0 / x) : ${GLSL_UNDEFINED}; }

${GLSL_GAMMA_SOURCE}

${residualFns}

    void main() {
      vec2 mathCoord = u_viewMin + (gl_FragCoord.xy / u_resolution) * (u_viewMax - u_viewMin);
      vec2 mathPerPixel = (u_viewMax - u_viewMin) / u_resolution;
      float pixelSize = max(mathPerPixel.x, mathPerPixel.y);

      vec4 finalColor = vec4(u_bgColor, 1.0);
      float d;
      float alpha;

      float halfPixel = pixelSize * 0.75;

      // 1. Major Grid Lines (at u_gridStep)
      float majorAlpha = 0.0;
      if (u_showMajor > 0.5) {
        vec2 scaledMajor = mathCoord / u_gridStep;
        vec2 gridDistMajor = abs(fract(scaledMajor + 0.5) - 0.5) * u_gridStep;
        float distMajor = min(gridDistMajor.x, gridDistMajor.y);
        float majorThickness = pixelSize * 1.2;
        majorAlpha = (1.0 - smoothstep(majorThickness - halfPixel, majorThickness + halfPixel, distMajor)) * clamp(u_gridOpacity, 0.0, 1.0);
      }

      // 2. Minor Grid Lines (at 1/4x u_gridStep)
      float minorAlpha = 0.0;
      if (u_showMinor > 0.5) {
        float minorStep = u_gridStep * 0.25;
        vec2 scaledMinor = mathCoord / minorStep;
        vec2 gridDistMinor = abs(fract(scaledMinor + 0.5) - 0.5) * minorStep;
        float distMinor = min(gridDistMinor.x, gridDistMinor.y);
        float minorThickness = pixelSize * 0.85;
        float minorOpacity = u_gridOpacity * 0.35;
        minorAlpha = (1.0 - smoothstep(minorThickness - halfPixel, minorThickness + halfPixel, distMinor)) * clamp(minorOpacity, 0.0, 1.0);
      }

      float combinedGridAlpha = max(majorAlpha, minorAlpha);
      if (combinedGridAlpha > 0.0) {
        finalColor = vec4(mix(finalColor.rgb, u_gridColor, combinedGridAlpha), 1.0);
      }

      // Major Axes
      float axisThickness = pixelSize * 1.5;
      if (abs(mathCoord.x) < axisThickness || abs(mathCoord.y) < axisThickness) {
        finalColor = vec4(u_axisColor, 1.0);
      }
  `;

  if (compiledExpressions.length > 0) {
    shaderCode += `
      // Implicit curves are drawn by distance to the zero set, measured in
      // device pixels, so every curve has the same visible width as the
      // Canvas2D explicit curves (lineWidth 2.5 CSS px) regardless of how
      // steep F is. Derivatives come from central differences one pixel apart.
      //
      // The distance is Newton's step for F / F' rather than for F:
      //   d = |F F'| / (F'^2 - F F''),  with F'' taken along the gradient.
      // For a simple root it matches |F| / |F'|. Where F has a repeated factor
      // (F ~ t^m near the curve) it is still the true distance t, where
      // |F| / |F'| = t / m would draw the curve m times too wide. Next to a
      // pole (F ~ 1/t) the denominator is negative and the pixel is skipped,
      // where |F| / |F'| would report the distance to the pole and draw a
      // faint line along it (the poles of gamma). The correction is only
      // allowed to lengthen the distance (q > 0): near a critical point of F
      // (F' = 0 away from the curve) q is large and negative and would
      // shrink the distance to almost nothing, drawing a dot there.
      //
      // A second difference larger than the gradient (a jump, or the pole
      // itself) also skips the pixel.
      float curveHalfWidth = 1.25 * u_dpr;
      float curveAA = max(1.0, 0.5 * u_dpr);
      vec2 stepX = vec2(mathPerPixel.x, 0.0);
      vec2 stepY = vec2(0.0, mathPerPixel.y);
      float f0; float fxp; float fxm; float fyp; float fym; float gradLen; float gradMax; float curv; vec2 grad;
      float kx; float ky; float q; vec2 n;
    `;
  }

  compiledExpressions.forEach((expr, i) => {
    shaderCode += `
    {
      f0 = F${i}(mathCoord);
      fxp = F${i}(mathCoord + stepX);
      fxm = F${i}(mathCoord - stepX);
      fyp = F${i}(mathCoord + stepY);
      fym = F${i}(mathCoord - stepY);
      grad = vec2(fxp - fxm, fyp - fym) * 0.5;
      // Scale before length(): squaring large differences (huge coefficients,
      // or the GLSL_UNDEFINED sentinel) would overflow to infinity and make
      // every such pixel look like it lies on the curve.
      gradMax = max(abs(grad.x), abs(grad.y));
      gradLen = gradMax > 0.0 ? gradMax * length(grad / gradMax) : 0.0;
      kx = fxp + fxm - 2.0 * f0;
      ky = fyp + fym - 2.0 * f0;
      curv = max(abs(kx), abs(ky));
      // q = F F'' / F'^2, kept as two ratios so nothing overflows.
      n = gradLen > 0.0 ? grad / gradLen : vec2(0.0);
      q = gradLen > 0.0 ? (f0 / gradLen) * ((kx * n.x * n.x + ky * n.y * n.y) / gradLen) : 1.0;
      if (gradLen > 0.0 && curv < gradLen && q < 1.0) {
        d = abs(f0) / gradLen / (1.0 - max(q, 0.0));
        if (d < curveHalfWidth + curveAA) {
          alpha = 1.0 - smoothstep(curveHalfWidth - curveAA, curveHalfWidth + curveAA, d);
          vec3 exprColor = vec3(${expr.color[0].toFixed(3)}, ${expr.color[1].toFixed(3)}, ${expr.color[2].toFixed(3)});
          finalColor = vec4(mix(finalColor.rgb, exprColor, alpha), 1.0);
        }
      }
    }
    `;
  });

  shaderCode += `
      gl_FragColor = finalColor;
    }
  `;

  return shaderCode;
}
