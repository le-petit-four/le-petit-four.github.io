# Croissant System Architecture

This document provides a high-level architectural overview of **Croissant**, an interactive mathematical scratchpad and grapher and the first app on [Petit Four](../README.md), a collection of small apps.

---

## 1. High-Level System Overview

Croissant is designed as a modular, responsive Single-Page Application (SPA). It bridges interactive LaTeX mathematical input with real-time symbolic evaluation and WebGL/Canvas rendering.

```
┌─────────────────────────────────────────────────────────────────────────────┐
│                            React 19 User Interface                          │
│                                                                             │
│  ┌───────────────────────┐  ┌─────────────────────┐  ┌───────────────────┐  │
│  │ MathLive <math-field> │  │  @dnd-kit Draggable │  │ Visual AST Tree   │  │
│  │  (MathInput.tsx)      │  │   Cell Rows         │  │    Inspector      │  │
│  └───────────┬───────────┘  └──────────┬──────────┘  └───────────────────┘  │
└──────────────┼─────────────────────────┼────────────────────────────────────┘
               │ LaTeX (debounced 300ms) │ Drag / State Updates
               ▼                         ▼
┌─────────────────────────────────────────────────────────────────────────────┐
│             Parsing & AST Transformation (parseExpression)                  │
│                                                                             │
│   LaTeX ──► Cortex ComputeEngine ──► MathJSON ──► mathJSONToMathJS          │
│                                                          │                  │
│                                                          ▼                  │
│                           mathjs string ──► mathjs AST ──► ExprNode     │
└──────────────────────────────┬──────────────────────────────────────────────┘
                               │
                               ▼
┌─────────────────────────────────────────────────────────────────────────────┐
│    Classification (transformEquation; per cell, no shared scope)            │
│                                                                             │
│   explicit-y / explicit-x / implicit, domain constraints, positive-factor   │
│   cancellation (implicit only). parseExpression also flags 2D vectors,      │
│   2x2 matrices and display-only input.                                      │
└──────────────────────────────┬──────────────────────────────────────────────┘
                               │
                               ▼
┌─────────────────────────────────────────────────────────────────────────────┐
│                Scene Building (buildGraphScene, graphScene.ts)              │
└────────────────────┬──────────────────────────────────┬─────────────────────┘
                     ▼                                  ▼
┌───────────────────────────────┐           ┌───────────────────────────────┐
│   WebGL Fragment Shader       │           │    Canvas 2D Overlay          │
│                               │           │                               │
│ - Grid and axes               │           │ - Explicit curves (adaptive   │
│ - Implicit curves F(x,y) = 0  │           │   subdivision, asymptote      │
│   (gradient-normalised width) │           │   breaks, hole markers)       │
│ - Pan/zoom via uniforms       │           │ - Vector fields & vectors     │
│                               │           │ - 2x2 matrix grid transforms  │
└───────────────────────────────┘           └───────────────────────────────┘
```

---

## 2. Component Hierarchy & State Flow

The UI is structured around React 19 functional components utilizing strict TypeScript types:

1. **`App.tsx`**: Top-level router entry point using `BrowserRouter`; GitHub Pages serves a copy of `index.html` for each route (see [react-vite.md](./react-vite.md)). `/` renders `site/Landing.tsx` (its byline links to the `peter-hunt` GitHub profile); `/croissant` lazy-loads `apps/croissant/CroissantApp.tsx` so the landing page stays small.
2. **`CroissantApp.tsx`**: Primary container for the Croissant scratchpad layout. It holds:
   - The cell list (`CellItem = MathCellItem | TextCellItem | PlainCellItem`) from `useExpressions.ts`.
   - Visual settings from `useVisualSettings.ts` (persisted to `localStorage`, as is the sidebar width).
   - UI state: the AST Explorer toggle and layout (`showInspector`, `astLayoutMode`), the Algebra CAS sandbox view (`mainView`, rendering `AlgebraSandbox.tsx`), the settings drawer and per-cell render errors.
   - What fills the main area changes only through `goToView`. The graph is the base page; the Algebra CAS and the full-screen AST Explorer are pages over it, and opening one closes the other. The AST's split layout belongs to the graph page, so it is kept while the CAS is shown. Each change is a view-transition cross-fade (`components/viewSwitch.ts`) in which the graph never moves.
   - Deleted cells leave state at once (the graph drops them), but their rows stay on screen, inert, while they close (`useLeavingCells.ts`, `components/cellMotion.ts`). Popovers and panels stay mounted for their exit the same way (`usePresence.ts`). The motion rules are in [brand.md](./brand.md#motion).
   - The viewport bounds and grid step are not React state here: `WebGLGraphCanvas.tsx` keeps the bounds in refs and derives the grid step from the zoom level on every frame.
3. **`ExpressionRow.tsx`**: Individual draggable cell container. Wrapped in `@dnd-kit/sortable` for fluid drag-and-drop re-ordering. Polymorphically delegates rendering to:
   - **`MathInput.tsx`**: WYSIWYG LaTeX input wrapper around `<math-field>` from MathLive. *See [mathlive-latex.md](./mathlive-latex.md).*
   - **`TextCellInput.tsx`**: Borderless Markdown editor with `JetBrains Mono` typography, floating LaTeX autocompletion popover, Cortex-JS syntax validation, auto-pairing, and toggleable real-time live preview.
   - **`PlainCellInput.tsx`**: Lightweight unformatted text cell for quick descriptions, scratch notes, and logs.
4. **`NewCellPopover.tsx`**: Top toolbar creation menu supporting explicit cell instantiation (`Math`, `Markdown`, `Plain Text`) and mathematical template cards.
5. **`WebGLGraphCanvas.tsx`**: Interactive graph component. Builds the scene with `buildGraphScene`, owns the WebGL context and shader program, uploads uniforms, draws the Canvas 2D overlay, and handles pointer drag, wheel and trackpad-pinch gestures.
6. **`ASTExplorerPanel.tsx`** / **`VisualAST.tsx`**: The AST Explorer, a structural inspector for `ExprNode` expressions (tree layout in `src/apps/croissant/engine/astLayout.ts`), shown full screen or split with the graph. Nodes can be dragged (a node's subtree, hidden children included, moves with it) and collapsed; collapsing or expanding keeps the toggled node where it is and shifts the rest of the tree around it (`offsetsKeepingNodeInPlace`).

---

## 3. Per-Cell Evaluation (No Shared Scope)

Each math cell is parsed and classified on its own. There is **no variable scope across rows**: typing $r = 5$ in one cell does not define $r$ for another, and a cell that uses a name other than $x$, $y$, $\pi$, $e$ or $\tau$ shows "Unknown constant r" on its row (`findUnknownSymbols` in `engine/evaluator.ts`) instead of being drawn. Cross-row variable scope is planned work; see [roadmap.md](./roadmap.md).

### Pipeline (`src/apps/croissant/engine/evaluator.ts`, `src/apps/croissant/engine/algebra/`)
1. **Parsing**: `parseExpression` converts LaTeX to MathJSON with the shared Cortex engine (`src/apps/croissant/engine/computeEngine.ts`), then to a mathjs string (`mathJSONToMathJS` in `src/apps/croissant/engine/mathjson.ts`), a mathjs AST, and finally a `ExprNode` (`convertMathJsToExpr`). Integrals, sums, products, limits, derivatives, determinants, 3D vectors and matrices larger than 2x2 are marked `displayOnly`: shown, not evaluated.
2. **Classification**: `transformEquation` (`src/apps/croissant/engine/algebra/simplifier.ts`) picks the plot type. `y = f(x)` is `explicit-y`, `x = g(y)` is `explicit-x`, any other equation is `implicit` with residual $F = \text{left} - \text{right}$, and a plain expression is plotted as `explicit-y`. Domain constraints (e.g. $x \neq -1$ for a denominator $x + 1$, or a positive logarithm argument) come from `extractDomainConstraints` in `algebra/domain.ts`. Strictly positive factors (such as $e^x$) are cancelled from implicit residuals only.
3. **Vectors & matrices**: `parseExpression` test-evaluates the expression to detect 2D vectors (and whether they are constant) and 2x2 matrices.
4. **State**: `useExpressions.ts` stores the parse result on each math cell.

---

## 4. Dual-Rendering Architecture

`buildGraphScene` (`src/apps/croissant/engine/graphScene.ts`) sorts the visible math cells into implicit curves (compiled to GLSL), explicit curves, vectors and matrices (compiled mathjs functions). It caches parse results and compiled functions so an edit to one cell does not recompile the others. `WebGLGraphCanvas.tsx` then draws two stacked canvases:

### WebGL Fragment Shader (grid, axes, implicit curves)
- Implicit residuals $F(x, y)$ are transpiled into GLSL float expressions via `compileToGLSL` in `src/apps/croissant/engine/glsl-compiler.ts`, and `generateFragmentShader` builds one shader for all of them.
- Each curve is drawn from $|F| / |\nabla F|$, so line width is uniform however steep $F$ is.
- Panning and zooming update uniforms (`u_viewMin`, `u_viewMax`, `u_gridStep`); the shader is only rebuilt when the set of implicit curves changes.
- **Implicit curves are drawn only here.** If WebGL is unavailable, or a curve's shader fails to compile, that curve is not drawn and its row shows an error. A CPU fallback is planned work, not built.

### Canvas 2D Overlay (explicit curves, vectors, matrices)
- Explicit curves are evaluated with compiled mathjs functions on the CPU via `plotExplicitY` / `plotExplicitX` in `src/apps/croissant/engine/plotters.ts`, using **Adaptive Recursive Subdivision**, asymptote breaks and open-circle markers at domain holes.
- Explicit curves fade in and out over 150 ms as they appear and disappear (added, deleted, hidden, or broken while editing); editing a curve that stays valid does not fade it. The bookkeeping is in `src/apps/croissant/engine/curveFades.ts`, and a timer backs up the animation frames so a curve always reaches its final state even where frames are paused. Implicit curves do not fade.
- Vector fields, constant vectors and 2x2 matrix grid transforms (`drawTransformedGrid`) are drawn on the same overlay, which is redrawn on every pan or zoom.
- Without WebGL the overlay also paints the background and axes, so explicit curves, vectors and matrices still draw.

---

## 5. Viewport Coordinate Transformations

The viewport handles coordinate translation between **Screen Pixels** and **Math World Coordinates**.

Given a canvas width $W$, height $H$, and math viewport bounds $[x_{\min}, x_{\max}]$ and $[y_{\min}, y_{\max}]$:

### Screen-to-Math Transformation
$$\begin{aligned}
x_{\text{math}} &= x_{\min} + \frac{x_{\text{screen}}}{W} \cdot (x_{\max} - x_{\min}) \\
y_{\text{math}} &= y_{\max} - \frac{y_{\text{screen}}}{H} \cdot (y_{\max} - y_{\min})
\end{aligned}$$

### Panning Mechanics
Mouse drag deltas $(\Delta x_{\text{screen}}, \Delta y_{\text{screen}})$ map directly to world deltas:
$$\Delta x_{\text{math}} = -\frac{\Delta x_{\text{screen}}}{W} \cdot (x_{\max} - x_{\min}), \quad \Delta y_{\text{math}} = \frac{\Delta y_{\text{screen}}}{H} \cdot (y_{\max} - y_{\min})$$
The updated bounds are passed to the shader uniforms and the Canvas 2D overlay is redrawn.

### Cursor-Anchored Zooming Mechanics
When zooming by scale factor $s$ anchored at math coordinate $(x_c, y_c)$:
$$\begin{aligned}
x_{\min}' &= x_c + (x_{\min} - x_c) \cdot s, \quad &x_{\max}' = x_c + (x_{\max} - x_c) \cdot s \\
y_{\min}' &= y_c + (y_{\min} - y_c) \cdot s, \quad &y_{\max}' = y_c + (y_{\max} - y_c) \cdot s
\end{aligned}$$
This guarantees that the point under the cursor remains stationary on screen during zoom operations.

---

## 6. Related Documentation

- **[engine.md](./engine.md)**: Deep dive into GLSL compilation of implicit curves, vector fields, adaptive subdivision, and asymptote handling.
- **[parser.md](./parser.md)**: Parsing pipeline from LaTeX to MathJSON, mathjs, `ExprNode` and GLSL.
- **[mathlive-latex.md](./mathlive-latex.md)**: MathLive WYSIWYG editor integration and Web Component shadow DOM CSS styling.
- **[math-editing.md](./math-editing.md)**: Editing rules in a math cell (empty slots, caret placement, Backspace and Delete), their decisions and history.
- **[react-vite.md](./react-vite.md)**: Web application tech stack, Vite build architecture, Tailwind CSS v4, and GitHub Pages deployment.
- **[infrastructure-and-tools.md](./infrastructure-and-tools.md)**: Oxlint, Vitest test suite, and CI/CD pipelines.
- **[brand.md](./brand.md)**: Names, colours, type and the motion rules (durations, easing curves, what animates and how).
- **[roadmap.md](./roadmap.md)**: Planned features, including those not built yet (cross-row variable scope, a CPU path for implicit curves).
