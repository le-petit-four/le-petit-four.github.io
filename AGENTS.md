# AGENTS.md

Orientation for AI coding sessions (and new contributors). Read this first; it
is kept short and current on purpose. Where it disagrees with `docs/`, trust
this file and the code: parts of `docs/` describe plans rather than what is
built (see TODO.md).

## What this is

A static single-page site deployed to GitHub Pages at `le-petit-four.github.io`
(repository `le-petit-four/le-petit-four.github.io`, owned by the
`le-petit-four` GitHub organization). The site is **Petit Four**, a collection
of small apps by PeterHunt. The old `peter-hunt.github.io` address is a
separate repository that only redirects here. It has two routes
(browser routing, no `#`; see `docs/react-vite.md`):

- `/` : the Petit Four landing page (`src/pages/Landing.tsx`).
- `/croissant` : **Croissant**, an interactive math scratchpad and 2D grapher.
  Nearly all the code is here. It is lazy-loaded so the landing page stays
  small.

Stack: React 19, TypeScript 6, Vite 8, Tailwind CSS 4, MathLive (math input),
Cortex compute engine (LaTeX to MathJSON), mathjs (numeric evaluation),
dnd-kit (row reordering). No backend, no persistence beyond `localStorage`
for visual settings and sidebar width.

## Commands

```bash
npm run dev      # dev server, http://localhost:5173/croissant
npm run lint     # oxlint
npx tsc -b       # typecheck (also part of npm run build)
npm test         # vitest, tests/unit/
npm run build    # typecheck + production build + per-route index.html copies
```

All four checks must pass before a commit. CI
(`.github/workflows/deploy.yml`) runs lint, typecheck and tests, then builds
and deploys, on every push to `main`. **A push to `main` is a production
deploy.**

## How an expression becomes pixels

1. **Input.** `src/components/MathInput.tsx` wraps a MathLive `<math-field>`.
   Edits are debounced 300 ms (`src/hooks/flushableDebounce.ts`) and flushed on
   blur, Enter and unmount.
2. **Parse.** `parseExpression` in `src/engine/evaluator.ts`:
   LaTeX -> MathJSON (Cortex, the single instance in
   `src/engine/computeEngine.ts`) -> mathjs string
   (`src/engine/mathjson.ts`) -> mathjs AST -> `ExprNode`
   (`src/engine/ast.ts`).
3. **Classify.** `transformEquation` in `src/engine/algebra/simplifier.ts`
   decides the plot type (`explicit-y`, `explicit-x`, `implicit`), extracts
   domain constraints (`algebra/domain.ts`) and, for implicit equations only,
   cancels strictly positive factors. `parseExpression` also detects 2D
   vectors, 2x2 matrices and "display only" input (integrals, sums, limits,
   derivatives, determinants, 3D vectors, larger matrices), which is shown but
   not evaluated.
4. **State.** `src/hooks/useExpressions.ts` holds the cell list. A cell is a
   discriminated union: `MathCellItem | TextCellItem | PlainCellItem`.
5. **Scene.** `buildGraphScene` in `src/engine/graphScene.ts` turns the cells
   into GLSL snippets, compiled mathjs functions, vectors and matrices, with
   caches so unrelated edits do not recompile the shader.
6. **Draw.** `src/components/WebGLGraphCanvas.tsx` stacks two canvases:
   - WebGL fragment shader (`src/engine/glsl-compiler.ts`): grid, axes and
     **implicit curves**, drawn from the residual `F(x, y)` normalised by its
     gradient so line width is uniform.
   - Canvas 2D overlay (`src/engine/plotters.ts`): **explicit curves**
     (adaptive subdivision, asymptote breaks, hole markers), vector fields and
     matrix-transformed grids.

Other pieces: `src/components/ExpressionRow.tsx` (one sidebar row, any cell
type), `TextCellInput.tsx` (Markdown notes with `$math$`, auto-pairing in
`src/engine/autoPair.ts`), `PlainCellInput.tsx`, `NewCellPopover.tsx` and
`templateOptions.ts` (templates, which add one cell), `src/hooks/samples.ts`
with `SamplesPanel.tsx` (whole-page samples; a new page starts with one empty
math cell), `VisualSettingsDrawer.tsx` with
`src/hooks/useVisualSettings.ts`, and the AST Explorer
(`ASTExplorerPanel.tsx`, `VisualAST.tsx`, `src/engine/astLayout.ts`).

## Things that are not built

Do not assume these exist, whatever the docs or roadmap say:

- No variable scope across rows. `a = 5` on one row does not define `a` for
  another; an unknown symbol simply does not plot.
- No CPU path for implicit curves. Without WebGL they are not drawn.
- No saving or sharing of a workspace. Reloading resets the cells.
- The Geometry and Sets tabs are placeholders.
- No symbolic calculus. Integrals, sums, limits and derivatives are display
  only.

## Conventions

- **One compute engine.** Import `ce` from `src/engine/computeEngine.ts`.
  Never call `new ComputeEngine()`; a test enforces this.
- **Import MathLive through `src/engine/mathliveSetup.ts`**, not `'mathlive'`
  directly, so fonts and the shared engine are configured before any field
  exists.
- **Cancelling factors is only valid for implicit residuals `F = 0`.** Never
  simplify the right-hand side of `y = f(x)` in a way that changes its value.
- **Do not pass mathjs strings to `ce.parse`.** It parses LaTeX; `x ^ 10`
  would read as `x^1 * 0`.
- **A new function needs both back ends**: the mathjs mapping in
  `mathjson.ts` and the GLSL mapping in `glsl-compiler.ts`.
- **Focus is a one-shot request**, made when a cell is created. Do not add a
  standing "is focused" prop that re-focuses on render; that trapped focus
  once already.
- **Keep row callbacks stable.** `ExpressionRow` is memoised; pass callbacks
  that take the cell id rather than new inline closures per render.
- **A new route** needs adding to `ROUTES` in `scripts/spa-routes.mjs` too,
  or a direct visit to it returns HTTP 404.
- **Colours come from theme tokens** in `src/index.css` (Tailwind classes such
  as `bg-surface`, `text-primary`, `text-framboise`), not raw Tailwind palette
  colours. Curve colours are the macaron fillings in
  `src/engine/colorUtils.ts`, swapped for night tones on dark themes by
  `resolveVisibleColor`. See `docs/brand.md`.
- **Cell ids** come from `createCellId()` (`crypto.randomUUID()`), generated
  outside state updaters.
- Engine code under `src/engine/` stays free of React so it can be unit
  tested directly.

## Tests

`tests/unit/`, run by Vitest. Engine tests are plain Node. Component and hook
tests opt into a DOM with a `// @vitest-environment happy-dom` header (see
`cellFocus.test.tsx`). MathLive does not define its element under test, so UI
behaviour inside a math field has to be checked in the browser.

A bug fix needs a regression test. For anything visual (curves, focus, drag),
also check it in the running app; passing tests have missed real UI bugs here.

## Where things are tracked

- `TODO.md` : known bugs and maintenance items. Add to it when you find
  something you are not fixing now.
- `docs/roadmap.md` : planned features.
- `docs/brand.md` : names (site "Petit Four", grapher "Croissant", to-do app
  "Macaron"), colours, type and the order of the rebrand work.
- `docs/` : longer design notes per area. Useful background, partly out of
  date.
- `.agents/` : git-ignored scratch space for task briefs and review notes.
  Nothing there is published; anything worth keeping moves to `TODO.md`.

## Working in this repository

- The repository lives in an iCloud-synced folder. If a tool hangs at 0% CPU,
  files under `node_modules` have probably been evicted; say so rather than
  working around it.
- Commit and push only when asked. Commit messages follow Conventional
  Commits (`feat(scope): ...`, `fix(scope): ...`).
