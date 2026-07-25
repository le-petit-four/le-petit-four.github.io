# Manifold System Architecture

This document provides a high-level architectural overview of **Manifold**, an interactive mathematical scratchpad and grapher embedded within [Peter Hunt's personal website](file:///Users/peterhunt/Documents/github/peter-hunt.github.io/README.md).

---

## 1. High-Level System Overview

Manifold is designed as a modular, responsive Single-Page Application (SPA). It bridges interactive LaTeX mathematical input with real-time symbolic evaluation and WebGL/Canvas rendering.

```
┌─────────────────────────────────────────────────────────────────────────────┐
│                            React 19 User Interface                          │
│                                                                             │
│  ┌───────────────────────┐  ┌─────────────────────┐  ┌───────────────────┐  │
│  │ MathLive Web Component│  │  @dnd-kit Draggable │  │ Visual AST Tree   │  │
│  │  (LaTeX Input Engine) │  │   Expression Rows   │  │    Inspector      │  │
│  └───────────┬───────────┘  └──────────┬──────────┘  └───────────────────┘  │
└──────────────┼─────────────────────────┼────────────────────────────────────┘
               │ LaTeX String            │ Drag / State Updates
               ▼                         ▼
┌─────────────────────────────────────────────────────────────────────────────┐
│                      Parsing & AST Transformation Pipeline                  │
│                                                                             │
│   LaTeX ──► CortexJS ComputeEngine ──► MathJSON ──► mathjsonToMathJS        │
│                                                          │                  │
│                                                          ▼                  │
│                                              mathjs AST ──► ManifoldNode    │
└──────────────────────────────┬──────────────────────────────────────────────┘
                               │
                               ▼
┌─────────────────────────────────────────────────────────────────────────────┐
│                       Scope & Dependency Graph Evaluator                    │
│                                                                             │
│   Resolves variable bindings (e.g. a = 5, b = a^2, y = b*x)                 │
│   Classifies expressions: Explicit 2D, Implicit 2D, Vector Fields, Matrices │
└──────────────────────────────┬──────────────────────────────────────────────┘
                               │
         ┌─────────────────────┴─────────────────────┐
         ▼                                           ▼
┌───────────────────────────────┐           ┌───────────────────────────────┐
│     WebGL GPU Pipeline        │           │    Canvas 2D CPU Fallback     │
│                               │           │                               │
│ - GLSL Shader Transpilation   │           │ - Adaptive Recursive Subdiv.  │
│ - Per-Pixel Math Evaluation   │           │ - Marching Squares Implicit   │
│ - 60 FPS Viewport Uniforms    │           │ - Vector Field SDF Arrows     │
│ - Zero-CPU Re-render on Pan   │           │ - 2x2 Matrix Grid Transforms  │
└───────────────────────────────┘           └───────────────────────────────┘
```

---

## 2. Component Hierarchy & State Flow

The UI is structured around React 19 functional components utilizing strict TypeScript types:

1. **`App.tsx`**: Top-level router entry point using `HashRouter` for GitHub Pages compatibility.
2. **`ManifoldApp.tsx`**: Primary container for the Manifold scratchpad layout. It maintains:
   - `expressions`: List of formula blocks containing LaTeX strings, parsed ASTs, color properties, visibility toggles, evaluation errors, and per-cell vector settings (`vectorRenderMode`, `vectorLengthScale`, `vectorColorMode`, `vectorLengthMode`, `vectorNormalize`).
   - `viewport`: Mathematical coordinate boundaries (`xMin`, `xMax`, `yMin`, `yMax`).
   - `gridStep`: Dynamically calculated grid line spacing based on the current zoom level.
   - `astPreview`: Toggle state for inspecting raw AST structures.
3. **`ExpressionRow.tsx`**: Individual draggable mathematical input row. Wrapped in `@dnd-kit/sortable` for fluid drag-and-drop re-ordering. Integrates [MathInput.tsx](file:///Users/peterhunt/Documents/github/peter-hunt.github.io/src/components/MathInput.tsx) and per-cell options popovers for vector field visualization. *See [linear-algebra-and-vector-fields.md](./linear-algebra-and-vector-fields.md).*
4. **`MathInput.tsx`**: React wrapper around the `<math-field>` Web Component from [MathLive](file:///Users/peterhunt/Documents/github/peter-hunt.github.io/docs/mathlive-latex.md).
5. **`WebGLGraphCanvas.tsx`**: High-performance interactive canvas component. Orchestrates WebGL context initialization, GLSL shader compilation, uniform uploads, and mouse drag/wheel gesture handlers.
6. **`VisualAST.tsx`**: Structural inspector tree view for visualizing `ManifoldNode` expressions.

---

## 3. Scope & Variable Dependency Resolution

Expressions in Manifold can reference variables defined in preceding or subsequent rows (e.g., $r = 5$, $y = r \cdot \sin(x)$).

### Resolution Pipeline (`src/engine/evaluator.ts`)
1. **Parsing**: Each mathematical input string is converted into a `ManifoldNode` AST.
2. **Symbol Extraction**: The evaluator scans the AST for assignments (e.g. `AssignmentNode` where `name = 'r'`).
3. **Scope Building**: An evaluation scope map (`Record<string, number | Matrix>`) is constructed.
4. **Substitutions & Evaluation**:
   - Scalar assignments evaluate directly to constants.
   - Dependent expressions evaluate within the current scope before plotting functions consume them.
   - If an expression contains unbound parameters (e.g., $x$ or $y$), it is marked as a candidate for function plotting (explicit, implicit, vector field, or matrix transform).

---

## 4. Dual-Rendering Architecture

To deliver fluid 60 FPS interactions without sacrificing mathematical accuracy for complex functions, Manifold uses a **WebGL-First Dual Pipeline**:

### Primary Pipeline: WebGL GPU Fragment Shader
- Mathematical ASTs are transpiled into standard GLSL float expressions via `src/engine/glsl-compiler.ts`.
- The shader computes mathematical values per pixel in parallel on the GPU.
- Panning and zooming update uniform float variables (`u_viewMin`, `u_viewMax`) sent to the GPU, avoiding CPU math re-evaluation.

### Fallback Pipeline: HTML5 Canvas 2D CPU Engine
- If an expression uses features not supported by the lightweight GLSL transpiler (such as custom matrix operations or dynamic vector field sampling), the engine seamlessly falls back to CPU-bound rendering via `src/engine/plotters.ts`.
- Uses **Adaptive Recursive Subdivision** for continuous explicit functions and **Marching Squares** for implicit curves.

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
The updated bounds are passed to the shader uniforms, producing instant 60 FPS movement.

### Cursor-Anchored Zooming Mechanics
When zooming by scale factor $s$ anchored at math coordinate $(x_c, y_c)$:
$$\begin{aligned}
x_{\min}' &= x_c + (x_{\min} - x_c) \cdot s, \quad &x_{\max}' = x_c + (x_{\max} - x_c) \cdot s \\
y_{\min}' &= y_c + (y_{\min} - y_c) \cdot s, \quad &y_{\max}' = y_c + (y_{\max} - y_c) \cdot s
\end{aligned}$$
This guarantees that the point under the cursor remains stationary on screen during zoom operations.

---

## 6. Related Documentation

- **[engine.md](file:///Users/peterhunt/Documents/github/peter-hunt.github.io/docs/engine.md)**: Deep dive into GLSL compilation, marching squares, vector fields, adaptive subdivision, and asymptote handling.
- **[parser.md](file:///Users/peterhunt/Documents/github/peter-hunt.github.io/docs/parser.md)**: Parsing pipeline from LaTeX to MathJSON, mathjs, and GLSL ASTs.
- **[mathlive-latex.md](file:///Users/peterhunt/Documents/github/peter-hunt.github.io/docs/mathlive-latex.md)**: MathLive WYSIWYG editor integration, Web Component shadow DOM CSS styling, and backspace event handling.
- **[react-vite.md](file:///Users/peterhunt/Documents/github/peter-hunt.github.io/docs/react-vite.md)**: Web application tech stack, Vite build architecture, Tailwind CSS v4, and GitHub Pages deployment.
- **[infrastructure-and-tools.md](file:///Users/peterhunt/Documents/github/peter-hunt.github.io/docs/infrastructure-and-tools.md)**: Oxlint, Vitest test suite, Puppeteer headless scripts, and CI/CD pipelines.
