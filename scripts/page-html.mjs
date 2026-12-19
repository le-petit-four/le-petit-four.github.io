import { DEFAULT_LOCALE, LANGUAGE_TAGS, LANGUAGES_OPEN, LOCALES, localePath } from '../src/shared/i18n/locale.ts';
import { PAGE_META, SITE_URL } from '../src/shared/i18n/pageMeta.ts';

const escape = (text) => text.replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;');

/** Replaces the one match of `pattern`; a template that changed shape fails the build. */
function replaceOnce(html, pattern, text) {
  if (!pattern.test(html)) throw new Error(`index.html has no match for ${pattern}`);
  return html.replace(pattern, () => text);
}

/** A page's public address. GitHub Pages serves folders with a trailing slash. */
function pageUrl(locale, page) {
  const path = localePath(locale, page);
  return SITE_URL + (path.endsWith('/') ? path : `${path}/`);
}

/** The built index.html as one page in one language: what a crawler or link preview reads. */
export function pageHtml(template, locale, page, open = LANGUAGES_OPEN) {
  const { title, description } = PAGE_META[locale][page];
  const head = [`<link rel="canonical" href="${pageUrl(locale, page)}" />`];
  if (open) {
    for (const l of LOCALES) head.push(`<link rel="alternate" hreflang="${LANGUAGE_TAGS[l]}" href="${pageUrl(l, page)}" />`);
    head.push(`<link rel="alternate" hreflang="x-default" href="${pageUrl(DEFAULT_LOCALE, page)}" />`);
  } else if (locale !== DEFAULT_LOCALE) {
    head.push('<meta name="robots" content="noindex" />');
  }
  let html = replaceOnce(template, /<html lang="[^"]*"/, `<html lang="${LANGUAGE_TAGS[locale]}"`);
  html = replaceOnce(html, /<title>[^<]*<\/title>/, `<title>${escape(title)}</title>`);
  html = replaceOnce(html, /<meta name="description" content="[^"]*" \/>/, `<meta name="description" content="${escape(description)}" />`);
  return replaceOnce(html, /<\/head>/, `  ${head.join('\n    ')}\n  </head>`);
}
