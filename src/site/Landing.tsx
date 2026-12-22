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

// A row on phones, so every app is in view at once; a tall tile from `sm` up.
const tileBase =
  'flex items-center gap-4 rounded-2xl px-4 py-4 sm:flex-col sm:gap-3 sm:px-5 sm:py-7 sm:min-h-[230px] sm:text-center transition-colors';
const tileMark = 'flex w-16 shrink-0 justify-center sm:h-[72px] sm:w-auto sm:items-center';
// From `sm` up the text wrapper dissolves into the tile's own column.
const tileText = 'flex min-w-0 flex-col items-start gap-1 sm:contents';
const badge = 'mt-1 sm:mt-auto text-xs font-medium px-2.5 py-1 rounded-md';

export default function Landing() {
  const locale = useLocale();
  const t = siteMessages[locale];
  // The browser's language is only a hint: offer the page, never redirect to
  // it, and only where the address does not name a language itself.
  const offered = locale === DEFAULT_LOCALE && !savedLocale() && (LANGUAGES_OPEN || import.meta.env.DEV) ? preferredLocale(navigator.languages) : undefined;
  return (
    <div className="h-dvh overflow-y-auto bg-background text-text-primary">
      <main className="mx-auto max-w-4xl px-4 sm:px-8 py-8 sm:py-24">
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

        <section aria-label={t.apps} className="mt-8 sm:mt-12 grid grid-cols-1 sm:grid-cols-3 gap-3 sm:gap-4">
          <Link
            to={localePath(locale, '/croissant')}
            className={`${tileBase} bg-surface border border-border hover:border-crust hover:bg-surface-hover focus-visible:outline-2 focus-visible:outline-primary`}
          >
            <div className={tileMark}><CroissantLogo size={72} className="max-sm:-mx-1" /></div>
            <div className={tileText}>
              <AppName name="Croissant" gloss={t.croissant.gloss} />
              <p className="text-sm text-text-secondary">{t.croissant.description}</p>
              <span className={`${badge} bg-accent/15 text-accent`}>{t.croissant.badge}</span>
            </div>
          </Link>

          <Link to={localePath(locale, '/macaron')} className={`${tileBase} bg-surface border border-border hover:border-crust hover:bg-surface-hover focus-visible:outline-2 focus-visible:outline-primary`}>
            <div className={tileMark}><MacaronIcon width={80} className="max-sm:h-auto max-sm:w-16" /></div>
            <div className={tileText}>
              <AppName name="Macaron" gloss={t.macaron.gloss} />
              <p className="text-sm text-text-secondary">{t.macaron.description}</p>
              <span className={`${badge} bg-crust/20 text-primary`}>{t.macaron.badge}</span>
            </div>
          </Link>

          <div className={`${tileBase} sm:justify-center border-2 border-dashed border-border text-text-secondary`}>
            <span className="w-16 shrink-0 text-center text-3xl leading-none sm:w-auto" aria-hidden="true">+</span>
            <h2 className="font-serif text-xl">{t.next}</h2>
          </div>
        </section>

        <footer className="mt-10 sm:mt-16 text-xs text-text-secondary">© {new Date().getFullYear()} PeterHunt</footer>
      </main>
    </div>
  );
}
