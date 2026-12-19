// GitHub Pages has no server-side rewrites, so a request for /croissant would
// 404. After the Vite build, write from index.html:
//   - dist/<route>/index.html for every page in every language, so those URLs
//     return 200 with their own language, title and description;
//   - dist/404.html, so any other path still loads the app (with status 404)
//     and the router can show the right page or redirect home.
// The pages are PAGES in src/shared/i18n/pageMeta.ts. Node runs those
// TypeScript files as they are.
import { copyFileSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { LOCALES, localePath } from '../src/shared/i18n/locale.ts';
import { PAGES } from '../src/shared/i18n/pageMeta.ts';
import { pageHtml } from './page-html.mjs';

const dist = 'dist';
const index = join(dist, 'index.html');
const template = readFileSync(index, 'utf8');

copyFileSync(index, join(dist, '404.html'));
for (const locale of LOCALES) {
  for (const page of PAGES) {
    const folder = join(dist, localePath(locale, page));
    mkdirSync(folder, { recursive: true });
    writeFileSync(join(folder, 'index.html'), pageHtml(template, locale, page));
  }
}
