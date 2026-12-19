import { LOCALES, type Locale } from './locale';

const KEY = 'petit_four_locale';

/** The language the visitor chose in the switcher, if any. Never a guess. */
export function savedLocale(): Locale | undefined {
  try {
    const saved = localStorage.getItem(KEY);
    return LOCALES.find(l => l === saved);
  } catch {
    return undefined;
  }
}

export function saveLocale(locale: Locale): void {
  try {
    localStorage.setItem(KEY, locale);
  } catch {
    // The address still holds the language for this visit.
  }
}
