/** The site's languages, named as they appear in the URL. English has no prefix. */
export const LOCALES = ['en', 'zh-cn', 'fr'] as const;
export type Locale = typeof LOCALES[number];
export const DEFAULT_LOCALE: Locale = 'en';

/** BCP 47 tags, for `lang` and for `Intl`. Interface English is American. */
export const LANGUAGE_TAGS: Record<Locale, string> = { en: 'en-US', 'zh-cn': 'zh-CN', fr: 'fr-FR' };

/**
 * The form of a counted phrase. Do not write `n === 1`: French also counts 0
 * as singular, and Chinese has one form only.
 */
export function plural(locale: Locale, n: number, forms: { one?: string; other: string }): string {
  const category = new Intl.PluralRules(LANGUAGE_TAGS[locale]).select(n);
  return category === 'one' && forms.one !== undefined ? forms.one : forms.other;
}

/**
 * Whether visitors are offered the other languages. While false, their pages
 * exist but are unlisted (no switcher, no redirect, hidden from search
 * engines); the dev server offers them anyway. Turn it on once a fluent
 * reader has reviewed each language.
 */
export const LANGUAGES_OPEN = false;

/** The language an address names and the path without it: `/fr/macaron` is French `/macaron`. */
export function splitLocalePath(pathname: string): { locale: Locale; path: string } {
  const [, first, rest = ''] = /^\/([^/]*)(.*)$/.exec(pathname) ?? [];
  const locale = LOCALES.find(l => l !== DEFAULT_LOCALE && l === first?.toLowerCase());
  return locale ? { locale, path: rest || '/' } : { locale: DEFAULT_LOCALE, path: pathname };
}

/** The address of a page (`/`, `/macaron`) in a language. */
export const localePath = (locale: Locale, path: string) => locale === DEFAULT_LOCALE ? path : `/${locale}${path}`;

/** The first of the browser's languages that the site has, if any. */
export function preferredLocale(languages: readonly string[]): Locale | undefined {
  for (const tag of languages) {
    let parsed: Intl.Locale;
    try {
      parsed = new Intl.Locale(tag).maximize();
    } catch {
      continue; // Some systems report tags that are not valid, such as `en-US@posix`.
    }
    const { language, script } = parsed;
    // Someone who reads Traditional Chinese is not offered the Simplified pages.
    if (language === 'zh' && script === 'Hans') return 'zh-cn';
    if (language === 'en' || language === 'fr') return language;
  }
  return undefined;
}
