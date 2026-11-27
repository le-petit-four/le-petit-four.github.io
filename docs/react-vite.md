# Web Application Stack: React 19 & Vite Infrastructure

This document details the choices behind using **React 19**, **TypeScript 6**, and **Vite 8** for Peter Hunt's personal website and the Manifold interactive math scratchpad.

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
- **Optimized Production Bundles**: Vite 8 bundles with Rolldown, writing CSS and JS assets to `dist/`. The `/manifold` route is a separate lazy-loaded chunk (`React.lazy` in `src/App.tsx`), so the landing page does not load MathLive, mathjs or Cortex.
- **Build Command**: `npm run build` runs `tsc -b`, then `vite build`, then copies `dist/index.html` to `dist/404.html`.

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

Manifold relies on React 19 for declarative UI rendering and state synchronization.

### Key Architectural Patterns
1. **Unidirectional State Flow**:
   Cells are held by the `useExpressions` hook (`src/hooks/useExpressions.ts`), used in `ManifoldApp.tsx`. Updates flow down to `ExpressionRow.tsx` and `WebGLGraphCanvas.tsx`. `ExpressionRow` is memoised, so row callbacks take the cell id instead of being new closures per render.
2. **Web Component Interop**:
   MathLive operates via the `<math-field>` custom HTML element. React 19 bridges references via `useRef` and attaches native DOM event listeners (`input`, `keydown`, `blur`).
3. **Fluid Drag & Drop (`@dnd-kit`)**:
   Cells are re-ordered using `@dnd-kit/core` and `@dnd-kit/sortable`, with `PointerSensor` and `KeyboardSensor` and `closestCenter` collision detection.

---

## 4. Styling Architecture (Tailwind CSS v4)

The project leverages **Tailwind CSS v4** via the `@tailwindcss/vite` plugin.

- **Dark Mode First**: Dark is the default theme, with light and OLED themes selectable in Visual Settings (`useVisualSettings.ts`, persisted to `localStorage`). Subtle glassmorphism (`backdrop-blur-md`) on panels.
- **Expression Colors**: New math cells cycle through `GRAPH_COLORS` in `src/hooks/useExpressions.ts` (red `#c74440`, blue `#2d70b3`, green `#388c46`, purple `#6042a6`, black `#000000`, orange `#f19e38`); the same color is used for the row indicator and the plotted curve. `resolveVisibleColor` shows black as white on dark and OLED themes.

---

## 5. GitHub Pages Routing Architecture (`HashRouter`)

Static hosting services like GitHub Pages do not provide server-side rewrite rules (e.g. redirecting `/manifold` to `index.html`).

### The Solution: `HashRouter`
Instead of standard HTML5 pushState routing (`BrowserRouter`), the application uses React Router's `HashRouter`:

- **URL Format**: `https://peter-hunt.github.io/#/manifold`
- **Mechanism**: The portion after `#` is handled entirely client-side by JavaScript. Reloading or bookmarking deep pages works cleanly without triggering GitHub Pages 404 HTTP errors.

---

## 6. Related Documentation

- **[architecture.md](./architecture.md)**: High-level system architecture.
- **[mathlive-latex.md](./mathlive-latex.md)**: Web Component integration for MathLive.
- **[infrastructure-and-tools.md](./infrastructure-and-tools.md)**: Oxlint, Vitest, and deployment workflows.
