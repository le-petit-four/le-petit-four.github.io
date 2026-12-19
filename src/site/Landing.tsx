import { Link } from 'react-router-dom';
import CroissantLogo from '../shared/logos/CroissantLogo';
import MacaronIcon from '../shared/logos/MacaronIcon';
import PetitFourLogo from '../shared/logos/PetitFourLogo';
import { LanguageSwitcher } from '../shared/i18n/LanguageSwitcher';
import { useLocale } from '../shared/i18n/LocaleContext';
import { DEFAULT_LOCALE, LANGUAGES_OPEN, LANGUAGE_TAGS, localePath, preferredLocale, type Locale } from '../shared/i18n/locale';
import { saveLocale, savedLocale } from '../shared/i18n/savedLocale';
import { siteMessages } from './messages';

/** The app's name, with what the word means where readers may not know it. */
function AppName({ name, gloss }: { name: string; gloss?: string }) {
  return (
    <h2 className="font-serif text-2xl">
      <span lang="fr">{name}</span>
      {gloss && <span className="ml-2 text-base text-text-secondary">{gloss}</span>}
    </h2>
  );
}

const OFFERS: Record<Locale, string> = { en: 'View this page in English', 'zh-cn': '查看中文版', fr: 'Voir cette page en français' };

const tileBase =
  'flex flex-col items-center text-center gap-3 rounded-2xl px-5 py-7 min-h-[230px] transition-colors';

export default function Landing() {
  const locale = useLocale();
  const t = siteMessages[locale];
  // The browser's language is only a hint: offer the page, never redirect to
  // it, and only where the address does not name a language itself.
  const offered = locale === DEFAULT_LOCALE && !savedLocale() && (LANGUAGES_OPEN || import.meta.env.DEV) ? preferredLocale(navigator.languages) : undefined;
  return (
    <div className="h-screen overflow-y-auto bg-background text-text-primary">
      <main className="mx-auto max-w-4xl px-4 sm:px-8 py-16 sm:py-24">
        {offered && offered !== locale && (
          <p className="mb-8 text-sm" lang={LANGUAGE_TAGS[offered]}>
            <Link to={localePath(offered, '/')} onClick={() => saveLocale(offered)} className="text-primary underline underline-offset-2">{OFFERS[offered]}</Link>
          </p>
        )}
        <header className="flex flex-wrap items-center gap-4">
          <PetitFourLogo size={52} />
          <div>
            <h1 lang="fr" className="font-serif italic text-5xl sm:text-6xl tracking-tight">Petit Four</h1>
          </div>
          <div className="sm:ml-auto"><LanguageSwitcher /></div>
        </header>
        <p className="mt-5 font-serif text-xl text-text-secondary">{t.tagline}</p>
        <p className="mt-1 text-sm text-text-secondary">
          {t.byline[0]}
          <a
            href="https://github.com/peter-hunt"
            target="_blank"
            rel="noopener noreferrer"
            className="underline underline-offset-2 focus-visible:outline-2 focus-visible:outline-primary rounded-sm"
          >
            PeterHunt
          </a>
          {t.byline[1]}
        </p>

        <section aria-label={t.apps} className="mt-12 grid grid-cols-1 sm:grid-cols-3 gap-4">
          <Link
            to={localePath(locale, '/croissant')}
            className={`${tileBase} bg-surface border border-border hover:border-crust hover:bg-surface-hover focus-visible:outline-2 focus-visible:outline-primary`}
          >
            <CroissantLogo size={72} />
            <AppName name="Croissant" gloss={t.croissant.gloss} />
            <p className="text-sm text-text-secondary">{t.croissant.description}</p>
            <span className="mt-auto text-xs font-medium px-2.5 py-1 rounded-md bg-accent/15 text-accent">{t.croissant.badge}</span>
          </Link>

          <Link to={localePath(locale, '/macaron')} className={`${tileBase} bg-surface border border-border hover:border-crust hover:bg-surface-hover focus-visible:outline-2 focus-visible:outline-primary`}>
            <div className="h-[72px] flex items-center">
              <MacaronIcon width={80} />
            </div>
            <AppName name="Macaron" gloss={t.macaron.gloss} />
            <p className="text-sm text-text-secondary">{t.macaron.description}</p>
            <span className="mt-auto text-xs font-medium px-2.5 py-1 rounded-md bg-crust/20 text-primary">{t.macaron.badge}</span>
          </Link>

          <div className={`${tileBase} justify-center border-2 border-dashed border-border text-text-secondary`}>
            <span className="text-3xl leading-none" aria-hidden="true">+</span>
            <h2 className="font-serif text-xl">{t.next}</h2>
          </div>
        </section>

        <footer className="mt-16 text-xs text-text-secondary">© {new Date().getFullYear()} PeterHunt</footer>
      </main>
    </div>
  );
}
