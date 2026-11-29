import { describe, it, expect } from 'vitest';
import { MACARONS, resolveVisibleColor } from '../../src/apps/croissant/engine/colorUtils';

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

  it('defaults to the light theme when theme is undefined', () => {
    expect(resolveVisibleColor('#000000', undefined)).toBe('#000000');
  });

  it('preserves black color on light theme', () => {
    expect(resolveVisibleColor('#000000', 'light')).toBe('#000000');
    expect(resolveVisibleColor('black', 'light')).toBe('black');
  });

  it('swaps macaron fillings for night tones on dark themes only', () => {
    for (const m of MACARONS) {
      expect(resolveVisibleColor(m.filling, 'dark')).toBe(m.night);
      expect(resolveVisibleColor(m.filling.toUpperCase(), 'oled')).toBe(m.night);
      expect(resolveVisibleColor(m.filling, 'light')).toBe(m.filling);
    }
  });

  it('preserves colours outside the palette across all themes', () => {
    expect(resolveVisibleColor('#c74440', 'dark')).toBe('#c74440');
    expect(resolveVisibleColor('#2d70b3', 'oled')).toBe('#2d70b3');
    expect(resolveVisibleColor('#388c46', 'light')).toBe('#388c46');
  });
});
