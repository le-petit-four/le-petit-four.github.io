import { describe, it, expect } from 'vitest';
import { compile, parse } from '../../src/apps/croissant/engine/mathjsInstance';
import { parseExpression } from '../../src/apps/croissant/engine/evaluator';
import { compileToGLSL } from '../../src/apps/croissant/engine/glsl-compiler';
import { dependsOn, symbolsOf } from '../../src/apps/croissant/engine/symbols';

const evalAt = (expr: string, scope: Record<string, number>) =>
  Number(compile(expr).evaluate({ e: Math.E, pi: Math.PI, ...scope }));

describe('symbolsOf / dependsOn', () => {
  it('lists symbols in order of first appearance, without duplicates', () => {
    expect(symbolsOf(parse('y * x + x + a'))).toEqual(['y', 'x', 'a']);
  });

  it('does not count function names as symbols', () => {
    expect(symbolsOf(parse('sin(x) + cos(y)'))).toEqual(['x', 'y']);
    expect(dependsOn(parse('sin(x)'), 'sin')).toBe(false);
  });

  it('reports whether a symbol is read anywhere', () => {
    expect(dependsOn(parse('x * y'), 'y')).toBe(true);
    expect(dependsOn(parse('2 * x + 1'), 'y')).toBe(false);
    expect(dependsOn(parse('sqrt(1 + y^2)'), 'y')).toBe(true);
  });
});

describe('an equation whose right side reads the dependent variable stays implicit', () => {
  it('y = xy is implicit with residual zero on y = 0 and x = 1', () => {
    const res = parseExpression(null, 'y = xy');
    expect(res.error).toBeUndefined();
    expect(res.plotType).toBe('implicit');
    expect(res.implicitNode).toBeDefined();
    const f = (x: number, y: number) => evalAt(res.evalString!, { x, y });
    expect(f(3, 0)).toBeCloseTo(0, 9);
    expect(f(-2, 0)).toBeCloseTo(0, 9);
    expect(f(1, 5)).toBeCloseTo(0, 9);
    expect(f(1, -3)).toBeCloseTo(0, 9);
    expect(Math.abs(f(2, 1))).toBeGreaterThan(0.5);
    expect(Math.abs(f(-1, 2))).toBeGreaterThan(0.5);
    const glsl = compileToGLSL(res.implicitNode!, 'p');
    expect(glsl).toContain('p.x');
    expect(glsl).toContain('p.y');
  });

  it('x = x + y is implicit with residual zero exactly where y = 0', () => {
    const res = parseExpression(null, 'x = x + y');
    expect(res.error).toBeUndefined();
    expect(res.plotType).toBe('implicit');
    expect(res.implicitNode).toBeDefined();
    const f = (x: number, y: number) => evalAt(res.evalString!, { x, y });
    expect(f(4, 0)).toBeCloseTo(0, 9);
    expect(f(-7, 0)).toBeCloseTo(0, 9);
    expect(Math.abs(f(4, 1))).toBeGreaterThan(0.5);
    expect(Math.abs(f(0, -2))).toBeGreaterThan(0.5);
    const glsl = compileToGLSL(res.implicitNode!, 'p');
    expect(glsl).toContain('p.y');
  });
});

describe('ordinary explicit equations stay explicit', () => {
  const explicitY: Array<[string, (x: number) => number]> = [
    ['y = 2x', (x) => 2 * x],
    ['y = \\sin(x)', (x) => Math.sin(x)],
    ['y = x', (x) => x],
  ];
  for (const [latex, expected] of explicitY) {
    it(`${latex} is explicit-y`, () => {
      const res = parseExpression(null, latex);
      expect(res.plotType).toBe('explicit-y');
      expect(res.implicitNode).toBeUndefined();
      for (const x of [-2, 0.5, 3]) {
        expect(evalAt(res.evalString!, { x })).toBeCloseTo(expected(x), 9);
      }
    });
  }

  const explicitX: Array<[string, (y: number) => number]> = [
    ['x = y^2', (y) => y * y],
    ['x = y', (y) => y],
  ];
  for (const [latex, expected] of explicitX) {
    it(`${latex} is explicit-x`, () => {
      const res = parseExpression(null, latex);
      expect(res.plotType).toBe('explicit-x');
      for (const y of [-2, 0.5, 3]) {
        expect(evalAt(res.evalString!, { y })).toBeCloseTo(expected(y), 9);
      }
    });
  }

  it('y e^x = e^x still cancels to explicit-y with value 1', () => {
    const res = parseExpression(null, 'y e^x = e^x');
    expect(res.plotType).toBe('explicit-y');
    expect(evalAt(res.evalString!, { x: 2 })).toBeCloseTo(1, 9);
  });
});
