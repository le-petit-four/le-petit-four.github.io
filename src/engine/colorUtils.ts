/**
 * Resolves colors dynamically for contrast against canvas and surface themes.
 * Maps dark/black colors (#000000) to white (#ffffff) when a dark or OLED theme is active.
 */
export function resolveVisibleColor(color: string, theme?: string): string {
  const isDarkTheme = !theme || theme === 'dark' || theme === 'oled';
  if (isDarkTheme) {
    const lower = color.toLowerCase().trim();
    if (lower === '#000000' || lower === '#000' || lower === 'black' || lower === 'rgb(0, 0, 0)') {
      return '#ffffff';
    }
  }
  return color;
}
