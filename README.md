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
    - Vector field visualizations $\vec{V}(x, y) = \langle P(x,y), Q(x,y) \rangle$ with Signed Distance Field (SDF) arrow rendering.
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

## 📌 Future Roadmap & Architecture Notes

- [ ] **WebGL Context & Render Engine Hook Decoupling**: Decouple WebGL context initialization and shader compilation into isolated custom hooks (`useWebGLContext`, `useGLSLPipeline`). Deferred to subsequent major feature cycles to preserve current render loop stability while allowing independent unit testing of GLSL compilation logic.
- [ ] **Custom Viewport & Grid Density**: Fine-grained user-configurable steps for axis unit lengths and custom grid line multipliers.
- [ ] **Per-Expression Vector Overrides**: Support per-expression vector color mapping (e.g. magnitude heatmap per vector field vs global canvas setting) if multi-vector field rendering is expanded in the future.
- [ ] **Symbolic Evaluation & Interactive Simplification**: Interactive step-by-step evaluation and algebraic simplification pipeline for expression rows.
- [ ] **Editing & Viewing Keyboard Shortcuts**: Customizable shortcut shortcuts for expression editing, math symbol insertion palettes, and visual option toggles.
- [ ] **GLSL Matrix Transpilation**: Transpile 2x2 matrix grid transformations natively into fragment shaders for GPU execution.
- [ ] **Calculus Support**: Symbolic derivative calculations and numeric integration plotting.
- [ ] **Export Capabilities**: High-resolution PNG image export and vector SVG export for rendered formulas and graphs.

---

## 📄 License

This project is licensed under the **GNU General Public License v3.0**. See the [LICENSE](./LICENSE) file for full details.
