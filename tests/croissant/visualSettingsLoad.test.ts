import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { loadVisualSettings } from '../../src/apps/croissant/hooks/useVisualSettings';
import { VISUAL_SETTINGS_STORAGE_KEY } from '../../src/shared/theme';

// Node's own localStorage needs a file, so the test brings a small one.
const saved = new Map<string, string>();
beforeEach(() => {
  vi.stubGlobal('localStorage', { getItem: (k: string) => saved.get(k) ?? null });
});
afterEach(() => {
  saved.clear();
  vi.unstubAllGlobals();
});

it('settings saved before hole markers could be hidden still show them', () => {
  saved.set(VISUAL_SETTINGS_STORAGE_KEY, JSON.stringify({ theme: 'dark', gridOpacity: 0.5 }));
  expect(loadVisualSettings().showHoleMarkers).toBe(true);
});

it('keeps hole markers hidden once that is saved', () => {
  saved.set(VISUAL_SETTINGS_STORAGE_KEY, JSON.stringify({ showHoleMarkers: false }));
  expect(loadVisualSettings().showHoleMarkers).toBe(false);
});
