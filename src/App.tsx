import { lazy, Suspense, useLayoutEffect, useState } from 'react';
import { createBrowserRouter, RouterProvider, Routes, Route, Navigate, useLocation } from 'react-router-dom';
import Landing from './site/Landing';
import { siteMessages } from './site/messages';
import { LocaleContext, useLocale } from './shared/i18n/LocaleContext';
import { LANGUAGE_TAGS, localePath, splitLocalePath } from './shared/i18n/locale';
import { PAGE_META, PAGES } from './shared/i18n/pageMeta';

// Each app loads on demand so the landing page stays small (Croissant alone
// pulls in MathLive, mathjs and the Cortex compute engine).
const CroissantApp = lazy(() => import('./apps/croissant/CroissantApp'));
const MacaronApp = lazy(() => import('./apps/macaron/MacaronApp'));

function AppLoading({ name }: { name: string }) {
  const locale = useLocale();
  return (
    <div className="flex items-center justify-center h-dvh bg-background text-text-secondary text-sm" role="status">
      {siteMessages[locale].loading(name)}
    </div>
  );
}

/**
 * The routes, in the language the address names. `Routes` gets the address
 * without the language, so a page is the same route in every language and
 * keeps its state (a graph is not saved anywhere else) when that changes.
 */
function LocalizedRoutes() {
  const location = useLocation();
  const { locale, path } = splitLocalePath(location.pathname);
  const page = PAGES.find(p => p === path || p === path.replace(/\/$/, '')) ?? '/';

  useLayoutEffect(() => {
    document.documentElement.lang = LANGUAGE_TAGS[locale];
    document.title = PAGE_META[locale][page].title;
  }, [locale, page]);

  return (
    <LocaleContext value={locale}>
      <Routes location={{ ...location, pathname: path }}>
        <Route path="/" element={<Landing />} />
        <Route
          path="/croissant"
          element={
            <Suspense fallback={<AppLoading name="Croissant" />}>
              <CroissantApp />
            </Suspense>
          }
        />
        <Route
          path="/macaron"
          element={
            <Suspense fallback={<AppLoading name="Macaron" />}>
              <MacaronApp />
            </Suspense>
          }
        />
        {/* GitHub Pages serves 404.html (a copy of index.html) for unknown paths. */}
        <Route path="*" element={<Navigate to={localePath(locale, '/')} replace />} />
      </Routes>
    </LocaleContext>
  );
}

/**
 * A data router, which a page needs to ask before the browser's Back drops
 * unsaved work (`useBlocker`). It has one route for every address: the pages
 * are still chosen by `LocalizedRoutes`.
 */
function App() {
  const [router, setRouter] = useState<ReturnType<typeof createBrowserRouter> | null>(null);
  // Made here, not with the module, so it reads the address when the app starts and stops listening when it ends.
  useLayoutEffect(() => {
    const created = createBrowserRouter([{ path: '*', element: <LocalizedRoutes /> }]);
    setRouter(created);
    return () => created.dispose();
  }, []);
  return router && <RouterProvider router={router} />;
}

export default App;
