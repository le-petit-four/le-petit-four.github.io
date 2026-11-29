import { describe, it, expect } from 'vitest';
import { applyPairKey, applyPairBackspace } from '../../src/apps/croissant/engine/autoPair';

/** Types `keys` into `text` starting with the caret at `caret`, applying the editor's pairing rules. */
function type(text: string, caret: number, keys: string) {
  let value = text;
  let pos = caret;
  for (const key of keys) {
    const edit = applyPairKey(value, pos, pos, key);
    if (edit) {
      value = edit.value;
      pos = edit.selectionStart;
    } else {
      value = value.slice(0, pos) + key + value.slice(pos);
      pos += 1;
    }
  }
  return { value, pos };
}

describe('C: Markdown auto-pairing type-through', () => {
  it('typing $x$ yields $x$, not $x$$', () => {
    expect(type('', 0, '$x$')).toEqual({ value: '$x$', pos: 3 });
  });

  it('steps over every closer', () => {
    expect(type('', 0, '(a)').value).toBe('(a)');
    expect(type('', 0, '[a]').value).toBe('[a]');
    expect(type('', 0, '{a}').value).toBe('{a}');
    expect(type('', 0, '`a`').value).toBe('`a`');
    expect(type('', 0, '*a*').value).toBe('*a*');
  });

  it('typing $$x$$ and **b** key by key gives exactly that text', () => {
    expect(type('', 0, '$$')).toEqual({ value: '$$', pos: 2 });
    expect(type('', 0, '$$x$$')).toEqual({ value: '$$x$$', pos: 5 });
    expect(type('', 0, '**b**').value).toBe('**b**');
  });

  it('wraps a selection', () => {
    expect(applyPairKey('abc', 0, 3, '$')).toEqual({ value: '$abc$', selectionStart: 1, selectionEnd: 4 });
  });

  it('backspace inside an empty pair removes both characters', () => {
    expect(applyPairBackspace('a()b', 2, 2)).toEqual({ value: 'ab', selectionStart: 1, selectionEnd: 1 });
    expect(applyPairBackspace('a(x)b', 2, 2)).toBeNull();
  });
});
