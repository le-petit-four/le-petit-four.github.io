import { describe, it, expect } from 'vitest';
import { compile, gamma } from 'mathjs';
import { parseExpression } from '../../src/apps/croissant/engine/evaluator';
import { compileToGLSL, generateFragmentShader, GLSL_GAMMA_SOURCE } from '../../src/apps/croissant/engine/glsl-compiler';

const evalAt = (latex: string, x: number): number => {
  const res = parseExpression(null, latex);
  expect(res.error, latex).toBeUndefined();
  return Number(compile(res.evalString!).evaluate({ x }));
};

describe('factorial is Gamma(x + 1) on the CPU', () => {
  it('is defined for non-integer and negative input', () => {
    expect(evalAt('y=x!', 0.5)).toBeCloseTo(0.886226925, 8);
    expect(evalAt('y=x!', -0.5)).toBeCloseTo(1.772453851, 8);
    expect(evalAt('y=x!', -1.5)).toBeCloseTo(-3.544907702, 8);
  });

  it('is exact for non-negative integers', () => {
    expect(evalAt('y=x!', 0)).toBe(1);
    expect(evalAt('y=x!', 5)).toBe(120);
    expect(evalAt('y=(x+1)!', 4)).toBe(120);
  });

  it('returns a non-finite value at the poles instead of throwing', () => {
    for (const x of [-1, -2, -7]) {
      expect(Number.isFinite(evalAt('y=x!', x))).toBe(false);
    }
  });

  it('supports \\Gamma(x)', () => {
    expect(evalAt('y=\\Gamma(x)', 5)).toBe(24);
    expect(evalAt('y=\\Gamma(x)', -0.5)).toBeCloseTo(-3.544907702, 8);
  });
});

describe('factorial and Gamma in GLSL', () => {
  it('compiles x! to m_gamma(x + 1) for implicit curves', () => {
    const res = parseExpression(null, 'y!+x=1');
    expect(res.error).toBeUndefined();
    expect(res.plotType).toBe('implicit');
    expect(compileToGLSL(res.implicitNode!, 'p')).toContain('m_gamma((p.y + 1.0))');

    const g = parseExpression(null, '\\Gamma(y)=x');
    expect(g.error).toBeUndefined();
    expect(compileToGLSL(g.implicitNode ?? g.node, 'p')).toContain('m_gamma(p.y)');
  });

  it('defines m_gamma before the residual functions', () => {
    const src = generateFragmentShader([{ id: 'a', glsl: '(m_gamma((p.x + 1.0)) - p.y)', color: [1, 1, 1] }]);
    expect(src).toContain('float m_lgamma_pos(float z)');
    expect(src).toContain('float m_gamma(float x)');
    expect(src.indexOf('float m_lgamma_pos')).toBeLessThan(src.indexOf('float m_gamma'));
    expect(src.indexOf('float m_gamma')).toBeLessThan(src.indexOf('float F0'));
    // GLSL ES 1.0 needs constant loop bounds and float literals.
    expect(GLSL_GAMMA_SOURCE).toMatch(/for \(int i = 0; i < 7; i\+\+\)/);
  });
});

// JS port of GLSL_GAMMA_SOURCE, rounding every operation to float32 the way
// highp float does. Builtins are rounded from double, so this measures the
// algorithm, not a particular GPU's exp/log/sin.
const f = Math.fround;
const UNDEFINED = 1e30;
function lgammaPos(z: number): number {
  let prod = 1;
  z = f(z);
  for (let i = 0; i < 7; i++) {
    if (z < 7) { prod = f(prod * z); z = f(z + 1); }
  }
  const zi = f(1 / z);
  const zi2 = f(zi * zi);
  const series = f(zi * f(f(0.0833333333) - f(zi2 * f(f(0.00277777778) - f(zi2 * f(0.000793650794))))));
  let r = f(f(z - 0.5) * f(Math.log(z)));
  r = f(r - z);
  r = f(r + f(0.918938533));
  r = f(r + series);
  return f(r - f(Math.log(prod)));
}
function glslGamma(xIn: number): number {
  const x = f(xIn);
  let g: number;
  if (x >= 0.5) {
    const lg = lgammaPos(x);
    if (lg > 69) return UNDEFINED;
    g = f(Math.exp(lg));
  } else {
    const n = Math.floor(f(x + 0.5));
    const r = f(x - n);
    if (r === 0) return UNDEFINED;
    const s = f(f(Math.sin(f(f(3.14159265) * r))) * (n % 2 === 0 ? 1 : -1));
    g = f(f(f(3.14159265) / s) * f(Math.exp(-lgammaPos(f(1 - x)))));
  }
  return Math.abs(g) < UNDEFINED ? g : UNDEFINED;
}

describe('GLSL gamma accuracy (float32 port)', () => {
  // Measured worst case: 2.5e-6 on [-5, 10], 1.4e-5 out to |x| ~ 29.
  it('matches mathjs to 5e-6 relative over [-5, 10]', () => {
    let worst = 0;
    for (let i = 0; i <= 15000; i++) {
      const x = f(-5 + i * 0.001);
      if (Math.abs(x - Math.round(x)) < 1e-6 && x <= 0) continue; // pole
      const exact = gamma(x) as number;
      const rel = Math.abs(glslGamma(x) - exact) / Math.abs(exact);
      worst = Math.max(worst, rel);
    }
    expect(worst).toBeLessThan(5e-6);
  });

  it('gives exact-looking factorials', () => {
    expect(glslGamma(6)).toBeCloseTo(120, 3);
    expect(glslGamma(1)).toBeCloseTo(1, 5);
  });

  it('returns the undefined sentinel at poles and beyond float range', () => {
    for (const x of [0, -1, -2, -10, 40]) expect(glslGamma(x)).toBe(UNDEFINED);
    expect(Number.isFinite(glslGamma(-40.5))).toBe(true);
    expect(Math.abs(glslGamma(-40.5))).toBeLessThan(1e-40);
  });
});

describe('other functions mapped in both back ends', () => {
  it('evaluates sign, mod and inverse reciprocal hyperbolics on the CPU', () => {
    expect(evalAt('y=\\operatorname{sgn}(x)', -2)).toBe(-1);
    expect(evalAt('y=\\operatorname{mod}(x,3)', -1)).toBe(2);
    expect(evalAt('y=\\operatorname{arcoth}(x)', 2)).toBeCloseTo(0.5 * Math.log(3), 9);
    expect(evalAt('y=\\operatorname{arsech}(x)', 0.5)).toBeCloseTo(Math.log(2 + Math.sqrt(3)), 9);
    expect(evalAt('y=\\operatorname{arcsch}(x)', 2)).toBeCloseTo(Math.asinh(0.5), 9);
  });

  it('compiles them to GLSL', () => {
    const glsl = (latex: string) => {
      const res = parseExpression(null, latex);
      expect(res.error, latex).toBeUndefined();
      return compileToGLSL(res.implicitNode ?? res.node, 'p');
    };
    expect(glsl('\\operatorname{sgn}(y)=x')).toContain('sign(p.y)');
    expect(glsl('\\operatorname{mod}(y,3)=x')).toContain('mod(p.y, 3.0)');
    expect(glsl('\\operatorname{arcoth}(y)=x')).toContain('m_acoth(p.y)');
    expect(glsl('\\operatorname{arsech}(y)=x')).toContain('m_asech(p.y)');
    expect(glsl('\\operatorname{arcsch}(y)=x')).toContain('m_acsch(p.y)');
    const src = generateFragmentShader([{ id: 'a', glsl: 'p.x', color: [1, 1, 1] }]);
    for (const fn of ['m_acoth', 'm_asech', 'm_acsch']) expect(src).toContain(`float ${fn}(float x)`);
  });

  it('rounds half away from zero in GLSL, like mathjs', () => {
    expect(compileToGLSL({ type: 'Function', fn: 'round', args: [{ type: 'Symbol', name: 'x' }] }, 'p'))
      .toBe('(sign(p.x) * floor(abs(p.x) + 0.5))');
  });
});
