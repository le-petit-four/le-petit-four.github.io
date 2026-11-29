import { describe, it, expect } from 'vitest';
import { compileToGLSL, generateFragmentShader } from '../../src/apps/croissant/engine/glsl-compiler';
import type { ExprNode } from '../../src/apps/croissant/engine/ast';

const x: ExprNode = { type: 'Symbol', name: 'x' };
const c = (value: number): ExprNode => ({ type: 'Constant', value });
const pow = (exp: ExprNode): ExprNode => ({ type: 'Operator', operator: '^', args: [x, exp] });
const div = (a: number, b: number): ExprNode => ({ type: 'Operator', operator: '/', args: [c(a), c(b)] });

describe('B4: powers of negative bases in GLSL', () => {
  it('uses abs() only for even exponents', () => {
    expect(compileToGLSL(pow(c(2)), 'p')).toBe('pow(abs(p.x), 2.0)');
    expect(compileToGLSL(pow(div(2, 3)), 'p')).toBe('pow(abs(p.x), (2.0 / 3.0))');
  });

  it('keeps the sign for odd integers and odd roots', () => {
    expect(compileToGLSL(pow(c(3)), 'p')).toBe('(sign(p.x) * pow(abs(p.x), 3.0))');
    expect(compileToGLSL(pow(div(1, 3)), 'p')).toBe('(sign(p.x) * pow(abs(p.x), (1.0 / 3.0)))');
  });

  it('leaves fractional and symbolic exponents undefined for a negative base', () => {
    expect(compileToGLSL(pow(c(0.5)), 'p')).toBe('mpow(p.x, 0.5)');
    expect(compileToGLSL(pow(div(1, 2)), 'p')).toBe('mpow(p.x, (1.0 / 2.0))');
    expect(compileToGLSL(pow({ type: 'Symbol', name: 'y' }), 'p')).toBe('mpow(p.x, p.y)');
  });

  it('defines mpow in the fragment shader', () => {
    const src = generateFragmentShader([{ id: 'a', glsl: 'mpow(p.x, 0.5) - p.y', color: [1, 1, 1] }]);
    expect(src).toMatch(/float mpow\(float b, float e\)/);
    expect(src.indexOf('float mpow')).toBeLessThan(src.indexOf('float F0'));
  });

  it('normalises the gradient before length() so the undefined sentinel cannot overflow to infinity', () => {
    const src = generateFragmentShader([{ id: 'a', glsl: 'mpow(p.x, 1.5) - p.y', color: [1, 1, 1] }]);
    expect(src).toContain('gradLen = gradMax > 0.0 ? gradMax * length(grad / gradMax) : 0.0;');
    expect(src).not.toMatch(/gradLen = length\(/);
  });
});
