import { Link, useLocation } from 'react-router-dom';
import { LANGUAGE_TAGS, LANGUAGES_OPEN, LOCALES, localePath, type Locale } from './locale';
import { useLocale } from './LocaleContext';
import { saveLocale } from './savedLocale';

const NAMES: Record<Locale, string> = { en: 'English', 'zh-cn': '简体中文', fr: 'Français' };
const LABELS: Record<Locale, string> = { en: 'Language', 'zh-cn': '语言', fr: 'Langue' };

/** Links to this page in each language, every name in its own language. */
export function LanguageSwitcher() {
  const current = useLocale();
  // App.tsx hands routes a location without the language, so this is the bare page.
  const { pathname, search, hash } = useLocation();
  if (!LANGUAGES_OPEN && !import.meta.env.DEV) return null;
  return (
    <nav aria-label={LABELS[current]}>
      <ul className="-mx-2 flex flex-wrap gap-1 text-sm">
        {LOCALES.map(locale => (
          <li key={locale}>
            <Link
              to={localePath(locale, pathname) + search + hash}
              lang={LANGUAGE_TAGS[locale]}
              hrefLang={LANGUAGE_TAGS[locale]}
              aria-current={locale === current ? 'true' : undefined}
              onClick={() => saveLocale(locale)}
              className={`flex items-center rounded-md px-2 py-1 touch:min-h-11 transition-colors ${locale === current ? 'bg-primary/10 text-primary' : 'text-text-secondary hover:bg-surface-hover hover:text-text-primary'}`}
            >
              {NAMES[locale]}
            </Link>
          </li>
        ))}
      </ul>
    </nav>
  );
}
