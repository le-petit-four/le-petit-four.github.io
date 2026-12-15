// GitHub Pages has no server-side rewrites, so a request for /croissant would
// 404. After the Vite build, copy index.html to:
//   - dist/<route>/index.html for every known route, so those URLs return 200;
//   - dist/404.html, so any other path still loads the app (with status 404)
//     and the router can show the right page or redirect home.
// Keep ROUTES in step with the <Route> paths in src/App.tsx.
import { copyFileSync, mkdirSync } from 'node:fs';
import { join } from 'node:path';

const ROUTES = ['croissant', 'macaron'];
const dist = 'dist';
const index = join(dist, 'index.html');

copyFileSync(index, join(dist, '404.html'));
for (const route of ROUTES) {
  mkdirSync(join(dist, route), { recursive: true });
  copyFileSync(index, join(dist, route, 'index.html'));
}
