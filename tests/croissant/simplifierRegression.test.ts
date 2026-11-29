import { describe, it, expect } from 'vitest';
import { compile } from 'mathjs';
import { parseExpression } from '../../src/apps/croissant/engine/evaluator';
import { compileToGLSL } from '../../src/apps/croissant/engine/glsl-compiler';

const evalAt = (expr: string, scope: Record<string, number>) =>
  Number(compile(expr).evaluate({ e: Math.E, pi: Math.PI, ...scope }));

describe('A1: plain expressions keep strictly positive factors', () => {
  const cases: Array<[string, (x: number) => number]> = [
    ['2x', (x) => 2 * x],
    ['3\\sin(x)', (x) => 3 * Math.sin(x)],
    ['x e^x', (x) => x * Math.exp(x)],
    ['(x^2+1) x', (x) => x * (x * x + 1)],
  ];

  for (const [latex, expected] of cases) {
    it(`${latex} evaluates to the full product`, () => {
      const res = parseExpression(null, latex);
      expect(res.error).toBeUndefined();
      expect(res.plotType).toBe('explicit-y');
      for (const x of [-2.5, -1, 0.5, 1, 3]) {
        expect(evalAt(res.evalString!, { x })).toBeCloseTo(expected(x), 9);
      }
    });
  }

  it('y = 2x still evaluates to 2x', () => {
    const res = parseExpression(null, 'y = 2x');
    expect(evalAt(res.evalString!, { x: 3 })).toBeCloseTo(6, 9);
  });

  it('still cancels positive factors in implicit equations (y e^x = e^x -> y = 1)', () => {
    const res = parseExpression(null, 'y e^x = e^x');
    expect(res.plotType).toBe('explicit-y');
    expect(evalAt(res.evalString!, { x: 2 })).toBeCloseTo(1, 9);
  });
});

describe('A2: implicit residuals are exact and reach the shader', () => {
  it('x^{10}+y^{10}=1 keeps the degree-10 terms', () => {
    const res = parseExpression(null, 'x^{10}+y^{10}=1');
    expect(res.plotType).toBe('implicit');
    // Residual F = x^10 + y^10 - 1
    expect(evalAt(res.evalString!, { x: 1, y: 0 })).toBeCloseTo(0, 9);
    expect(evalAt(res.evalString!, { x: 2, y: 1 })).toBeCloseTo(1024, 6);
    expect(evalAt(res.evalString!, { x: 0, y: 0 })).toBeCloseTo(-1, 9);
  });

  it('10^{21} x = y^2 keeps the 10^21 coefficient', () => {
    const res = parseExpression(null, '10^{21} x = y^2');
    expect(res.plotType).toBe('implicit');
    const f = (x: number, y: number) => evalAt(res.evalString!, { x, y });
    // Zero set: x = y^2 / 1e21
    expect(Math.abs(f(1, Math.sqrt(1e21)) / 1e21)).toBeLessThan(1e-9);
    expect(Math.abs(f(1, 1))).toBeGreaterThan(1e20);
  });

  it('exposes the simplified residual as implicitNode and it compiles to GLSL', () => {
    const res = parseExpression(null, 'x^2+y^2=9');
    expect(res.plotType).toBe('implicit');
    expect(res.implicitNode).toBeDefined();
    const glsl = compileToGLSL(res.implicitNode!, 'p');
    expect(glsl).toContain('p.x');
    expect(glsl).toContain('p.y');
  });

  it('explicit equations carry no implicitNode', () => {
    expect(parseExpression(null, 'y = x^2').implicitNode).toBeUndefined();
  });
});

describe('A2: fragment shader draws implicit curves by gradient-normalised distance', () => {
  it('wraps each residual in a function and divides |F| by its gradient length', async () => {
    const { generateFragmentShader, IMPLICIT_GLSL_VAR } = await import('../../src/apps/croissant/engine/glsl-compiler');
    const res = parseExpression(null, 'x^2+y^2=9');
    const glsl = compileToGLSL(res.implicitNode!, IMPLICIT_GLSL_VAR);
    const src = generateFragmentShader([{ id: 'a', glsl, color: [1, 0, 0] }]);
    expect(src).toContain(`float F0(vec2 ${IMPLICIT_GLSL_VAR}) { return ${glsl}; }`);
    expect(src).toMatch(/d = abs\(f0\) \/ gradLen \/ \(1\.0 - max\(q, 0\.0\)\);/);
    expect(src).not.toMatch(/d = abs\(\(/); // old raw |F| < thickness test is gone
  });
});
