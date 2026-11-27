import { useState, useEffect, useCallback } from 'react';

export interface VisualSettings {
  // Appearance
  theme: 'dark' | 'light' | 'oled';
  highContrast: boolean;

  // Animation & Transformed Grid
  matrixAnimationDuration: number; // ms: 500 - 5000
  matrixEasing: 'cubic' | 'linear' | 'smoothstep';
  matrixGridSubdivisions: 'normal' | 'dense' | 'sparse';
  matrixGridOpacity: number; // 0.1 to 1.0
  matrixShowBasisVectors: boolean; // Draw basis vector arrows i-hat and j-hat

  // Axes & Viewport
  aspectRatioMode: 'square' | 'free';

  // Grid & Labels
  gridMode: 'both' | 'major' | 'minor' | 'none';
  gridDensity: 'subdued' | 'normal' | 'dense';
  gridOpacity: number; // 0.1 to 1.0
  labelDensity: 'default' | 'sparse' | 'none';
  enableScientificNotation: boolean;
  scientificNotationThreshold: number; // e.g. 1000, 10000, 100000, 1000000

  // Vector Fields
  vectorGridStep: number; // 0.5 to 3.0 relative spacing multiplier
  vectorLengthScale: number; // 0.2 to 3.0 scale multiplier
  vectorNormalize: boolean;
  vectorLengthMode: 'grid-relative' | 'absolute'; // Adaptive to grid step vs absolute math coordinate units
  vectorColorMode: 'monochrome' | 'magnitude'; // Color by magnitude heatmap vs expression color
  constantVectorMode: 'origin' | 'field'; // Display constant vectors as singular vector from origin vs field
  showVectorLabels: boolean; // Display coordinate label at vector tip for singular vectors

  // Engine Performance
  antiAliasing: boolean;
  resolutionScale: number; // 0.75, 1.0, 1.5, 2.0
}

export const DEFAULT_VISUAL_SETTINGS: VisualSettings = {
  theme: 'dark',
  highContrast: false,
  matrixAnimationDuration: 1500,
  matrixEasing: 'cubic',
  matrixGridSubdivisions: 'normal',
  matrixGridOpacity: 0.5,
  matrixShowBasisVectors: false,
  aspectRatioMode: 'square',
  gridMode: 'both',
  gridDensity: 'normal',
  gridOpacity: 0.85,
  labelDensity: 'default',
  enableScientificNotation: true,
  scientificNotationThreshold: 1000,
  vectorGridStep: 1.0,
  vectorLengthScale: 0.2,
  vectorNormalize: false,
  vectorLengthMode: 'grid-relative',
  vectorColorMode: 'monochrome',
  constantVectorMode: 'origin',
  showVectorLabels: true,
  antiAliasing: true,
  resolutionScale: 1.0,
};

const SETTINGS_STORAGE_KEY = 'manifold_visual_settings_v2';
const LEGACY_SETTINGS_STORAGE_KEY = 'manifold_visual_settings_v1';

/**
 * Upgrades settings saved under the v1 key. v1 persisted every setting,
 * including the then-default resolutionScale of 2.0 (4x pixels per axis on a
 * Retina display), so a stored 2.0 is treated as "default" and reset to 1.0.
 */
export function migrateVisualSettings(legacy: Partial<VisualSettings>): Partial<VisualSettings> {
  const migrated = { ...legacy };
  if (migrated.resolutionScale === 2.0) migrated.resolutionScale = 1.0;
  return migrated;
}

export function useVisualSettings() {
  const [settings, setSettings] = useState<VisualSettings>(() => {
    try {
      const saved = localStorage.getItem(SETTINGS_STORAGE_KEY);
      if (saved) {
        return { ...DEFAULT_VISUAL_SETTINGS, ...JSON.parse(saved) };
      }
      const legacy = localStorage.getItem(LEGACY_SETTINGS_STORAGE_KEY);
      if (legacy) {
        return { ...DEFAULT_VISUAL_SETTINGS, ...migrateVisualSettings(JSON.parse(legacy)) };
      }
    } catch {
      // Fallback on default if localStorage read fails
    }
    return DEFAULT_VISUAL_SETTINGS;
  });

  useEffect(() => {
    try {
      localStorage.setItem(SETTINGS_STORAGE_KEY, JSON.stringify(settings));
    } catch {
      // Ignore localStorage write error
    }
  }, [settings]);

  // Apply theme to document root element
  useEffect(() => {
    const root = document.documentElement;
    root.setAttribute('data-theme', settings.theme);
    if (settings.highContrast) {
      root.classList.add('high-contrast');
    } else {
      root.classList.remove('high-contrast');
    }
  }, [settings.theme, settings.highContrast]);

  const updateSetting = useCallback(<K extends keyof VisualSettings>(key: K, value: VisualSettings[K]) => {
    setSettings((prev) => ({ ...prev, [key]: value }));
  }, []);

  const resetToDefaults = useCallback(() => {
    setSettings(DEFAULT_VISUAL_SETTINGS);
  }, []);

  return {
    settings,
    updateSetting,
    resetToDefaults,
  };
}
