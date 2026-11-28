/**
 * The macaron palette (docs/brand.md). Each flavour has a strong filling,
 * used for curves on the light "Shop window" theme; a pale shell, used for
 * tints and drawings; and a brighter "night" tone, used for curves on the
 * dark "Night bakery" and "Midnight" themes (shells are too pale to tell
 * curves apart on chocolate).
 */
export const MACARONS = [
  { name: 'Framboise', filling: '#d6336c', shell: '#f4b6c2', night: '#f27a9c' },
  { name: 'Myrtille', filling: '#3e63c4', shell: '#c5d3f2', night: '#8fa8ee' },
  { name: 'Pistache', filling: '#5e9c3a', shell: '#cfe3b0', night: '#a6d47e' },
  { name: 'Lavande', filling: '#7c5cc4', shell: '#d7ccf0', night: '#b49cf0' },
  { name: 'Chocolat', filling: '#6b3e26', shell: '#cdb2a0', night: '#d9b49a' },
  { name: 'Citron', filling: '#c99a06', shell: '#f7e7a1', night: '#f2d45c' },
] as const;

const NIGHT_BY_FILLING = new Map<string, string>(MACARONS.map((m) => [m.filling, m.night]));

export function isDarkTheme(theme?: string): boolean {
  return theme === 'dark' || theme === 'oled';
}

/**
 * Resolves a cell colour for the active theme. On dark themes a macaron
 * filling becomes its night tone, and black becomes white; anything else is drawn
 * as given. With no theme the light theme is assumed.
 */
export function resolveVisibleColor(color: string, theme?: string): string {
  if (!isDarkTheme(theme)) return color;
  const lower = color.toLowerCase().trim();
  const night = NIGHT_BY_FILLING.get(lower);
  if (night) return night;
  if (lower === '#000000' || lower === '#000' || lower === 'black' || lower === 'rgb(0, 0, 0)') {
    return '#ffffff';
  }
  return color;
}
