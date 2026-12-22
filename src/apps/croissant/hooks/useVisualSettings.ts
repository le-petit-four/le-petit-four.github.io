import { useState, useEffect, useLayoutEffect, useCallback } from 'react';
import { flushSync } from 'react-dom';
import { applyTheme, changeThemeSmoothly, systemTheme, VISUAL_SETTINGS_STORAGE_KEY } from '../../../shared/theme';
import type { Theme } from '../../../shared/theme';

export interface VisualSettings {
  // Appearance
  theme: Theme;
  highContrast: boolean;
  /** Open circles where a curve leaves out a point (`sin(x)/x` at 0). Hidden, the curve keeps its tiny gap. */
  showHoleMarkers: boolean;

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
  showHoleMarkers: true,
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

/**
 * Saved settings, or the defaults with the theme following the system: "Shop
 * window" (light) unless the system prefers dark, then "Night bakery".
 */
export function loadVisualSettings(): VisualSettings {
  try {
    const saved = localStorage.getItem(VISUAL_SETTINGS_STORAGE_KEY);
    if (saved) {
      return { ...DEFAULT_VISUAL_SETTINGS, ...JSON.parse(saved) };
    }
  } catch {
    // Fall back on the defaults if localStorage cannot be read.
  }
  return { ...DEFAULT_VISUAL_SETTINGS, theme: systemTheme() };
}

export function useVisualSettings() {
  const [settings, setSettings] = useState<VisualSettings>(loadVisualSettings);

  useEffect(() => {
    try {
      localStorage.setItem(VISUAL_SETTINGS_STORAGE_KEY, JSON.stringify(settings));
    } catch {
      // Ignore localStorage write error
    }
  }, [settings]);

  // A layout effect so the theme is applied inside the flushSync below, while
  // the view transition is waiting for the new page.
  useLayoutEffect(() => {
    applyTheme(settings.theme, settings.highContrast);
  }, [settings.theme, settings.highContrast]);

  const updateSetting = useCallback(<K extends keyof VisualSettings>(key: K, value: VisualSettings[K]) => {
    const commit = () => setSettings((prev) => ({ ...prev, [key]: value }));
    if (key === 'theme' || key === 'highContrast') changeThemeSmoothly(() => flushSync(commit));
    else commit();
  }, []);

  const resetToDefaults = useCallback(() => {
    changeThemeSmoothly(() => flushSync(() => setSettings(DEFAULT_VISUAL_SETTINGS)));
  }, []);

  return {
    settings,
    updateSetting,
    resetToDefaults,
  };
}
