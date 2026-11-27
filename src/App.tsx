import { lazy, Suspense } from 'react';
import { HashRouter, Routes, Route } from 'react-router-dom';
import Landing from './pages/Landing';

// The sandbox pulls in MathLive, mathjs and the Cortex compute engine; load it
// on demand so the landing page stays small.
const ManifoldApp = lazy(() => import('./pages/ManifoldApp'));

function SandboxLoading() {
  return (
    <div className="flex items-center justify-center min-h-screen bg-background text-text-secondary text-sm" role="status">
      Loading Manifold…
    </div>
  );
}

function App() {
  return (
    <HashRouter>
      <Routes>
        <Route path="/" element={<Landing />} />
        <Route
          path="/manifold"
          element={
            <Suspense fallback={<SandboxLoading />}>
              <ManifoldApp />
            </Suspense>
          }
        />
      </Routes>
    </HashRouter>
  );
}

export default App;
