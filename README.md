# Peter Hunt's Personal Website & Manifold Math Scratchpad

Welcome to the source repository for my personal website and mathematical scratchpad, hosted on GitHub Pages at [peter-hunt.github.io](https://peter-hunt.github.io).

This repository is a Single-Page Application (SPA) built with React 19, TypeScript, and Vite. It serves as my personal portfolio and home to **Manifold**, an interactive mathematical scratchpad and grapher.

---

## 🚀 Features

- **Modern & Responsive Design**: Built with Tailwind CSS v4 featuring a dark-mode glassmorphic aesthetic, dynamic gradients, and fluid UI components.
- **Manifold Math Scratchpad**:
  - **Interactive WYSIWYG LaTeX Input**: Powered by [MathLive](https://cortexjs.io/mathlive/) with custom Web Component shadow DOM styling and caret backspace deletion event handling.
  - **Symbolic Parsing & AST Transformation**: Multi-stage parsing pipeline using `@cortex-js/compute-engine` and `mathjs` to process MathJSON into internal `ManifoldNode` ASTs.
  - **Dual-Rendering Engine**:
    - **WebGL-First (GPU)**: Transpiles math ASTs directly into GLSL fragment shaders for smooth, 60 FPS panning and zooming without CPU re-evaluation.
    - **Canvas 2D Fallback (CPU)**: Implements Adaptive Recursive Subdivision for explicit functions and Marching Squares for implicit equations.
  - **Advanced Math Plotting**:
    - Explicit 2D curves ($y = f(x)$, $x = g(y)$) and implicit equations ($f(x, y) = 0$).
    - Singular origin position vectors $[v_x, v_y]$ rendered at 1:1 scale with bracket tip labels `[v_x, v_y]` and origin anchor markers.
    - Vector field visualizations $\vec{V}(x, y) = \langle P(x,y), Q(x,y) \rangle$ with 100% linear average-anchored magnitude scaling ($\bar{M} = 1.0 \cdot vStep$).
    - Per-cell vector controls: Single vs Field, Arrow Length Scale slider, Normalize switch (vector field mode), and Color Mapping mode (Expression Color vs Heatmap).
    - 2x2 matrix linear transformations visualizing spatial shearing, rotation, and scaling.
  - **Scope Resolution**: Real-time evaluation of variable dependencies across formula rows (e.g., $a = 5$, $y = a \cdot \sin(x)$).
  - **Formula Drag-and-Drop**: Interactive block re-ordering using `@dnd-kit`.

---

## 🛠️ Technology Stack

- **Core**: [React 19](https://react.dev/) + [TypeScript](https://www.typescriptlang.org/)
- **Build Infrastructure**: [Vite 8](https://vitejs.dev/) for sub-millisecond HMR and Rollup production builds.
- **Styling**: [Tailwind CSS v4](https://tailwindcss.com/) + [Lucide React Icons](https://lucide.dev/)
- **Routing**: [React Router](https://reactrouter.com/) using `HashRouter` for GitHub Pages static SPA hosting compatibility.
- **Math & Parsing**: `mathlive`, `@cortex-js/compute-engine`, `mathjs`
- **Drag & Drop**: `@dnd-kit/core`, `@dnd-kit/sortable`
- **Code Quality**: [Oxlint](https://oxc.rs/) (Rust-powered linter) + [Vitest](https://vitest.dev/) (Vite-native unit testing runner)

---

## 📚 Documentation Sitemap

Detailed technical architecture and design documents are available in the `docs/` folder:

- **[architecture.md](./docs/architecture.md)**: High-level overview of Manifold system design, React state flow, variable scope resolution, and dual-rendering orchestration.
- **[engine.md](./docs/engine.md)**: In-depth engine mechanics including WebGL GLSL shader compilation, adaptive subdivision, marching squares, vector fields, matrix grid transforms, and asymptote handling heuristics.
- **[linear-algebra-and-vector-fields.md](./docs/linear-algebra-and-vector-fields.md)**: Dedicated technical guide covering constant vectors, singular origin rendering, 2x2 matrix grid transformations, 100% linear average-anchored vector scaling, and per-cell vector controls.
- **[parser.md](./docs/parser.md)**: Math parsing pipeline from raw LaTeX $\rightarrow$ CortexJS MathJSON $\rightarrow$ MathJS AST $\rightarrow$ GLSL float strings, including custom logarithm and error handling.
- **[mathlive-latex.md](./docs/mathlive-latex.md)**: MathLive WYSIWYG editor integration, Web Component shadow DOM CSS injection (`injectShadowBoundsStyles`), placeholder normalization, and caret backspace deletion event handling.
- **[react-vite.md](./docs/react-vite.md)**: Web application tech stack, Vite ESM build architecture, Tailwind CSS v4, and `HashRouter` single-page application routing.
- **[infrastructure-and-tools.md](./docs/infrastructure-and-tools.md)**: Developer infrastructure, Oxlint linting, Vitest test suite, Puppeteer headless scripts, and GitHub Actions CI/CD pipeline.

---

## 💻 Local Development

To run this repository locally:

1. **Clone the repository**:
   ```bash
   git clone https://github.com/peter-hunt/peter-hunt.github.io.git
   cd peter-hunt.github.io
   ```

2. **Install dependencies**:
   ```bash
   npm install
   ```

3. **Start the development server**:
   ```bash
   npm run dev
   ```
   The application will be accessible at `http://localhost:5173`.

4. **Code Quality, Testing & Building**:
   ```bash
   # Run Oxlint (Fast linter)
   npm run lint

   # Run Vitest unit tests
   npm run test

   # Type-check and build production bundle into dist/
   npm run build
   ```

---

## 🌐 Automated Deployment

This project uses **GitHub Actions** for automated continuous deployment (`.github/workflows/deploy.yml`).

Whenever changes are pushed to `main` or `master`, the workflow automatically runs linting, unit tests, compiles the Vite project, and deploys static assets directly to GitHub Pages.

---

## 📌 Roadmap & Future Vision

### Recently Completed Capabilities
- [x] **Constant 2D Vector & Singular Origin Display**: Automatic constant vector detection, singular origin vectors $(0,0) \to (v_x, v_y)$, 1:1 scale, and bracketed tip labels `[v_x, v_y]`.
- [x] **Per-Cell Vector Controls**: Individual cell popovers for Single vs Field, Arrow Length Scale, Per-Cell Normalization (vector field mode), and Color Mapping (Expression Color vs Heatmap).
- [x] **100% Linear Average-Anchored Vector Scaling**: Exact 1:1 magnitude linearity preservation anchored to viewport average magnitude $\bar{M} \implies 1.0 \cdot vStep$.
- [x] **Dynamic Contrast Color Resolution**: Theme-aware `resolveVisibleColor` mapping dark/black colors (`#000000`) to white (`#ffffff`) on dark and OLED themes.
- [x] **WebGL 2x HiDPI Engine Default**: Default `resolutionScale: 2.0` for hardware-accelerated, tack-sharp curve and text rendering.

### 🔧 Core System & Engine Fixes (To-Fixes)
- [ ] **Enhanced Implicit Graphing Solver & Numerical Stability**: Improve Marching Squares contour resolution and GLSL fragment shaders for complex implicit equations ($f(x,y)=0$) to cleanly evaluate transcendental functions and asymptote boundaries (e.g., $y \cdot e^x = e^x$).

### 🚀 Staged Future Roadmap (To-Adds & Feature Expansions)
The roadmap below is prioritized by implementation order, technical dependencies, complexity, and developer velocity impact (building foundational tools first to make subsequent development faster).

#### **Stage 1: Developer Experience & Core Infrastructure** *(Low Difficulty | High Dev Velocity Multiplier)*
- [ ] **Workspace Persistence & Cloud Sharing**: Save and load cell collections via local JSON files, browser session storage autosave, or shareable URL hashes. *(Zero dependencies; drastically accelerates future manual testing and scene sharing).*
- [ ] **Polymorphic Cell Architecture & Rich Text / Markdown Cells**: Refactor the formula list state to support a discriminated union of cell types (`MathCell`, `TextCell`, `TableCell`), allowing rich text notes and Markdown blocks alongside math rows. *(Establishes foundational cell schema required for Data Tables and Geometry tools).*
- [ ] **Angle Modes (Degrees & Radians)**: Global and per-cell angle unit toggles with automatic trigonometric conversions in evaluation and GLSL transpilation. *(Low complexity; establishes per-cell math evaluation context pattern).*

#### **Stage 2: Core Graphing Capabilities & Interactivity** *(Medium Difficulty | High Interactive Utility)*
- [ ] **Interactive Curve Point Tracing & Coordinate Inspection**: Hover and drag along plotted explicit and implicit 2D curves to inspect exact $(x, y)$ coordinate values in real time with canvas tooltip overlays.
- [ ] **Inequalities & Region Shading**: Render shaded region fills for 2D inequalities ($y \le f(x)$, $f(x,y) > 0$) with alpha-blending in GLSL fragment shaders and Canvas 2D fallback.

#### **Stage 3: Advanced Symbolic Engine & Data Tools** *(Medium-Hard Difficulty | High Computational Utility)*
- [ ] **Linear Algebra Operations & Variable Assignment**: Extend variable scope binding to support matrix arithmetic, vector combinations (addition, dot/cross products), and matrix-vector scope assignments ($M = [[a,b],[c,d]]$, $v = M \cdot u$).
- [ ] **Data Tables & Regression Curve Fitting**: Input data tables with multi-optimization best-fit curve fitting (linear, polynomial, exponential) that auto-bind fitted formulas $f(x)$ into the math scope. *(Depends on Stage 1 Polymorphic Cell Architecture).*

#### **Stage 4: Dynamic Canvas Interactivity & Specialized Domains** *(Hard Difficulty | High Visual Power)*
- [ ] **Interactive Objects & Canvas Controls**: Draggable geometric handles and control points on the math canvas that update scope variables in real time. *(Depends on Stage 2 hit-testing and Stage 3 variable bindings).*
- [ ] **Complex Plane Mode & Domain Coloring**: Complex number graphing ($z = x + i y$), domain coloring HSV shaders, and conformal mappings.
- [ ] **Physically Interactive AST Rendering**: Interactive, draggable AST tree node layouts with force-directed physics graph rendering in the visual AST inspector.

#### **Stage 5: Structural Paradigm Expansions** *(Very Hard Difficulty | Large Architectural Scale)*
- [ ] **Geometry & Set Theory Tools**: Interactive Euclidean geometric constructions (points, lines, circles) and set operation solvers. *(Depends on Stage 4 Canvas Controls and Stage 3 Vector Scope).*
- [ ] **3D Surface & Spatial Rendering Engine**: WebGL 3D surface plotting ($z = f(x, y)$), 3D vector fields, and 3D camera navigation.

---

## 📄 License

This project is licensed under the **GNU General Public License v3.0**. See the [LICENSE](./LICENSE) file for full details.
