# Croissant Development Roadmap & Future TODO Backlog

This document records the development roadmap and abstract feature backlog for future Croissant iterations.

---

## 1. Recently Completed Milestone Accomplishments

- [x] **Constant 2D Vector & Singular Origin Display**: Automatic detection of constant 2D vectors $[v_x, v_y]$, 1:1 scale singular origin vectors, origin anchor dots, and tip coordinate labels.
- [x] **Per-Cell Vector Controls**: Individual cell popovers for Single vs Field, Arrow Length Scale slider, Normalize switch (vector field mode), and Color Mapping mode (Expression Color vs Heatmap).
- [x] **100% Linear Average-Anchored Vector Scaling**: Exact 1:1 magnitude linearity preservation anchored to viewport average magnitude $\bar{M} \implies 1.0 \cdot vStep$.
- [x] **Dynamic Contrast Color Resolution**: Theme-aware `resolveVisibleColor` mapping dark/black colors (`#000000`) to white (`#ffffff`) on dark and OLED themes.
- [x] **Native-Resolution WebGL Canvas**: Renders at 1× device pixels by default, clamped to the GPU's maximum canvas size; 1.5× and 2× remain available in settings.
- [x] **Polymorphic Cell Architecture & Rich Text / Markdown Cells**: Cell state is a discriminated union (`MathCellItem | TextCellItem | PlainCellItem`) with Markdown notes (inline `$math$`, live preview) and plain-text cells alongside math rows. Table cells are not built; they are part of Stage 3, Data Tables.
- [x] **Draggable AST Explorer Nodes**: Nodes in the AST Explorer can be dragged, with spring-animated connector lines (`VisualAST.tsx`), on top of a d3-hierarchy tidy-tree layout (`src/apps/croissant/engine/astLayout.ts`).

> Everything below is **planned and not built**, including cross-row variable scope and a CPU path for implicit curves. See [architecture.md](./architecture.md) for what is built.

---

## 2. Prioritized Implementation Stages (Roadmap)

The backlog is organized into **To-Fixes (Core Engine Improvements)** and **5 Sequential Implementation Stages (To-Adds)** ranked by technical dependency, complexity, and developer velocity impact. Building lower-stage infrastructure first accelerates the development of complex future features.

---

### 🔧 Core System & Engine Fixes (To-Fixes)

#### **Enhanced Implicit Graphing Solver & Numerical Stability**
- **Description**: Improve the GLSL fragment shader for complex implicit equations ($f(x,y)=0$) to cleanly evaluate transcendental functions and asymptote boundaries (e.g., $y \cdot e^x = e^x$, $e^{x \cdot y} = e \cdot x$).
- **Difficulty**: Medium-Hard
- **Scale of Change**: Medium (`glsl-compiler.ts`, interval arithmetic / adaptive grid sampling).

#### **CPU Path for Implicit Curves** *(not built)*
- **Description**: Implicit curves are drawn only by the WebGL fragment shader. Without WebGL, or when the driver rejects a curve's shader, the curve is not drawn and its row shows a "Cannot draw" error. Add a CPU plotter (for example Marching Squares on the Canvas 2D overlay, evaluating the residual with compiled mathjs) as a fallback. An earlier Marching Squares plotter was removed, so this starts fresh.
- **Difficulty**: Medium
- **Scale of Change**: Medium (`plotters.ts`, `graphScene.ts`, `WebGLGraphCanvas.tsx`).

---

### 🚀 Staged Roadmap (To-Adds & Feature Expansions)

#### **Stage 1: Developer Experience & Core Infrastructure** *(Low Difficulty | High Velocity Impact)*
1. **Workspace Persistence & Cloud Sharing**
   - **Description**: Save/load cell collections via local JSON files, browser session storage autosave, or shareable URL hashes.
   - **Dependencies**: None.
   - **Scale of Change**: Low (a new serialization module, `useExpressions.ts`).
   - **Dev Velocity Rationale**: Enables instant loading and saving of complex test benchmarks during development and visual testing.
   - **See also**: Site data and accounts (below), which this should be built on rather than beside.
2. **Angle Modes (Degrees & Radians)**
   - **Description**: Global and per-cell angle unit toggles with automatic trigonometric conversions in evaluation and GLSL transpilation.
   - **Dependencies**: Minimal.
   - **Scale of Change**: Low-Medium (`evaluator.ts`, `glsl-compiler.ts`, popover UI).
   - **Dev Velocity Rationale**: Low complexity; establishes per-cell math evaluation context pattern.

#### **Site data and accounts (Petit Four, shared by Croissant and Macaron)** *(not built; idea, needs a decision)*
- **Why**: Croissant needs saved, named graphs (save, load, share, a list to manage them), and Macaron is a to-do list, which is useless if it forgets everything on reload. Both should use one storage layer in `src/shared/` rather than each inventing its own.
- **Stage A, local only (no server):**
  - Store documents in **IndexedDB** (one database per site, a store per app), not cookies: cookies are sent with every request, cap at about 4 kB and need a server to be useful. `localStorage` stays for small settings, as today. Ask for `navigator.storage.persist()` so the browser does not evict the data under storage pressure.
  - A small document API: `list`, `get`, `put`, `remove`, with `id`, `title`, `updatedAt`, a schema `version` and app-specific content. Croissant documents are the cell list (LaTeX and cell settings; parsed state is rebuilt on load).
  - Croissant UI: a graph list (new, rename, duplicate, delete), autosave of the open graph, export and import as JSON. Sharing: the graph in the URL hash, compressed, so links work without a server.
  - No accounts and no tracking, so no cookie banner is needed.
  - **Page-level undo.** Cmd/Ctrl+Z should undo whole-page operations, above all loading a sample over existing cells (today the Samples panel asks first and warns there is no undo). Keep a short history of page snapshots (the same serialised cell list as a saved document) and restore from it; MathLive keeps its own undo inside a field, so the page-level shortcut applies when no field is being edited, or after a field's own history is used up. Build it with the document model so a snapshot, an autosave and a saved graph are the same thing.
- **Stage B, sync and accounts (needs a backend):** GitHub Pages is static, so anything shared between devices needs a hosted service. Options to choose between:
  1. A hosted backend with auth and a database (Supabase, Firebase). Simplest; brings a privacy policy, data deletion and a third party.
  2. Local-first sync: keep IndexedDB as the source of truth and sync changes (for example a CRDT library with a sync server). Works offline, more moving parts.
  3. The user's own storage (a GitHub Gist or a cloud drive via OAuth). No user data held by the site, but OAuth token exchange still needs a tiny proxy.
- **Order**: Stage A before Macaron's first release; Stage B only once someone needs the same data on two devices.
- **Scale of Change**: Medium for Stage A (a storage module, a document list UI, URL sharing); High for Stage B.

#### **Playground: guided visualizations** *(not built)*
- **Description**: A gallery of small interactive demos, each a page of its own (for example `/croissant/playground/taylor`), built on the Croissant canvas: Taylor polynomials converging to `sin x` / `e^x` with a degree slider, Fourier series building a square or sawtooth wave term by term, a discrete Fourier transform of a sampled signal, epicycles, Riemann sums, Newton's method, linear maps acting on the plane (the existing matrix-grid animation). Each demo is preset cells plus one or two sliders and a short note.
- **Dependencies**: The code split into `src/apps/croissant/` (so demos import the canvas, not the whole app); sliders need a parameter, which is the first slice of Cross-Row Variable Scope (Stage 3). Most demos only need explicit curves, which are drawn on the CPU and need no shader work.
- **Scale of Change**: Medium (a demo registry, a slider cell or control, per-demo cell presets; new routes in `scripts/spa-routes.mjs`).

#### **ML / AI demonstrations: a separate module** *(requested 2026-11-29; not built)*
- **Description**: Interactive demonstrations and visualizations of machine-learning ideas, kept apart from the grapher: clustering (k-means stepping through assign and update, DBSCAN), and later linear and logistic regression by gradient descent, decision boundaries of simple classifiers, a small neural network learning a 2D dataset, and dimensionality reduction (PCA). Points can be placed or dragged on the canvas and the algorithm run step by step.
- **Where**: its own app, `src/apps/<name>/` with its own route, `ROUTES` entry, landing tile and `tests/<name>/` (see AGENTS.md), not inside Croissant. Anything it shares with Croissant (a 2D canvas with axes, colours) moves to `src/shared/` first.
- **Dependencies**: Data Tables (Stage 3) for loading points, if datasets are to be typed in rather than placed by hand.
- **Scale of Change**: Medium-High (a new app; the algorithms are small, the canvas and step controls are most of the work).

#### **Stage 2: Core Graphing Capabilities & Interactivity** *(Medium Difficulty | High Interactive Utility)*
3. **Interactive Curve Point Tracing & Coordinate Inspection**
   - **Description**: Hover and drag along plotted explicit and implicit 2D curves to inspect exact $(x, y)$ coordinate values in real time with canvas tooltip overlays.
   - **Dependencies**: Stage 1 rendering pipeline.
   - **Scale of Change**: Low-Medium (`WebGLGraphCanvas.tsx` hit-testing overlay, tooltip UI).
4. **Inequalities & Region Shading**
   - **Description**: Shaded area graphing for 2D region inequalities ($y \le f(x)$, $f(x,y) > 0$) using alpha-blended fills in the GLSL fragment shader and the Canvas 2D overlay.
   - **Dependencies**: Stage 1 GLSL compiler.
   - **Scale of Change**: Medium (`glsl-compiler.ts`, `plotters.ts`, inequality parser AST nodes).

4b. **Conditional / Restricted Graphs** *(requested 2026-11-29; not built)*
   - **Description**: Restrict a curve to a domain or condition, as in `y = x^2 {0 < x < 2}` or `y = sin(x) {x > 0}`, and piecewise definitions built from such pieces. Explicit curves skip samples outside the condition (with end dots at the cut, see the step-function item in TODO.md); implicit curves multiply the residual by a mask in the shader. Shares parsing and GLSL work with Inequalities & Region Shading.
   - **Dependencies**: Stage 1 GLSL compiler; a syntax decision for the condition (braces after the expression, or a `\mid`/`\text{for}` clause).
   - **Scale of Change**: Medium (`mathjson.ts` / `evaluator.ts` for the condition, `plotters.ts`, `glsl-compiler.ts`).

#### **Stage 3: Advanced Symbolic Engine & Data Tools** *(Medium-Hard Difficulty | High Computational Utility)*
5. **Cross-Row Variable Scope** *(not built)*
   - **Description**: Let rows define and use variables across the cell list ($a = 5$, $b = a^2$, $y = b \cdot x$): collect assignments, build a dependency graph, evaluate constants in dependency order, and substitute them before plotting. Today every cell is evaluated on its own, and a cell using any name other than $x$, $y$, $\pi$, $e$, $\tau$ shows "Unknown constant a" (`findUnknownSymbols` in `engine/evaluator.ts`); that check is where bound variables would be let through, and where an "add slider" action could go (TODO.md, constant value dragger). Both back ends need the bound values: the mathjs scope for explicit curves, vectors and matrices, and the GLSL compiler (constants or uniforms) for implicit curves.
   - **Dependencies**: None.
   - **Scale of Change**: Medium-High (`evaluator.ts`, `graphScene.ts`, `glsl-compiler.ts`, `useExpressions.ts`).
6. **Linear Algebra Operations & Matrix/Vector Binding**
   - **Description**: Extend the variable scope to support matrix arithmetic, vector combinations (addition, dot/cross products), and matrix/vector scope variable binding ($M = [[a,b],[c,d]]$, $v = M \cdot u$).
   - **Dependencies**: Stage 3 Cross-Row Variable Scope.
   - **Scale of Change**: Medium-High (`evaluator.ts`, `@cortex-js/compute-engine` AST transpilation).
7. **Data Tables & Regression Curve Fitting** *(requested again 2026-11-29)*
   - **Description**: Table cells plotted as points, with best-fit lines and curves drawn over them. Input data tables with multi-optimization best-fit curve fitting (linear, polynomial, exponential) that auto-bind fitted formulas $f(x)$ into the math scope.
   - **Dependencies**: Table cells (a new cell type on the existing polymorphic cell union) & Stage 3 Cross-Row Variable Scope.
   - **Scale of Change**: Medium-High (Table component, Levenberg-Marquardt / polynomial solver).

#### **Stage 4: Dynamic Canvas Interactivity & Specialized Domains** *(Hard Difficulty | High Visual Power)*
8. **Interactive Objects & Canvas Controls**
   - **Description**: Draggable geometric handles and control points on the math canvas that update scope variables in real time.
   - **Dependencies**: Stage 2 Curve Tracing & Stage 3 Cross-Row Variable Scope.
   - **Scale of Change**: High (Interactive canvas overlay layer, bi-directional scope update loop).
9. **Complex Plane Mode & Domain Coloring**
   - **Description**: Complex number graphing ($z = x + i y$), domain coloring HSV shaders, and conformal mappings.
   - **Dependencies**: GLSL shader engine expansion.
   - **Scale of Change**: High (GLSL complex domain coloring shader, complex AST evaluator).
10. **Physically Interactive AST Rendering**
    - **Description**: Force-directed physics layout for the AST Explorer. (Dragging nodes with spring-animated connectors is built; the layout itself is still a static d3-hierarchy tidy tree.)
    - **Dependencies**: Isolated to visual AST UI.
    - **Scale of Change**: Low-Medium (`VisualAST.tsx`, force-directed graph renderer).

#### **Stage 5: Structural Paradigm Expansions** *(Very Hard Difficulty | Large Architectural Scale)*
11. **Geometry & Set Theory Tools**
    - **Description**: Interactive Euclidean geometric constructions (points, lines, circles) and set operation solvers.
    - **Dependencies**: Stage 4 Interactive Canvas Controls & Stage 3 Matrix/Vector Binding.
    - **Scale of Change**: High (New geometry engine module, intersection solvers).
12. **3D Surface & Spatial Rendering Engine**
    - **Description**: WebGL 3D surface plotting ($z = f(x, y)$), 3D vector fields, and 3D camera navigation.
    - **Dependencies**: WebGL 3D pipeline setup.
    - **Scale of Change**: Very High (New WebGL 3D canvas engine component, 3D viewport state, 3D GLSL transpiler).

