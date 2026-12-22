import { describe, it, expect } from 'vitest';
import { parseExpression, parseLatexUncanceled } from '../../src/apps/croissant/engine/evaluator';
import { buildGraphScene, createSceneCaches } from '../../src/apps/croissant/engine/graphScene';
import { generateFragmentShader } from '../../src/apps/croissant/engine/glsl-compiler';
import { mathJSONToMathJS } from '../../src/apps/croissant/engine/mathjson';
import { compile } from '../../src/apps/croissant/engine/mathjsInstance';
import { findImplicitHoles } from '../../src/apps/croissant/engine/implicitHoles';
import type { CellItem } from '../../src/apps/croissant/hooks/useExpressions';

/**
 * Where each expression is defined must match strict real arithmetic, in which
 * any undefined part makes the whole undefined, on both back ends. The domain
 * can be lost in Cortex (`a/a` is 1), in mathjs (`abs(sqrt(-4))` is 2) and in
 * the shader (`1 / 1e30` is about 0).
 */

const sqrt = (a: number) => (a >= 0 ? Math.sqrt(a) : NaN);
const ln = (a: number) => (a > 0 ? Math.log(a) : NaN);
const div = (a: number, b: number) => (b === 0 ? NaN : a / b);
/** `value` where every part is defined. Math.max, x ** 0 and others may drop a NaN. */
const given = (value: number, ...parts: number[]) => (parts.some(Number.isNaN) ? NaN : value);

const CASES: [latex: string, reference: (x: number) => number][] = [
  ['1/(-x)', (x) => div(1, -x)],
  ['\\frac{1}{-x}', (x) => div(1, -x)],
  ['x^{\\lfloor x\\rfloor}', (x) => x ** Math.floor(x)],
  ['(-2)^{\\lfloor x\\rfloor}', (x) => (-2) ** Math.floor(x)],
  ['x^{x}', (x) => x ** x],
  ['x^{2+\\sin(0x)}', (x) => x ** 2],
  // Canceled by Cortex
  ['\\frac{\\sqrt{x}}{\\sqrt{x}}', (x) => div(sqrt(x), sqrt(x))],
  ['\\sqrt{x}/\\sqrt{x}', (x) => div(sqrt(x), sqrt(x))],
  ['\\frac{x}{x}', (x) => div(x, x)],
  ['\\frac{x-1}{x-1}', (x) => div(x - 1, x - 1)],
  ['\\frac{\\ln x}{\\ln x}', (x) => div(ln(x), ln(x))],
  ['\\frac{\\arcsin x}{\\arcsin x}', (x) => div(Math.asin(x), Math.asin(x))],
  ['\\frac{\\sin^{-1}(x)}{\\sin^{-1}(x)}', (x) => div(Math.asin(x), Math.asin(x))],
  ['\\frac{1}{1/x}', (x) => div(1, div(1, x))],
  ['\\frac{1}{1/\\sqrt{x}}', (x) => div(1, div(1, sqrt(x)))],
  ['\\left(\\frac{1}{x}\\right)^{-1}', (x) => div(1, div(1, x))],
  ['\\frac{0}{x}', (x) => div(0, x)],
  ['\\frac{0}{\\sqrt x}', (x) => div(0, sqrt(x))],
  // Not canceled, but the value can become real again
  ['\\frac{2x}{x}', (x) => div(2 * x, x)],
  ['\\frac{x^2}{x}', (x) => div(x * x, x)],
  ['x\\frac1x', (x) => x * div(1, x)],
  ['\\sqrt{x}\\sqrt{x}', (x) => sqrt(x) * sqrt(x)],
  ['(\\sqrt{x})^2', (x) => sqrt(x) ** 2],
  ['(\\sqrt{x})^0', (x) => given(1, sqrt(x))],
  ['0\\sqrt{x}', (x) => given(0, sqrt(x))],
  ['\\sqrt{x}-\\sqrt{x}', (x) => sqrt(x) - sqrt(x)],
  ['\\ln x-\\ln x', (x) => ln(x) - ln(x)],
  ['|\\sqrt{x}|', (x) => sqrt(x)],
  ['|\\ln x|', (x) => Math.abs(ln(x))],
  ['|\\arcsin x|', (x) => Math.abs(Math.asin(x))],
  ['e^{\\ln x}', (x) => Math.exp(ln(x))],
  ['\\sin(\\arcsin x)', (x) => Math.sin(Math.asin(x))],
  ['(\\sqrt[4]{x})^4', (x) => given(x, sqrt(x))],
  ['x^{\\frac14}x^{\\frac34}', (x) => given(x, sqrt(x))],
  ['\\frac{1}{\\sqrt{x}}', (x) => div(1, sqrt(x))],
  ['\\frac{1}{\\ln x}', (x) => div(1, ln(x))],
  ['\\frac{x}{\\sqrt x}', (x) => div(x, sqrt(x))],
  ['\\frac{\\sqrt x}{2\\sqrt x}', (x) => div(sqrt(x), 2 * sqrt(x))],
  ['\\sin(\\sqrt{x})', (x) => Math.sin(sqrt(x))],
  ['e^{-\\sqrt{x}}', (x) => Math.exp(-sqrt(x))],
  ['\\arctan(\\sqrt{x})', (x) => Math.atan(sqrt(x))],
  ['\\tanh(\\ln x)', (x) => Math.tanh(ln(x))],
  ['\\arctan\\frac1x', (x) => Math.atan(div(1, x))],
  ['e^{-\\frac{1}{x^2}}', (x) => Math.exp(-div(1, x * x))],
  ['\\max(\\sqrt{x},1)', (x) => given(Math.max(sqrt(x), 1), sqrt(x))],
  ['\\min(\\sqrt{x},1)', (x) => given(Math.min(sqrt(x), 1), sqrt(x))],
  ['\\operatorname{sgn}(\\sqrt{x})', (x) => Math.sign(sqrt(x))],
  ['\\lfloor \\sqrt{x}\\rfloor', (x) => Math.floor(sqrt(x))],
  // Several restrictions
  ['\\sqrt{x}\\sqrt{x-1}', (x) => sqrt(x) * sqrt(x - 1)],
  ['\\sqrt{x}\\sqrt{-x}', (x) => sqrt(x) * sqrt(-x)],
  ['\\frac{\\sqrt{x}}{\\sqrt{x-1}}', (x) => div(sqrt(x), sqrt(x - 1))],
  ['\\ln x+\\ln(x-1)', (x) => ln(x) + ln(x - 1)],
  ['\\frac{\\ln x}{\\ln(x-1)}', (x) => div(ln(x), ln(x - 1))],
  ['\\sqrt{\\ln x}', (x) => sqrt(ln(x))],
  ['\\log_2 x', (x) => ln(x) / Math.LN2],
  ['\\log_x 2', (x) => div(Math.LN2, ln(x))],
  // Inverse functions
  ['|\\operatorname{arcosh}(x)|', (x) => Math.acosh(x)],
  ['|\\operatorname{artanh}(x)|', (x) => given(Math.abs(Math.atanh(x)), sqrt(1 - Math.abs(x)), div(1, 1 - Math.abs(x)))],
  // Nothing to exclude
  ['\\sqrt{x^2}', (x) => Math.abs(x)],
  ['x^0', () => 1],
  ['\\sqrt[3]{x}', (x) => Math.cbrt(x)],
  ['\\frac{1}{e^{x^2}}', (x) => Math.exp(-x * x)],
];

const XS = [
  ...Array.from({ length: 61 }, (_, i) => (i - 30) / 10),
  -12, 12, -2.345, -0.777, 0.333, 1.777, // e^(12^2) is past the shader's sentinel
];

function sceneOf(latex: string) {
  const parsed = parseExpression(null, latex);
  expect(parsed.error, latex).toBeUndefined();
  const cell = { id: 'c', type: 'math', latex, mathJSON: parsed.mathJSON, visible: true, color: '#c74440', parsed } as CellItem;
  return buildGraphScene([cell], 'light', createSceneCaches());
}

/** The compiled residual as a JS function, with the shader's own helpers ported by text. */
function runGLSL(glsl: string): (p: { x: number; y: number }) => number {
  const source = generateFragmentShader([]);
  const helpers = source
    .slice(source.indexOf('bool realPowerDomain'), source.indexOf('void main'))
    .replace(/\/\/.*$/gm, '')
    .replace(/(?:float|bool) (\w+)\(([^)]*)\)/g, (_m, name: string, args: string) => `function ${name}(${args.replace(/float /g, '')})`)
    .replace(/\b(?:float|int) (?=\w+(?: =|;))/g, 'let ');
  return new Function('p', `
    const { sin, cos, tan, atan, abs, exp, floor, ceil, sign, min, max, asin, acos, sqrt, log } = Math;
    const pow = (a, b) => (a < 0 ? NaN : Math.pow(a, b));
    const mod = (a, b) => a - b * Math.floor(a / b);
    ${helpers}
    return ${glsl};`) as (p: { x: number; y: number }) => number;
}

describe('an expression is drawn exactly where it is defined', () => {
  it.each(CASES)('explicit y = %s', (latex, reference) => {
    const [curve] = sceneOf(`y=${latex}`).cpuExplicit;
    for (const x of XS) {
      let value: unknown = NaN;
      try {
        value = curve.evaluate.evaluate({ x, e: Math.E, pi: Math.PI, tau: 2 * Math.PI });
      } catch { /* undefined here */ }
      const drawn = typeof value === 'number' && Number.isFinite(value) && (curve.isDefined?.(x, value) ?? true);
      expect(drawn, `x = ${x}`).toBe(!Number.isNaN(reference(x)));
      if (drawn) expect(value, `x = ${x}`).toBeCloseTo(reference(x), 9);
    }
  });

  it.each(CASES)('implicit y^2 = %s', (latex, reference) => {
    const [curve] = sceneOf(`y^2=${latex}`).glslCompiled;
    const residual = runGLSL(curve.glsl);
    for (const x of XS) {
      const value = residual({ x, y: 0.7 });
      const drawn = Number.isFinite(value) && Math.abs(value) < 1e25;
      expect(drawn, `x = ${x}`).toBe(!Number.isNaN(reference(x)));
    }
  });

  it('reads the domain in y of x = f(y) too', () => {
    const [curve] = sceneOf('x=\\frac{\\sqrt{y}}{\\sqrt{y}}').cpuExplicit;
    expect(curve.type).toBe('explicit-x');
    expect([-1, 0, 1].map((y) => curve.isDefined!(1, y))).toEqual([false, false, true]);
  });

  it('marks the hole a canceled factor leaves', () => {
    const [explicit] = sceneOf('y=\\frac{x-1}{x-1}').cpuExplicit;
    expect(explicit.domainConstraints).toMatchObject([{ forbiddenVar: 'x', forbiddenValue: 1 }]);
    const [implicit] = sceneOf('x^2+y^2=4\\frac{x}{x}').implicitHoles;
    const holes = findImplicitHoles(implicit.residual, implicit.constraints, { xMin: -5, xMax: 5, yMin: -5, yMax: 5 });
    expect(holes.map((h) => Math.round(h.y)).sort()).toEqual([-2, 2]);
  });
});

describe('the uncanceled form means the same as the canonical one', () => {
  it.each([
    '2x', '2(x+1)', 'x(x+1)', '(x+1)(x-2)', '\\sin x', '\\sin 2x', '\\sin^2 x', '\\sin(x)\\cos(x)', '\\ln 2x', '\\ln|x|', '\\log x', '\\log_3 x',
    '\\operatorname{erf}(x)', '\\operatorname{erf}x', '\\operatorname{erfc}(x)', '\\operatorname{arccot}(x)', '\\operatorname{sinc}(x)',
    '\\operatorname{arsinh}(x)', '\\sinh x', '\\sec x', 'x!', '(x+1)!', 'x!!', '\\binom{x}{2}', '\\Gamma(x)', '-x^2', 'x^{-2}', '2^{-x}', 'e^x', '\\exp(x)', '\\pi x', 'xe^x',
    '\\sqrt[3]{x}', '\\sqrt[4]{x}', 'x^{\\frac{2}{3}}', 'x^{1/2}', 'x^{0.5}', '1.5x', 'x-1-2', 'x/2/3', '\\frac{1}{2}x', '1\\frac{1}{2}', '\\max(x,1)', '\\lceil x\\rceil', '\\sin^{-1}(x)', '\\tan^{-1}(x)', '\\sinh^{-1}(x)', 'x\\bmod 2', '\\cos x^2', '|x-1|',
  ])('%s', (latex) => {
    const canonical = parseExpression(null, latex);
    expect(canonical.error).toBeUndefined();
    const typed = compile(mathJSONToMathJS(parseLatexUncanceled(latex)));
    const scope = (x: number) => ({ x, e: Math.E, pi: Math.PI });
    for (const x of [0.3, 0.9, 1.7, 2.6]) {
      const a = compile(canonical.mathjsString!).evaluate(scope(x));
      const b = typed.evaluate(scope(x));
      if (typeof a === 'number' && Number.isFinite(a)) expect(b, `x = ${x}`).toBeCloseTo(a, 9);
      else expect(typeof b === 'number' && Number.isFinite(b), `x = ${x}`).toBe(false);
    }
  });
});
