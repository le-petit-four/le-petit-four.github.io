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
  theme: 'light',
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

const SETTINGS_STORAGE_KEY = 'croissant_visual_settings_v1';

/**
 * Saved settings, or the defaults with the theme following the system: "Shop
 * window" (light) unless the system prefers dark, then "Night bakery".
 */
export function loadVisualSettings(): VisualSettings {
  try {
    const saved = localStorage.getItem(SETTINGS_STORAGE_KEY);
    if (saved) {
      return { ...DEFAULT_VISUAL_SETTINGS, ...JSON.parse(saved) };
    }
  } catch {
    // Fall back on the defaults if localStorage cannot be read.
  }
  const prefersDark = typeof window !== 'undefined' && window.matchMedia?.('(prefers-color-scheme: dark)').matches;
  return { ...DEFAULT_VISUAL_SETTINGS, theme: prefersDark ? 'dark' : 'light' };
}

export function useVisualSettings() {
  const [settings, setSettings] = useState<VisualSettings>(loadVisualSettings);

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
