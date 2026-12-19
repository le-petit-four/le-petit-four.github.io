import { describe, it, expect } from 'vitest';
import { parseExpression } from '../../src/apps/croissant/engine/evaluator';
import { describeEngineMessage } from '../../src/apps/croissant/messages/engineMessages';
import { compileToGLSL } from '../../src/apps/croissant/engine/glsl-compiler';

describe('unknown constants are reported, not silently dropped', () => {
  it.each([
    ['y=ax', /Unknown constant a /],
    ['y=ax+k', /Unknown constants a, k /],
    ['x^2+y^2=r', /Unknown constant r /],
    ['a=5', /Unknown constant a /],
    ['y=\\sin(x)+\\theta', /Unknown constant θ /],
    ['y=\\phi', /Unknown constant φ /], // not the golden ratio
  ])('%s', (latex, message) => {
    expect(describeEngineMessage(parseExpression(null, latex).error!)).toMatch(message);
  });

  it.each([['y=\\pi x+e'], ['y=\\tau x'], ['y=\\sin(x)+\\operatorname{erf}(x)'], ['x^2+y^2=4']])(
    'known names and function names are fine: %s',
    (latex) => {
      expect(parseExpression(null, latex).error).toBeUndefined();
    },
  );

  it('tau is known to the GPU back end too', () => {
    expect(compileToGLSL({ type: 'Symbol', name: 'tau' })).toBe('6.28318530718');
  });
});

// A function name with nothing after it is a bare MathJSON symbol (`Sin`),
// which used to read as "Unknown constant Sin".
describe('a function with no argument is an empty function, not a constant', () => {
  it.each([
    ['\\sin', 'sin'],
    ['y=\\sin', 'sin'],
    ['y=\\ln', 'ln'],
    ['y=\\log', 'log'],
    ['y=\\exp', 'exp'],
    ['y=\\operatorname{sinc}', 'sinc'],
    ['y=\\sin()', 'sin'],
    ['y=\\sin^2', 'sin'],
    ['y=\\sin\\cos x', 'sin'],
  ])('%s', (latex, name) => {
    expect(parseExpression(null, latex).error).toEqual({ code: 'empty-function', name });
  });

  it.each([['y=\\sin x'], ['y=\\sin(x)'], ['y=\\sin^2(x)'], ['y=\\ln x+\\cos(2x)']])(
    'with an argument it plots: %s',
    (latex) => {
      expect(parseExpression(null, latex).error).toBeUndefined();
    },
  );
});

it('a prefix function before its operand is a call, and alone is empty', () => {
  expect(parseExpression(null, 'y=\\operatorname{erf}x').error).toBeUndefined();
  expect(parseExpression(null, 'y=\\operatorname{erf}').error).toEqual({ code: 'empty-function', name: 'erf' });
});
