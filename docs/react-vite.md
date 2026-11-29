# Web Application Stack: React 19 & Vite Infrastructure

This document details the choices behind using **React 19**, **TypeScript 6**, and **Vite 8** for Petit Four, a collection of small apps, and its first app, Croissant, an interactive math scratchpad.

---

## 1. Core Framework & Ecosystem

```
┌─────────────────────────────────────────────────────────────────────────────┐
│                           React 19 + TypeScript                             │
│                                                                             │
│   Component Model  │ Declarative UI State  │ Type-Safe Math AST Pipeline    │
└────────────────────┴───────────────────────┴────────────────────────────────┘
                                  │
                                  ▼
┌─────────────────────────────────────────────────────────────────────────────┐
│                            Vite Build System                                │
│                                                                             │
│    Development: Lightning HMR via ESM (No bundle step on save)              │
│    Production: Rolldown Code-Splitting & Tree-Shaking Output (dist/)        │
└─────────────────────────────────────────────────────────────────────────────┘
                                  │
                                  ▼
┌─────────────────────────────────────────────────────────────────────────────┐
│                         Styling & User Experience                           │
│                                                                             │
│    Tailwind CSS v4  │  Lucide React Icons  │  @dnd-kit Drag & Drop          │
└─────────────────────────────────────────────────────────────────────────────┘
```

---

## 2. Why Vite?

Traditional bundlers (like Webpack or Create React App) bundle the entire project before launching the dev server. Vite revolutionizes local development by leveraging **Native ES Modules (ESM)** in modern browsers:

- **Instant Server Cold Start**: Vite serves source files over ESM on demand without pre-bundling.
- **Lightning Hot Module Replacement (HMR)**: Updating a React component re-executes only the edited module in <50ms.
- **Optimized Production Bundles**: Vite 8 bundles with Rolldown, writing CSS and JS assets to `dist/`. The `/croissant` route is a separate lazy-loaded chunk (`React.lazy` in `src/App.tsx`), so the landing page does not load MathLive, mathjs or Cortex.
- **Build Command**: `npm run build` runs `tsc -b`, then `vite build`, then `scripts/spa-routes.mjs`, which copies `dist/index.html` to `dist/404.html` and to `dist/<route>/index.html` for each known route.

### Vite Configuration (`vite.config.ts`)
```typescript
import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';

export default defineConfig({
  plugins: [react(), tailwindcss()],
  base: '/'
});
```

---

## 3. React 19 & Component Architecture

Croissant relies on React 19 for declarative UI rendering and state synchronization.

### Key Architectural Patterns
1. **Unidirectional State Flow**:
   Cells are held by the `useExpressions` hook (`src/apps/croissant/hooks/useExpressions.ts`), used in `CroissantApp.tsx`. Updates flow down to `ExpressionRow.tsx` and `WebGLGraphCanvas.tsx`. `ExpressionRow` is memoised, so row callbacks take the cell id instead of being new closures per render.
2. **Web Component Interop**:
   MathLive operates via the `<math-field>` custom HTML element. React 19 bridges references via `useRef` and attaches native DOM event listeners (`input`, `keydown`, `blur`).
3. **Fluid Drag & Drop (`@dnd-kit`)**:
   Cells are re-ordered using `@dnd-kit/core` and `@dnd-kit/sortable`, with `PointerSensor` and `KeyboardSensor` and `closestCenter` collision detection.

---

## 4. Styling Architecture (Tailwind CSS v4)

The project leverages **Tailwind CSS v4** via the `@tailwindcss/vite` plugin.

- **Themes**: "Shop window" (light, the default) and "Night bakery" (dark), plus "Midnight" (Night bakery on true black), selectable in Visual Settings (`useVisualSettings.ts`, persisted to `localStorage`). With no saved settings the theme follows the system. Colours are tokens in `src/index.css`; see [brand.md](./brand.md).
- **Expression Colors**: New math cells cycle through `GRAPH_COLORS`, the macaron fillings in `src/apps/croissant/engine/colorUtils.ts` (Framboise, Myrtille, Pistache, Lavande, Chocolat, Citron); the same colour is used for the row indicator and the plotted curve. On dark themes `resolveVisibleColor` swaps each filling for its brighter night tone.

---

## 5. GitHub Pages Routing Architecture (`BrowserRouter`)

Static hosting services like GitHub Pages do not provide server-side rewrite rules (e.g. serving `index.html` for `/croissant`).

### The Solution: a copy of `index.html` per route
The application uses React Router's `BrowserRouter`, so URLs have no `#`:

- **URL Format**: `https://le-petit-four.github.io/croissant`
- **Known routes** get their own `dist/<route>/index.html` (a copy of `index.html`), so GitHub Pages serves them with HTTP 200. The list lives in `scripts/spa-routes.mjs` and must match the `<Route>` paths in `src/App.tsx`.
- **Any other path** is served `dist/404.html`, also a copy of `index.html`. The app loads (with HTTP status 404) and the catch-all route redirects to `/`.
- **Assets** use absolute paths (`base: '/'` in `vite.config.ts`), so they load from any depth.

---

## 6. Related Documentation

- **[architecture.md](./architecture.md)**: High-level system architecture.
- **[mathlive-latex.md](./mathlive-latex.md)**: Web Component integration for MathLive.
- **[infrastructure-and-tools.md](./infrastructure-and-tools.md)**: Oxlint, Vitest, and deployment workflows.
