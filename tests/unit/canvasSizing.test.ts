import { describe, it, expect } from 'vitest';
import { computeBackingSize } from '../../src/engine/canvasSizing';
import { DEFAULT_VISUAL_SETTINGS, migrateVisualSettings } from '../../src/hooks/useVisualSettings';

describe('B1: canvas backing size', () => {
  it('rounds fractional products to whole pixels', () => {
    const s = computeBackingSize(801, 333, 1.25);
    expect(Number.isInteger(s.width)).toBe(true);
    expect(Number.isInteger(s.height)).toBe(true);
    expect(s.width).toBe(1001);
    expect(s.height).toBe(416);
    // Same inputs give the same size, so the per-frame resize check is stable.
    expect(computeBackingSize(801, 333, 1.25)).toEqual(s);
  });

  it('clamps to the GL maximum, preserving aspect ratio', () => {
    // 5K display, dpr 2, resolution scale 2 -> 4x per axis.
    const s = computeBackingSize(2560, 1440, 4, 4096);
    expect(s.width).toBeLessThanOrEqual(4096);
    expect(s.height).toBeLessThanOrEqual(4096);
    expect(s.width / s.height).toBeCloseTo(2560 / 1440, 2);
    expect(s.pixelRatio).toBeCloseTo(1.6, 2);
  });

  it('defaults to 1x device pixels', () => {
    expect(DEFAULT_VISUAL_SETTINGS.resolutionScale).toBe(1.0);
  });

  it('migrates the old persisted 2.0 default to 1.0 but keeps other choices', () => {
    expect(migrateVisualSettings({ resolutionScale: 2.0 }).resolutionScale).toBe(1.0);
    expect(migrateVisualSettings({ resolutionScale: 1.5 }).resolutionScale).toBe(1.5);
  });
});
