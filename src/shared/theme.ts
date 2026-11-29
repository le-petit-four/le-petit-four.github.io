// Site-wide theme. The `data-theme` attribute on <html> selects the token set
// in src/index.css, so every page (landing and apps) shares one theme.
//
// The chosen theme is currently saved inside Croissant's visual settings,
// because Croissant's settings drawer is the only place to change it. When a
// second app needs to change the theme, move it to its own storage key.

export type Theme = 'dark' | 'light' | 'oled';

/** localStorage key of Croissant's visual settings, which hold the theme. */
export const VISUAL_SETTINGS_STORAGE_KEY = 'croissant_visual_settings_v1';

/** "Night bakery" (dark) if the system prefers dark, else "Shop window" (light). */
export function systemTheme(): Theme {
  const prefersDark = typeof window !== 'undefined' && window.matchMedia?.('(prefers-color-scheme: dark)').matches;
  return prefersDark ? 'dark' : 'light';
}

/** The saved theme, or the system theme when nothing valid is saved. */
export function loadSavedTheme(): Theme {
  try {
    const saved = localStorage.getItem(VISUAL_SETTINGS_STORAGE_KEY);
    const theme = saved ? (JSON.parse(saved) as { theme?: unknown }).theme : undefined;
    if (theme === 'dark' || theme === 'light' || theme === 'oled') return theme;
  } catch {
    // Fall back on the system theme if localStorage cannot be read.
  }
  return systemTheme();
}

export function applyTheme(theme: Theme, highContrast = false): void {
  const root = document.documentElement;
  root.setAttribute('data-theme', theme);
  root.classList.toggle('high-contrast', highContrast);
}

/**
 * Runs `update`, which must change the theme synchronously (for React state,
 * wrap the setter in flushSync), as one cross-fade of the whole page.
 *
 * Without this, `body`, each element's own `transition-colors` and the graph
 * canvas changed colour on different clocks. A view transition snapshots the
 * page before and after and fades between the two; element transitions are
 * switched off meanwhile (`.theme-switching` in index.css) so the new
 * snapshot is already settled. Without the View Transitions API, or with
 * reduced motion, the change is instant.
 */
export function changeThemeSmoothly(update: () => void): void {
  const root = document.documentElement;
  root.classList.add('theme-switching');
  let settled = false;
  const settle = () => {
    if (settled) return;
    settled = true;
    // Two frames: let the new colours be painted before transitions return.
    requestAnimationFrame(() => requestAnimationFrame(() => root.classList.remove('theme-switching')));
  };
  // In case the transition never finishes (a background tab does not render).
  window.setTimeout(settle, 1000);
  const reduceMotion = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
  if (typeof document.startViewTransition !== 'function' || reduceMotion) {
    update();
    settle();
    return;
  }
  document.startViewTransition(update).finished.finally(settle);
}
