// @vitest-environment happy-dom
import { afterEach, expect, it, vi } from 'vitest';
import { act, createElement, useState } from 'react';
import { createRoot, type Root } from 'react-dom/client';

// A stand-in page with state of its own, as an unsaved graph is.
vi.mock('../../src/apps/croissant/CroissantApp', async () => {
  const { LanguageSwitcher } = await import('../../src/shared/i18n/LanguageSwitcher');
  return {
    default: function Page() {
      const [n, setN] = useState(0);
      return createElement('div', null, createElement('button', { onClick: () => setN(n + 1) }, `count ${n}`), createElement(LanguageSwitcher));
    },
  };
});
import App from '../../src/App';

(globalThis as any).IS_REACT_ACT_ENVIRONMENT = true;
let root: Root;
afterEach(() => { act(() => root.unmount()); document.body.innerHTML = ''; });

async function open(path: string) {
  history.replaceState(null, '', path);
  root = createRoot(document.body.appendChild(document.createElement('div')));
  await act(async () => { root.render(createElement(App)); });
}
const follow = (text: string) => act(async () => { [...document.querySelectorAll('a')].find(a => a.textContent === text)!.click(); });

it('changes language in place: new address, title and lang, same page state', async () => {
  await open('/croissant?a=1');
  await vi.waitFor(() => expect(document.querySelector('button')).toBeTruthy());
  act(() => document.querySelector('button')!.click());
  await follow('简体中文');
  expect(location.pathname + location.search).toBe('/zh-cn/croissant?a=1');
  expect(document.documentElement.lang).toBe('zh-CN');
  expect(document.title).toContain('数学绘图');
  expect(document.querySelector('button')!.textContent).toBe('count 1');
});

it('keeps the language in links and for an unknown path', async () => {
  await open('/fr/nowhere');
  expect(location.pathname).toBe('/fr/');
  expect(document.body.textContent).toContain('De petites applis');
  expect([...document.querySelectorAll('section a')].map(a => a.getAttribute('href'))).toEqual(['/fr/croissant', '/fr/macaron']);
});
