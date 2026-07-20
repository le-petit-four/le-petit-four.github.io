import { HashRouter, Routes, Route } from 'react-router-dom';
import Landing from './pages/Landing';
import ManifoldApp from './pages/ManifoldApp';

function App() {
  return (
    <HashRouter>
      <Routes>
        <Route path="/" element={<Landing />} />
        <Route path="/manifold" element={<ManifoldApp />} />
      </Routes>
    </HashRouter>
  );
}

export default App;
