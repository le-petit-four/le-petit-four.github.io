# Manifold Development Roadmap & Future TODO Backlog

This document records the development roadmap and abstract feature backlog for future Manifold iterations.

---

## 1. Recently Completed Milestone Accomplishments

- [x] **Constant 2D Vector & Singular Origin Display**: Automatic detection of constant 2D vectors $[v_x, v_y]$, 1:1 scale singular origin vectors, origin anchor dots, and tip coordinate labels.
- [x] **Per-Cell Vector Controls**: Individual cell popovers for Single vs Field, Arrow Length Scale slider, Normalize switch (vector field mode), and Color Mapping mode (Expression Color vs Heatmap).
- [x] **100% Linear Average-Anchored Vector Scaling**: Exact 1:1 magnitude linearity preservation anchored to viewport average magnitude $\bar{M} \implies 1.0 \cdot vStep$.
- [x] **Dynamic Contrast Color Resolution**: Theme-aware `resolveVisibleColor` mapping dark/black colors (`#000000`) to white (`#ffffff`) on dark and OLED themes.
- [x] **Native-Resolution WebGL Canvas**: Renders at 1× device pixels by default, clamped to the GPU's maximum canvas size; 1.5× and 2× remain available in settings.

---

## 2. Prioritized Implementation Stages (Roadmap)

The backlog is organized into **To-Fixes (Core Engine Improvements)** and **5 Sequential Implementation Stages (To-Adds)** ranked by technical dependency, complexity, and developer velocity impact. Building lower-stage infrastructure first accelerates the development of complex future features.

---

### 🔧 Core System & Engine Fixes (To-Fixes)

#### **Enhanced Implicit Graphing Solver & Numerical Stability**
- **Description**: Improve Marching Squares contour resolution and GLSL fragment shaders for complex implicit equations ($f(x,y)=0$) to cleanly evaluate transcendental functions and asymptote boundaries (e.g., $y \cdot e^x = e^x$, $e^{x \cdot y} = e \cdot x$).
- **Difficulty**: Medium-Hard
- **Scale of Change**: Medium (`glsl-compiler.ts`, `plotters.ts`, interval arithmetic / adaptive grid sampling).

---

### 🚀 Staged Roadmap (To-Adds & Feature Expansions)

#### **Stage 1: Developer Experience & Core Infrastructure** *(Low Difficulty | High Velocity Impact)*
1. **Workspace Persistence & Cloud Sharing**
   - **Description**: Save/load cell collections via local JSON files, browser session storage autosave, or shareable URL hashes.
   - **Dependencies**: None.
   - **Scale of Change**: Low (`src/utils/serialization.ts`, React state hooks).
   - **Dev Velocity Rationale**: Enables instant loading and saving of complex test benchmarks during development and visual testing.
2. **Polymorphic Cell Architecture & Rich Text / Markdown Cells**
   - **Description**: Refactor expression list state to a discriminated union (`MathCell`, `TextCell`, `TableCell`), allowing rich text notes and Markdown blocks alongside math rows.
   - **Dependencies**: None.
   - **Scale of Change**: Medium (`ManifoldApp.tsx`, `ExpressionRow.tsx`, `@dnd-kit` item handling).
   - **Dev Velocity Rationale**: Establishes polymorphic cell state schema required for Data Tables and Geometry tools without future refactoring debt.
3. **Angle Modes (Degrees & Radians)**
   - **Description**: Global and per-cell angle unit toggles with automatic trigonometric conversions in evaluation and GLSL transpilation.
   - **Dependencies**: Minimal.
   - **Scale of Change**: Low-Medium (`evaluator.ts`, `glsl-compiler.ts`, popover UI).
   - **Dev Velocity Rationale**: Low complexity; establishes per-cell math evaluation context pattern.

#### **Stage 2: Core Graphing Capabilities & Interactivity** *(Medium Difficulty | High Interactive Utility)*
4. **Interactive Curve Point Tracing & Coordinate Inspection**
   - **Description**: Hover and drag along plotted explicit and implicit 2D curves to inspect exact $(x, y)$ coordinate values in real time with canvas tooltip overlays.
   - **Dependencies**: Stage 1 rendering pipeline.
   - **Scale of Change**: Low-Medium (`WebGLGraphCanvas.tsx` hit-testing overlay, tooltip UI).
5. **Inequalities & Region Shading**
   - **Description**: Shaded area graphing for 2D region inequalities ($y \le f(x)$, $f(x,y) > 0$) using alpha-blended fills in GLSL fragment shaders and Canvas 2D fallback.
   - **Dependencies**: Stage 1 GLSL compiler.
   - **Scale of Change**: Medium (`glsl-compiler.ts`, `plotters.ts`, inequality parser AST nodes).

#### **Stage 3: Advanced Symbolic Engine & Data Tools** *(Medium-Hard Difficulty | High Computational Utility)*
6. **Linear Algebra Operations & Variable Scope Binding**
   - **Description**: Extend scope evaluator to support matrix arithmetic, vector combinations (addition, dot/cross products), and matrix/vector scope variable binding ($M = [[a,b],[c,d]]$, $v = M \cdot u$).
   - **Dependencies**: Evaluator scope resolution.
   - **Scale of Change**: Medium-High (`evaluator.ts`, `@cortex-js/compute-engine` AST transpilation).
7. **Data Tables & Regression Curve Fitting**
   - **Description**: Input data tables with multi-optimization best-fit curve fitting (linear, polynomial, exponential) that auto-bind fitted formulas $f(x)$ into the math scope.
   - **Dependencies**: Stage 1 Polymorphic Cell Architecture (Table cells) & Stage 3 Scope Binding.
   - **Scale of Change**: Medium-High (Table component, Levenberg-Marquardt / polynomial solver).

#### **Stage 4: Dynamic Canvas Interactivity & Specialized Domains** *(Hard Difficulty | High Visual Power)*
8. **Interactive Objects & Canvas Controls**
   - **Description**: Draggable geometric handles and control points on the math canvas that update scope variables in real time.
   - **Dependencies**: Stage 2 Curve Tracing & Stage 3 Variable Scope Binding.
   - **Scale of Change**: High (Interactive canvas overlay layer, bi-directional scope update loop).
9. **Complex Plane Mode & Domain Coloring**
   - **Description**: Complex number graphing ($z = x + i y$), domain coloring HSV shaders, and conformal mappings.
   - **Dependencies**: GLSL shader engine expansion.
   - **Scale of Change**: High (GLSL complex domain coloring shader, complex AST evaluator).
10. **Physically Interactive AST Rendering**
    - **Description**: Interactive, draggable AST tree node layouts with force-directed physics graph rendering in the visual AST inspector.
    - **Dependencies**: Isolated to visual AST UI.
    - **Scale of Change**: Low-Medium (`VisualAST.tsx`, force-directed graph renderer).

#### **Stage 5: Structural Paradigm Expansions** *(Very Hard Difficulty | Large Architectural Scale)*
11. **Geometry & Set Theory Tools**
    - **Description**: Interactive Euclidean geometric constructions (points, lines, circles) and set operation solvers.
    - **Dependencies**: Stage 4 Interactive Canvas Controls & Stage 3 Vector Scope.
    - **Scale of Change**: High (New geometry engine module, intersection solvers).
12. **3D Surface & Spatial Rendering Engine**
    - **Description**: WebGL 3D surface plotting ($z = f(x, y)$), 3D vector fields, and 3D camera navigation.
    - **Dependencies**: WebGL 3D pipeline setup.
    - **Scale of Change**: Very High (New WebGL 3D canvas engine component, 3D viewport state, 3D GLSL transpiler).

