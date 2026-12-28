import { describe, expect, it } from 'vitest';
import { keyboardInset } from '../../src/apps/macaron/hooks/useKeyboardInset';

// The "Captured" message was behind the keyboard in iOS Safari.
describe('keyboardInset', () => {
  it('is what the keyboard covers, less what the page has moved up', () => {
    expect(keyboardInset(700, { height: 400, offsetTop: 0, scale: 1 })).toBe(300);
    expect(keyboardInset(700, { height: 400, offsetTop: 120, scale: 1 })).toBe(180);
  });

  it('is zero without a keyboard, when zoomed in, and without a visual viewport', () => {
    expect(keyboardInset(700, { height: 700, offsetTop: 0, scale: 1 })).toBe(0);
    expect(keyboardInset(700, { height: 350, offsetTop: 0, scale: 2 })).toBe(0);
    expect(keyboardInset(700, undefined)).toBe(0);
  });
});
