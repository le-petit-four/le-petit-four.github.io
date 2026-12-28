import { afterEach, describe, it, expect, vi } from 'vitest';
import { readFileSync } from 'node:fs';
import { buildInlineShortcuts, SMART_MODE, SMART_SUPERSCRIPT, opensKeyboardWithCell } from '../../src/apps/croissant/engine/mathFieldOptions';
import { parseExpression } from '../../src/apps/croissant/engine/evaluator';

describe('math field options', () => {
  it('drops shortcuts that swallow products of x and y, and units', () => {
    const shortcuts = buildInlineShortcuts({ xx: '\\times', xin: 'x \\in', cm: '\\operatorname{cm}', pi: '\\pi' });
    expect(shortcuts.xx).toBeUndefined();
    expect(shortcuts.xin).toBeUndefined();
    expect(shortcuts.cm).toBeUndefined();
    expect(shortcuts.pi).toBe('\\pi');
  });

  it('keeps a math cell in math mode: no smart mode, no smart superscript', () => {
    // Smart mode turned "sqrt" into \text{sqrt}; smart superscript turned
    // x^0.5 into x^0 .5.
    expect(SMART_MODE).toBe(false);
    expect(SMART_SUPERSCRIPT).toBe(false);
  });

  it('keeps the default shortcuts, drops "!=" and adds abs, all with empty slots', () => {
    const shortcuts = buildInlineShortcuts({
      sqrt: '\\sqrt{#?}',
      nthroot: { value: '\\sqrt[#?]{#?}', after: 'space' },
      '!=': '\\ne',
      pi: '\\pi',
    });
    // Empty branches, not placeholders: the caret is then put inside
    // (docs/math-editing.md, D1 and P2).
    expect(shortcuts.sqrt).toBe('\\sqrt{}');
    expect(shortcuts.nthroot).toEqual({ value: '\\sqrt[#?]{}', after: 'space' });
    expect(shortcuts.pi).toBe('\\pi');
    expect(shortcuts['!=']).toBeUndefined();
    expect(shortcuts.abs).toBe('\\left|\\right|');
    expect(shortcuts.int).toBe('\\int_{}^{}');
    expect(JSON.stringify(shortcuts)).not.toContain('placeholder');
  });

  it('lets MathLive handle the pointer: math-field is not user-select none', () => {
    // MathLive ignores clicks and drags on a field whose computed
    // user-select is "none", and the cell list is select-none.
    const css = readFileSync(new URL('../../src/index.css', import.meta.url), 'utf8');
    const rule = css.match(/\n\s*math-field\s*\{[^}]*\}/)?.[0] ?? '';
    expect(rule).toMatch(/[^-]user-select:\s*text/);
  });
});

describe('what the math field now produces parses and plots', () => {
  it.each([
    ['y=\\frac{x}{x}'],
    ['y=x^{0.5}'],
    ['y=\\sqrt{x^{0.5}}+\\frac{x}{x}+\\left|x\\right|'],
  ])('%s', (latex) => {
    const result = parseExpression(null, latex);
    expect(result.error).toBeUndefined();
    expect(result.plotType).toBe('explicit-y');
  });

  it('the old text-mode output is an error, not a silent curve', () => {
    expect(parseExpression(null, 'y=\\frac{x}{\\text{x}}').error).toBeTruthy();
  });
});

// It never did: on an iPhone a focused cell showed a caret and no
// keyboard, since MathLive keeps the phone's own one away.
describe('opensKeyboardWithCell', () => {
  afterEach(() => vi.unstubAllGlobals());
  const screen = (pointer: 'coarse' | 'fine', height: number) =>
    vi.stubGlobal('window', {
      matchMedia: (query: string) => ({
        matches: query.includes(`(pointer: ${pointer})`) && height >= Number(/min-height: (\d+)px/.exec(query)?.[1] ?? 0),
      }),
    });

  it('opens the math keyboard with the cell on a touch screen', () => {
    screen('coarse', 720);
    expect(opensKeyboardWithCell()).toBe(true);
  });

  it('leaves it to the button with a mouse, or where it would cover the cell', () => {
    screen('fine', 720);
    expect(opensKeyboardWithCell()).toBe(false);
    screen('coarse', 292);
    expect(opensKeyboardWithCell()).toBe(false);
  });
});
