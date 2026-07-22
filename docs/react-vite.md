# Web Application Stack: React 19 & Vite Infrastructure

This document details the choices behind using **React 19**, **TypeScript**, and **Vite** for Peter Hunt's personal website and the Manifold interactive math scratchpad.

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
│    Production: Rollup Code-Splitting & Tree-Shaking Output (dist/)          │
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
- **Optimized Production Bundles**: Powered by Rollup and ESBuild, Vite outputs minimal CSS and JS assets to `dist/`.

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
   Formula inputs are stored as array state in `ManifoldApp.tsx`. Updates flow down to `ExpressionRow.tsx` and `WebGLGraphCanvas.tsx`.
2. **Web Component Interop**:
   MathLive operates via the `<math-field>` custom HTML element. React 19 bridges references via `useRef` and attaches native DOM event listeners (`input`, `keydown`).
3. **Fluid Drag & Drop (`@dnd-kit`)**:
   Formula blocks are re-ordered dynamically using `@dnd-kit/core` and `@dnd-kit/sortable`. Pointer sensor collision algorithms provide responsive touch and mouse dragging.

---

## 4. Styling Architecture (Tailwind CSS v4)

The project leverages **Tailwind CSS v4** via the `@tailwindcss/vite` plugin.

- **Dark Mode First**: Engineered with sleek dark aesthetics, subtle glassmorphism (`backdrop-blur-md`), and glowing ambient accents.
- **Dynamic Color Palettes**: Each formula block is assigned a distinct HSL color token (e.g. Cyan `#06b6d4`, Violet `#a855f7`, Rose `#f43f5e`) that synchronizes with canvas graph plot curves.

---

## 5. GitHub Pages Routing Architecture (`HashRouter`)

Static hosting services like GitHub Pages do not provide server-side rewrite rules (e.g. redirecting `/manifold` to `index.html`).

### The Solution: `HashRouter`
Instead of standard HTML5 pushState routing (`BrowserRouter`), the application uses React Router's `HashRouter`:

- **URL Format**: `https://peter-hunt.github.io/#/manifold`
- **Mechanism**: The portion after `#` is handled entirely client-side by JavaScript. Reloading or bookmarking deep pages works cleanly without triggering GitHub Pages 404 HTTP errors.

---

## 6. Related Documentation

- **[architecture.md](file:///Users/peterhunt/Documents/github/peter-hunt.github.io/docs/architecture.md)**: High-level system architecture.
- **[mathlive-latex.md](file:///Users/peterhunt/Documents/github/peter-hunt.github.io/docs/mathlive-latex.md)**: Web Component integration for MathLive.
- **[infrastructure-and-tools.md](file:///Users/peterhunt/Documents/github/peter-hunt.github.io/docs/infrastructure-and-tools.md)**: Oxlint, Vitest, and deployment workflows.
