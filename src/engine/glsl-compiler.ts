import type { ManifoldNode } from './ast';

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
function exponentParity(exp: ManifoldNode): 'even' | 'odd' | 'none' {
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
  'gamma',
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
 * Compiles a Manifold AST Node into a valid GLSL float expression string.
 * @param node The AST node
 * @param varPrefix The prefix for x and y variables (e.g. 'mathCoord')
 */
export function compileToGLSL(node: ManifoldNode, varPrefix: string = 'mathCoord'): string {
  switch (node.type) {
    case 'Constant':
      return Number.isInteger(node.value) ? `${node.value}.0` : `${node.value}`;

    case 'Symbol':
      if (node.name === 'x') return `${varPrefix}.x`;
      if (node.name === 'y') return `${varPrefix}.y`;
      if (node.name === 'pi' || node.name === 'PI') return '3.14159265359';
      if (node.name === 'e' || node.name === 'E') return '2.71828182846';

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
        // denominator and numerator): sign-preserving. Anything else is only
        // real for b >= 0, so mpow() leaves negative bases undefined.
        if (parity === 'even') return `pow(abs(${baseGLSL}), ${expGLSL})`;
        if (parity === 'odd') return `(sign(${baseGLSL}) * pow(abs(${baseGLSL}), ${expGLSL}))`;
        return `mpow(${baseGLSL}, ${expGLSL})`;
      }
      throw new GLSLCompileError(`Unsupported operator: ${node.operator}`);

    case 'Function':
      const fnName = node.fn.toLowerCase();
      if (fnName === 'log') {
        const valGLSL = compileToGLSL(node.args[0], varPrefix);
        if (node.args.length >= 2) {
          const baseGLSL = compileToGLSL(node.args[1], varPrefix);
          return `(log(${valGLSL}) / log(${baseGLSL}))`;
        }
        return `log(${valGLSL})`;
      }
      if (fnName === 'ln') return `log(${compileToGLSL(node.args[0], varPrefix)})`;
      if (fnName === 'log10') return `(log(${compileToGLSL(node.args[0], varPrefix)}) / log(10.0))`;
      if (['sin', 'cos', 'tan', 'asin', 'acos', 'atan', 'abs', 'sqrt', 'exp', 'floor', 'ceil', 'sign'].includes(fnName)) {
        return `${fnName}(${compileToGLSL(node.args[0], varPrefix)})`;
      }
      if (fnName === 'mod' && node.args.length === 2) {
        return `mod(${compileToGLSL(node.args[0], varPrefix)}, ${compileToGLSL(node.args[1], varPrefix)})`;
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
  // neighbouring pixels to estimate its gradient.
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

    // Real power: undefined (sentinel) for negative bases and for 0^e, e <= 0.
    float mpow(float b, float e) {
      if (b > 0.0) return pow(b, e);
      if (b == 0.0 && e > 0.0) return 0.0;
      return ${GLSL_UNDEFINED};
    }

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
      // Implicit curves are drawn by distance to the zero set, |F| / |grad F|,
      // measured in device pixels, so every curve has the same visible width
      // as the Canvas2D explicit curves (lineWidth 2.5 CSS px) regardless of
      // how steep F is. The gradient comes from central differences one
      // pixel apart; a second difference much larger than the gradient means
      // we are next to a pole (e.g. 1/x), not a root, and the pixel is skipped.
      float curveHalfWidth = 1.25 * u_dpr;
      float curveAA = max(1.0, 0.5 * u_dpr);
      vec2 stepX = vec2(mathPerPixel.x, 0.0);
      vec2 stepY = vec2(0.0, mathPerPixel.y);
      float f0; float fxp; float fxm; float fyp; float fym; float gradLen; float gradMax; float curv; vec2 grad;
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
      curv = max(abs(fxp + fxm - 2.0 * f0), abs(fyp + fym - 2.0 * f0));
      if (gradLen > 0.0 && curv < gradLen) {
        d = abs(f0) / gradLen;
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
