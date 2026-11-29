import { describe, it, expect } from 'vitest';
import { formatNumber } from '../../src/apps/croissant/engine/numberFormatter';

describe('numberFormatter', () => {
  it('formats zero and special numeric values correctly', () => {
    expect(formatNumber(0)).toBe('0');
    expect(formatNumber(-0)).toBe('0');
    expect(formatNumber(NaN)).toBe('NaN');
    expect(formatNumber(Infinity)).toBe('Infinity');
    expect(formatNumber(-Infinity)).toBe('-Infinity');
  });

  it('formats standard numbers in decimal notation below threshold', () => {
    expect(formatNumber(0.5)).toBe('0.5');
    expect(formatNumber(123)).toBe('123');
    expect(formatNumber(999)).toBe('999');
    expect(formatNumber(-456.78)).toBe('-456.78');
  });

  it('switches to scientific notation at default threshold (1e3)', () => {
    expect(formatNumber(1000)).toBe('1e+3');
    expect(formatNumber(1250)).toBe('1.25e+3');
    expect(formatNumber(1000000)).toBe('1e+6');
    expect(formatNumber(-2500)).toBe('-2.5e+3');
  });

  it('switches to scientific notation for small numbers below lower threshold (1 / threshold)', () => {
    // For default threshold 1000, lower threshold is 0.001
    expect(formatNumber(0.001)).toBe('1e-3');
    expect(formatNumber(0.000125)).toBe('1.25e-4');
    expect(formatNumber(-0.00005)).toBe('-5e-5');
  });

  it('respects custom scientific notation thresholds (e.g. 1e6)', () => {
    const options = { enableScientificNotation: true, scientificNotationThreshold: 1000000 };
    // 500,000 is below 1e6 -> decimal
    expect(formatNumber(500000, options)).toBe('500000');
    // 1,000,000 is at 1e6 -> scientific
    expect(formatNumber(1000000, options)).toBe('1e+6');
    expect(formatNumber(2500000, options)).toBe('2.5e+6');
  });

  it('does not switch to scientific notation when disabled', () => {
    const options = { enableScientificNotation: false };
    expect(formatNumber(1000000, options)).toBe('1000000');
    expect(formatNumber(0.0001, options)).toBe('0.0001');
  });

  it('respects maxDecimals option', () => {
    expect(formatNumber(1.234567, { maxDecimals: 2 })).toBe('1.23');
    expect(formatNumber(1234567, { enableScientificNotation: true, maxDecimals: 2 })).toBe('1.23e+6');
  });
});
