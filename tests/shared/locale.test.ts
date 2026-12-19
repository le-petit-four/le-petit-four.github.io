import { describe, expect, it } from 'vitest';
import { localePath, LOCALES, plural, preferredLocale, splitLocalePath } from '../../src/shared/i18n/locale';
import { PAGES } from '../../src/shared/i18n/pageMeta';
// @ts-expect-error a build script without types
import { pageHtml } from '../../scripts/page-html.mjs';

it('counts as each language does', () => {
  const forms = { one: 'one', other: 'other' };
  expect([0, 1, 2].map((n) => plural('en', n, forms))).toEqual(['other', 'one', 'other']);
  expect([0, 1, 2].map((n) => plural('fr', n, forms))).toEqual(['one', 'one', 'other']);
  expect([0, 1, 2].map((n) => plural('zh-cn', n, forms))).toEqual(['other', 'other', 'other']);
});

describe('addresses', () => {
  it('splits back into the language and page they were made from', () => {
    for (const locale of LOCALES) for (const path of PAGES) {
      expect(splitLocalePath(localePath(locale, path))).toEqual({ locale, path });
    }
  });
  it('reads a language without its slash or in capitals, and nothing else', () => {
    expect(splitLocalePath('/fr')).toEqual({ locale: 'fr', path: '/' });
    expect(splitLocalePath('/zh-CN/macaron/')).toEqual({ locale: 'zh-cn', path: '/macaron/' });
    expect(splitLocalePath('/french')).toEqual({ locale: 'en', path: '/french' });
  });
});

it('offers the first browser language the site has', () => {
  expect(preferredLocale(['zh-CN', 'en'])).toBe('zh-cn');
  expect(preferredLocale(['zh'])).toBe('zh-cn');
  expect(preferredLocale(['de', 'fr-CA', 'en'])).toBe('fr');
  expect(preferredLocale(['zh-TW'])).toBeUndefined();
  // Not a valid tag, though some browsers report it; it used to throw.
  expect(preferredLocale(['en-US@posix', 'fr'])).toBe('fr');
});

describe('page HTML', () => {
  const template = '<html lang="en"><head><title>x</title><meta name="description" content="x" /></head></html>';
  it('keeps a language that is not open out of search engines', () => {
    const html = pageHtml(template, 'fr', '/macaron', false);
    expect(html).toContain('<html lang="fr-FR"');
    expect(html).toContain('noindex');
    expect(html).not.toContain('hreflang');
    expect(pageHtml(template, 'en', '/', false)).not.toContain('noindex');
  });
  it('links every language once they are open', () => {
    const html = pageHtml(template, 'zh-cn', '/macaron', true);
    expect(html).not.toContain('noindex');
    expect(html).toContain('rel="canonical" href="https://le-petit-four.github.io/zh-cn/macaron/"');
    expect(html.match(/hreflang=/g)).toHaveLength(4);
  });
});
