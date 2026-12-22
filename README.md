# Petit Four

*Small apps, freshly made.*

A tray of small apps by PeterHunt, served at
**[le-petit-four.github.io](https://le-petit-four.github.io)**.

Each app is named after a French pastry:

| App | What it is | Status |
|---|---|---|
| **[Croissant](https://le-petit-four.github.io/croissant)** | A math scratchpad and 2D grapher. | Fresh from the oven |
| **[Macaron](https://le-petit-four.github.io/macaron)** | A daily planning box and accomplishment collection. | First prototype |

The site used to live at `peter-hunt.github.io`; that address now redirects
here.

---

## Croissant

Type math as you would write it, and see it drawn.

- **Math input** with [MathLive](https://cortexjs.io/mathlive/): fractions,
  roots, matrices and Greek letters, typed as LaTeX or with the keyboard.
- **Curves:** explicit `y = f(x)` and `x = g(y)`, and implicit equations
  `f(x, y) = 0`. Explicit curves are drawn on a Canvas 2D overlay with adaptive
  subdivision and asymptote breaks; implicit curves are drawn by a WebGL
  fragment shader, so panning and zooming stay smooth. A curve keeps the
  domain of the equation as written, and an open circle marks a point it
  leaves out, such as `(1, 0)` on `x/y = 1/y`.
- **Linear algebra:** constant 2D vectors, vector fields `[P(x, y), Q(x, y)]`
  with per-row controls (single or field, arrow length, normalize, heatmap),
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

## Macaron

Capture tasks, choose a small daily box, record accomplishments and close the
day into a dated collection. The prototype saves locally in IndexedDB.
See [docs/macaron.md](./docs/macaron.md) for how it behaves and why.

---

## Built with

- [React 19](https://react.dev/), [TypeScript 6](https://www.typescriptlang.org/)
  and [Vite 8](https://vite.dev/)
- [Tailwind CSS 4](https://tailwindcss.com/) and
  [Lucide](https://lucide.dev/) icons
- [React Router](https://reactrouter.com/) with `BrowserRouter`, plus an
  `index.html` per page and language so GitHub Pages serves each one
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

The apps are then at `http://localhost:5173/croissant` and `/macaron`.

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
- **[docs/roadmap.md](./docs/roadmap.md):** where the site is heading, as
  topics, and why earlier choices were made.
- **[docs/brand.md](./docs/brand.md):** names, colors, type, motion and
  logos.
- **[docs/macaron.md](./docs/macaron.md):** Macaron's design tenets, current
  behavior and earlier choices.
- **[docs/math-editing.md](./docs/math-editing.md):** how typing and deleting
  behave in a math cell, and why.

---

## License

Copyright © 2026 PeterHunt. Licensed under the
[GNU General Public License v3.0](./LICENSE).
