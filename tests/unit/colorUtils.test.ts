import { describe, it, expect } from 'vitest';
import { resolveVisibleColor } from '../../src/engine/colorUtils';

describe('resolveVisibleColor', () => {
  it('maps black hex (#000000) to white (#ffffff) on dark theme', () => {
    expect(resolveVisibleColor('#000000', 'dark')).toBe('#ffffff');
    expect(resolveVisibleColor('#000', 'dark')).toBe('#ffffff');
    expect(resolveVisibleColor('black', 'dark')).toBe('#ffffff');
    expect(resolveVisibleColor('rgb(0, 0, 0)', 'dark')).toBe('#ffffff');
  });

  it('maps black hex (#000000) to white (#ffffff) on oled theme', () => {
    expect(resolveVisibleColor('#000000', 'oled')).toBe('#ffffff');
  });

  it('defaults to dark theme when theme is undefined', () => {
    expect(resolveVisibleColor('#000000', undefined)).toBe('#ffffff');
  });

  it('preserves black color on light theme', () => {
    expect(resolveVisibleColor('#000000', 'light')).toBe('#000000');
    expect(resolveVisibleColor('black', 'light')).toBe('black');
  });

  it('preserves non-black graph colors across all themes', () => {
    expect(resolveVisibleColor('#c74440', 'dark')).toBe('#c74440');
    expect(resolveVisibleColor('#2d70b3', 'oled')).toBe('#2d70b3');
    expect(resolveVisibleColor('#388c46', 'light')).toBe('#388c46');
  });
});
