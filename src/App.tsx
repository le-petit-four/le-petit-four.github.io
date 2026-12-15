import { lazy, Suspense } from 'react';
import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import Landing from './site/Landing';

// Each app loads on demand so the landing page stays small (Croissant alone
// pulls in MathLive, mathjs and the Cortex compute engine).
const CroissantApp = lazy(() => import('./apps/croissant/CroissantApp'));
const MacaronApp = lazy(() => import('./apps/macaron/MacaronApp'));

function AppLoading({ name }: { name: string }) {
  return (
    <div className="flex items-center justify-center min-h-screen bg-background text-text-secondary text-sm" role="status">
      Loading {name}…
    </div>
  );
}

function App() {
  return (
    <BrowserRouter>
      <Routes>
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
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </BrowserRouter>
  );
}

export default App;
