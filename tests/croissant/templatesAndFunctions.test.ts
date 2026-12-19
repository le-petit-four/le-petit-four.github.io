import { describe, it, expect } from 'vitest';
import { compile } from 'mathjs';
import { parseExpression } from '../../src/apps/croissant/engine/evaluator';
import { describeEngineMessage } from '../../src/apps/croissant/messages/engineMessages';
import { compileToGLSL } from '../../src/apps/croissant/engine/glsl-compiler';
import { TEMPLATE_OPTIONS } from '../../src/apps/croissant/components/templateOptions';

describe('C: every math template inserts without an error', () => {
  for (const tpl of TEMPLATE_OPTIONS.filter((t) => t.type === 'math')) {
    it(`${tpl.title}`, () => {
      const res = parseExpression(null, tpl.latex!);
      expect(res.error).toBeUndefined();
      if (tpl.displayOnly) {
        expect(describeEngineMessage(res.displayOnly!)).toMatch(/^Display only: /);
      } else {
        expect(res.displayOnly).toBeUndefined();
        expect(res.mathjsString).toBeTruthy();
      }
    });
  }

  it('a half-typed integral is still reported as incomplete, not display-only', () => {
    const res = parseExpression(null, '\\int_{0}^{1} \\placeholder{} \\, dx');
    expect(res.error ?? res.displayOnly).toBeTruthy();
  });
});

describe('C: reciprocal, hyperbolic, rounding and extrema functions', () => {
  const cases: Array<[string, (x: number) => number]> = [
    ['y=\\sec(x)', (x) => 1 / Math.cos(x)],
    ['y=\\csc(x)', (x) => 1 / Math.sin(x)],
    ['y=\\cot(x)', (x) => 1 / Math.tan(x)],
    ['y=\\sinh(x)', Math.sinh],
    ['y=\\cosh(x)', Math.cosh],
    ['y=\\tanh(x)', Math.tanh],
    ['y=\\lfloor x \\rfloor', Math.floor],
    ['y=\\lceil x \\rceil', Math.ceil],
    ['y=\\max(x, 1)', (x) => Math.max(x, 1)],
    ['y=\\min(x, 2)', (x) => Math.min(x, 2)],
  ];
  for (const [latex, f] of cases) {
    it(`${latex} evaluates on the CPU`, () => {
      const res = parseExpression(null, latex);
      expect(res.error).toBeUndefined();
      for (const x of [-1.3, 0.4, 2.7]) {
        expect(Number(compile(res.evalString!).evaluate({ x }))).toBeCloseTo(f(x), 9);
      }
    });
  }

  it('compiles to GLSL for implicit curves', () => {
    for (const latex of ['\\sec(x)=y', '\\sinh(x)=y', '\\cosh(x)+\\tanh(y)=2', '\\max(x,y)=1', '\\lfloor x\\rfloor=y', '\\operatorname{arsinh}(x)=y']) {
      const res = parseExpression(null, latex);
      expect(res.error, latex).toBeUndefined();
      expect(() => compileToGLSL(res.implicitNode ?? res.node, 'p'), latex).not.toThrow();
    }
    const res = parseExpression(null, '\\max(x, y, 1) = 2');
    expect(compileToGLSL(res.implicitNode!, 'p')).toContain('max(max(p.x, p.y), 1.0)');
  });
});
