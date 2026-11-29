# Petit Four

*Small apps, freshly made.*

A tray of small apps by PeterHunt, served at
**[le-petit-four.github.io](https://le-petit-four.github.io)**.

Each app is named after a French pastry:

| App | What it is | Status |
|---|---|---|
| **[Croissant](https://le-petit-four.github.io/croissant)** | A math scratchpad and 2D grapher. | Fresh from the oven |
| **Macaron** | A to-do list, one macaron at a time. | In the oven |

The site used to live at `peter-hunt.github.io`; that address now redirects
here.

---

## Croissant

Type maths as you would write it, and see it drawn.

- **Math input** with [MathLive](https://cortexjs.io/mathlive/): fractions,
  roots, matrices and Greek letters, typed as LaTeX or with the keyboard.
- **Curves:** explicit `y = f(x)` and `x = g(y)`, and implicit equations
  `f(x, y) = 0`. Explicit curves are drawn on a Canvas 2D overlay with adaptive
  subdivision, asymptote breaks and hole markers; implicit curves are drawn by
  a WebGL fragment shader, so panning and zooming stay smooth.
- **Linear algebra:** constant 2D vectors, vector fields `[P(x, y), Q(x, y)]`
  with per-row controls (single or field, arrow length, normalise, heatmap),
  and 2×2 matrices shown as a transformed grid.
- **Notes between rows:** Markdown text cells with inline `$math$` and a live
  preview, and plain-text cells.
- **Arrange freely:** drag rows to reorder, choose templates for new cells, and
  inspect any expression's syntax tree in the AST Explorer, full screen or
  split with the graph.
- **Samples:** start a page from a ready-made example (the Croissant logo,
  curves and asymptotes, implicit curves, a vector field, a matrix
  transform).
- **Algebra CAS view:** step through how one expression is parsed,
  simplified and classified.
- **Calm motion:** rows open and close, curves fade in and out, and panels
  can be reversed mid-way; everything turns off with the system's reduced
  motion setting.
- **Themes:** "Shop window" (light), "Night bakery" (dark) and "Midnight"
  (true black), following the system by default.

Integrals, sums, limits and derivatives are shown but not evaluated, and
nothing is saved between visits yet. See [docs/roadmap.md](./docs/roadmap.md)
for what is planned.

---

## Built with

- [React 19](https://react.dev/), [TypeScript 6](https://www.typescriptlang.org/)
  and [Vite 8](https://vite.dev/)
- [Tailwind CSS 4](https://tailwindcss.com/) and
  [Lucide](https://lucide.dev/) icons
- [React Router](https://reactrouter.com/) with `BrowserRouter`, plus a copy of
  `index.html` per route so GitHub Pages serves each one
- [MathLive](https://cortexjs.io/mathlive/),
  [Cortex Compute Engine](https://cortexjs.io/compute-engine/) and
  [math.js](https://mathjs.org/)
- [dnd-kit](https://dndkit.com/) for drag and drop
- [Oxlint](https://oxc.rs/) and [Vitest](https://vitest.dev/)

---

## Running it locally

```bash
git clone https://github.com/le-petit-four/le-petit-four.github.io.git
cd le-petit-four.github.io
npm install
npm run dev
```

Croissant is then at `http://localhost:5173/croissant`.

Before committing, run all four checks:

```bash
npm run lint     # Oxlint
npx tsc -b       # typecheck
npm test         # Vitest
npm run build    # typecheck + production build into dist/
```

Every push to `main` runs the same checks in GitHub Actions
(`.github/workflows/deploy.yml`) and, if they pass, deploys to GitHub Pages.

---

## Documentation

- **[AGENTS.md](./AGENTS.md):** a short, current map of the code and its
  conventions. Start here.
- **[TODO.md](./TODO.md):** known bugs and maintenance items.
- **[docs/roadmap.md](./docs/roadmap.md):** planned features.
- **[docs/brand.md](./docs/brand.md):** names, colours, type and logos.
- **[docs/architecture.md](./docs/architecture.md):** how Croissant fits
  together.
- **[docs/engine.md](./docs/engine.md):** shader compilation, adaptive
  subdivision, vector fields and asymptotes.
- **[docs/parser.md](./docs/parser.md):** LaTeX to MathJSON to mathjs to
  `ExprNode`.
- **[docs/linear-algebra-and-vector-fields.md](./docs/linear-algebra-and-vector-fields.md):**
  vectors, vector fields and matrix grids.
- **[docs/mathlive-latex.md](./docs/mathlive-latex.md):** the MathLive
  integration.
- **[docs/react-vite.md](./docs/react-vite.md):** the web stack and routing on
  GitHub Pages.
- **[docs/infrastructure-and-tools.md](./docs/infrastructure-and-tools.md):**
  linting, tests and CI.

Parts of `docs/` describe plans rather than what is built; where they disagree
with AGENTS.md, AGENTS.md is right.

---

## License

Copyright © 2026 PeterHunt. Licensed under the
[GNU General Public License v3.0](./LICENSE).
