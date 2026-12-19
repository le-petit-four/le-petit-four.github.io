import { describe, it, expect } from 'vitest';
import { parseExpression } from '../../src/apps/croissant/engine/evaluator';
import { describeEngineMessage } from '../../src/apps/croissant/messages/engineMessages';

const errorText = (latex: string) => describeEngineMessage(parseExpression(null, latex).error!);

describe('engine messages', () => {
  // The row used to show Cortex's own code, "unexpected-operator".
  it('explains a dangling operator in words', () => {
    expect(parseExpression(null, 'x+').error).toEqual({ code: 'syntax', cortex: 'unexpected-operator' });
    expect(errorText('x+')).toBe('An operator is missing a value beside it');
  });

  it('still names a Cortex code that has no sentence of its own', () => {
    expect(describeEngineMessage({ code: 'syntax', cortex: 'unexpected-base' }))
      .toBe('This expression could not be read (unexpected-base)');
  });

  it('says why valid input is only displayed', () => {
    expect(parseExpression(null, '\\int_0^1 x dx').displayOnly).toEqual({ code: 'not-evaluated', what: 'integrals' });
    expect(describeEngineMessage({ code: 'matrix-size', rows: 3, cols: 3 }))
      .toBe('Display only: 3×3 matrices are not drawn (2×2 only)');
  });
});
