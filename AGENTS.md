# AGENTS.md

Orientation for AI coding sessions (and new contributors). Read this first,
then the code. It is kept short on purpose: add a line here only for
something the code cannot tell you and that a session would get wrong
without it, and remove lines that stop being true.

## What this is

A static single-page site deployed to GitHub Pages at `le-petit-four.github.io`
(repository `le-petit-four/le-petit-four.github.io`, owned by the
`le-petit-four` GitHub organization). The site is **Petit Four**, a collection
of small apps by PeterHunt. The old `peter-hunt.github.io` address is a
separate repository that only redirects here. It has three routes
(browser routing, no `#`):

- `/` : the Petit Four landing page (`src/site/Landing.tsx`).
- `/croissant` : **Croissant**, an interactive math scratchpad and 2D grapher
  (`src/apps/croissant/`). Most of the code is here. It is lazy-loaded so
  the landing page stays small.
- `/macaron` : **Macaron**, a daily task box and local accomplishment collection
  (`src/apps/macaron/`).

Stack: React 19, TypeScript 6, Vite 8, Tailwind CSS 4, MathLive (math input),
Cortex compute engine (LaTeX to MathJSON), mathjs (numeric evaluation),
dnd-kit (row reordering). No backend. Macaron saves its document in IndexedDB;
`localStorage` holds visual settings and sidebar width.

## Commands

```bash
npm run dev      # dev server, http://localhost:5173/croissant
npm run lint     # oxlint
npx tsc -b       # typecheck (also part of npm run build)
npm test         # vitest, tests/<app>/
npm run build    # typecheck + production build + per-route index.html copies
```

All four checks must pass before a commit. CI
(`.github/workflows/deploy.yml`) runs lint, typecheck and tests, then builds
and deploys, on every push to `main` (also `master`, and on manual dispatch). **A push to
`main` is a production deploy.**

## Layout

The code is split by app. An app never imports from another app or from
`src/site/`; anything two parts need goes in `src/shared/`.

```text
src/
  main.tsx, App.tsx    entry point and routes (each app is a lazy route)
  index.css            theme tokens and global styles, shared by every page
  site/                the Petit Four landing page
  shared/              used by more than one part: logos/, motion/, i18n/,
                       ui/ (header brand, bottom sheet, error boundary), theme.ts, ime.ts
  apps/croissant/      the grapher: CroissantApp.tsx (the page), engine/
                       (no React), components/, hooks/, messages/
  apps/macaron/        daily planning page, model, storage, components and
                       messages/ (its text in each language)
tests/<app>/           tests for each app; tests/shared/ for src/shared/
```

A new app gets `src/apps/<name>/` with its page component, a lazy route in
`src/App.tsx`, an entry in `PAGES` and `PAGE_META`
(`src/shared/i18n/pageMeta.ts`), a tile on the landing page and `tests/<name>/`.

`src/shared/theme.ts` applies the theme before the first render. The theme
is saved inside Croissant's visual settings (the only place to change it);
move it to its own key when another app needs to change it.

## How an expression becomes pixels (Croissant)

Paths in this section are relative to `src/apps/croissant/`.

1. **Input.** `components/MathInput.tsx` wraps a MathLive `<math-field>`.
   Edits are debounced 300 ms (`hooks/flushableDebounce.ts`) and flushed on
   blur, Enter and unmount.
2. **Parse.** `parseExpression` in `engine/evaluator.ts`:
   LaTeX -> MathJSON (Cortex, the single instance in
   `engine/computeEngine.ts`) -> mathjs string
   (`engine/mathjson.ts`) -> mathjs AST -> `ExprNode`
   (`engine/ast.ts`).
3. **Classify.** `transformEquation` in `engine/algebra/simplifier.ts`
   decides the plot type (`explicit-y`, `explicit-x`, `implicit`), extracts
   domain constraints (`algebra/domain.ts`) and, for implicit equations only,
   cancels strictly positive factors. Constraints are read from the LaTeX
   as typed (`parseLatexUncanceled`), since Cortex's canonical form cancels
   (`a/a` is `1`), and all are tested while drawing. `parseExpression` also
   detects 2D vectors, 2x2 matrices and "display only" input (integrals, sums, limits,
   derivatives, determinants, 3D vectors, larger matrices), which is shown but
   not evaluated.
4. **State.** `hooks/useExpressions.ts` holds the cell list. A cell is a
   discriminated union: `MathCellItem | TextCellItem | PlainCellItem`.
5. **Scene.** `buildGraphScene` in `engine/graphScene.ts` turns the cells
   into GLSL snippets, compiled mathjs functions, vectors and matrices, with
   caches so unrelated edits do not recompile the shader.
6. **Draw.** `components/WebGLGraphCanvas.tsx` stacks two canvases:
   - WebGL fragment shader (`engine/glsl-compiler.ts`): grid, axes and
     **implicit curves**, drawn from the residual `F(x, y)` normalized by its
     gradient so line width is uniform. Domain constraints are compiled
     into the residual (`guardResidualGLSL` in `engine/graphScene.ts`).
   - Canvas 2D overlay (`engine/plotters.ts`): **explicit curves**
     (adaptive subdivision, asymptote breaks, hole markers), vector fields,
     matrix-transformed grids, and the hole markers of implicit curves, found
     by `engine/implicitHoles.ts` and cached until the view moves on.

   The view is moved by `hooks/useGraphGestures.ts` (drag, pinch, double tap,
   wheel) with the arithmetic in `engine/graphView.ts`. The graph has
   `touch-action: none`; elsewhere a pinch zooms the page, which stays possible
   for people who need it.

Other pieces: `components/ExpressionRow.tsx` (one sidebar row, any cell
type), `TextCellInput.tsx` (Markdown notes with `$math$`, auto-pairing in
`engine/autoPair.ts`), `PlainCellInput.tsx`, `NewCellPopover.tsx` and
`templateOptions.ts` (templates, which add one cell), `hooks/samples.ts`
with `SamplesPanel.tsx` (whole-page samples; a new page starts with one empty
math cell), `VisualSettingsDrawer.tsx` with
`hooks/useVisualSettings.ts`, and the AST Explorer
(`ASTExplorerPanel.tsx`, `VisualAST.tsx`, `engine/astLayout.ts`). The
header's "Algebra CAS" button opens `AlgebraSandbox.tsx`, which shows how
one expression is parsed and classified.
Below 640 px (`components/pageLayout.ts`) the graph is stacked over the cells:
the sidebar becomes `display: contents` and its parts and the graph are placed
with `order-*`, so a new direct child of the page or the sidebar needs an order
too. Its flyouts (samples, templates, vector options) open as a `Sheet` there.
Rows open and close their height as cells are created and deleted
(`components/cellMotion.ts`); a deleted row stays mounted, inert, until it
has closed (`hooks/useLeavingCells.ts`). Popovers and panels do the same
with `src/shared/motion/usePresence.ts` and the interruptible `pop` transition classes
in `src/index.css` (no animation plugin is installed). Switching the main
view (graph, inspector, Algebra CAS) goes through `switchView`
(`components/viewSwitch.ts`), a view-transition cross-fade. Motion rules are
in `docs/brand.md`.

## Things that are not built

Do not assume these exist, whatever the docs or roadmap say:

- No variable scope across rows. `a = 5` on one row does not define `a` for
  another; a name other than `x`, `y`, `pi`, `e`, `tau` makes the row show
  "Unknown constant a" (`findUnknownSymbols` in `engine/evaluator.ts`).
- No CPU path for implicit curves. Without WebGL they are not drawn.
- No saving or sharing of a Croissant workspace. Reloading resets the cells.
- The Geometry and Sets tabs are placeholders.
- No symbolic calculus. Integrals, sums, limits and derivatives are display
  only.
- No restrictions written by the user (`y = x + 1 {x > 0}`), piecewise
  definitions or inequalities. Only domains the expression itself implies
  are enforced. Hole markers need a single excluded value of `x` or `y`.
- Croissant is not translated. The landing page and Macaron are in English,
  Simplified Chinese (`/zh-cn/`) and French (`/fr/`); under those addresses
  Croissant shows English text, marked `lang="en-US"` on the root element of
  `CroissantApp.tsx` (remove that when translating it). Until `LANGUAGES_OPEN`
  (`src/shared/i18n/locale.ts`) is true, only the dev server offers them.

## Conventions

- **The engine returns codes, not sentences.** An error or note on a cell is
  an `EngineMessage` (`engine/engineMessage.ts`); its wording is in
  `messages/engineMessages.ts`.
- **Interface text is never an identifier.** Views, filters and saved values
  have ids with a label beside them, so labels can be translated. Use
  `plural()` for counts, not `n === 1`, and pass the page's locale to `Intl`.
- **Macaron's text is in `src/apps/macaron/messages/`**, in all three
  languages; `en.ts` sets the shape. Write whole sentences with parameters,
  never joined pieces, and no text in components or `model/`.
- **Enter and Escape may belong to an input method.** In a text field's key
  handler, and in a page-wide one that can run while a field has focus, do
  nothing when `isImeKey(e)` (`src/shared/ime.ts`).
- **One compute engine.** Import `ce` from `src/apps/croissant/engine/computeEngine.ts`.
  Never call `new ComputeEngine()`; a test enforces this.
- **Import MathLive through `src/apps/croissant/engine/mathliveSetup.ts`**, not `'mathlive'`
  directly, so fonts and the shared engine are configured before any field
  exists.
- **A math cell is always in math mode.** MathLive's smart mode and smart
  superscript are off and words become symbols through inline shortcuts
  (`engine/mathFieldOptions.ts`). Editing rules (empty slots, caret,
  Backspace, Delete) are pure planners in `engine/mathEditing.ts`, designed in
  `docs/math-editing.md`; agree changes there with the owner before
  building them, and never rewrite `mf.value` while the user types. `math-field` is `user-select: text` in
  `src/index.css`: MathLive drops every click and drag on a field whose
  computed `user-select` is `none`, so never put an editable field under
  `select-none` without that rule.
- **Classify by the symbols an expression reads, not by sampled values.**
  Use `symbolsOf` and `dependsOn` (`engine/symbols.ts`): `y = xy` is implicit
  because its right side reads `y`, and a vector is constant only if it reads
  neither `x` nor `y`. A sample can agree by accident. One trial evaluation
  in `parseExpression` gives the shape of a value (scalar, vector, matrix)
  and nothing else.
- **Canceling factors is only valid for implicit residuals `F = 0`.** Never
  simplify the right-hand side of `y = f(x)` in a way that changes its value.
- **Use the app's mathjs instance.** Import `parse` and `compile` from
  `src/apps/croissant/engine/mathjsInstance.ts`, not from `'mathjs'`: it
  registers functions mathjs lacks (`sinc`).
- **Do not pass mathjs strings to `ce.parse`.** It parses LaTeX; `x ^ 10`
  would read as `x^1 * 0`.
- **A new function needs both back ends**: the mathjs mapping in
  `mathjson.ts` and the GLSL mapping in `glsl-compiler.ts`. Out of its domain
  the shader version returns `GLSL_UNDEFINED` (see `m_sqrt`, `m_log`), as
  mathjs gives NaN or a complex number there. Neither survives all later
  arithmetic, so its domain also goes in `extractDomainConstraints`
  (`algebra/domain.ts`), with a case in `domainMatrix.test.ts`. A new symbol needs both too:
  `KNOWN_SYMBOLS` in `engine/evaluator.ts` and the symbol case in
  `glsl-compiler.ts`. If Cortex reads
  `\operatorname{name}(x)` as a product, declare the name in
  `computeEngine.ts` (`DECLARED_FUNCTIONS`).
- **Focus is a one-shot request**, made when a cell is created. Do not add a
  standing "is focused" prop that re-focuses on render; that trapped focus
  once already.
- **Keep row callbacks stable.** `ExpressionRow` is memoized; pass callbacks
  that take the cell id rather than new inline closures per render.
- **The router is a data router with one route** (`src/App.tsx`), so a page
  can ask before Back drops unsaved work (`useBlocker`); the pages are still
  chosen by `LocalizedRoutes`. A test of a page that blocks needs
  `createMemoryRouter`, not `MemoryRouter`.
- **A new route** needs adding to `PAGES` and `PAGE_META` in
  `src/shared/i18n/pageMeta.ts`, or a direct visit to it returns HTTP 404.
  Titles come from there too; pages do not set `document.title`.
- **Link inside the site with `localePath(locale, '/macaron')`**, or the link
  drops the language. `useLocation()` inside a route has no language in it, so
  a page keeps its state when the language changes.
- **Macaron's saved document is people's only copy.** A changed or new field
  in `src/apps/macaron/model/day.ts` also needs `isDocument` (`model/validate.ts`),
  and a shape old documents do not have needs a version bump and migration.
- **American spelling**, except `flavour` and the code names built on it:
  it is a field of Macaron's saved document. See `docs/brand.md`.
- **Colors come from theme tokens** in `src/index.css` (Tailwind classes such
  as `bg-surface`, `text-primary`, `text-framboise`), not raw Tailwind palette
  colors. Curve colors are the macaron fillings in
  `src/apps/croissant/engine/colorUtils.ts`, swapped for night tones on dark themes by
  `resolveVisibleColor`. See `docs/brand.md`.
- **Page heights use `dvh`, not `vh` or `h-screen`**, which on phones reach
  under the browser's toolbar. `touch:` styles apply on touch screens; give
  controls `touch:min-h-11` there (44 px). `short:` styles apply on a phone held
  sideways.
- **Cell ids** come from `createCellId()` (`crypto.randomUUID()`), generated
  outside state updaters.
- Engine code under `src/apps/croissant/engine/` stays free of React so it can be unit
  tested directly.

## Tests

`tests/<app>/` runs with Vitest. Model and engine tests are plain Node. Component and hook
tests opt into a DOM with a `// @vitest-environment happy-dom` header (see
`cellFocus.test.tsx`). MathLive does not define its element under test, so UI
behavior inside a math field has to be checked in the browser.

A bug fix needs a regression test. For anything visual (curves, focus, drag),
also check it in the running app; passing tests have missed real UI bugs here.

## Where things are tracked

- `TODO.md` : known bugs and maintenance items. Add to it when you find
  something you are not fixing now.
- `docs/roadmap.md` : topics and rough direction, with earlier choices and
  their reasons. Work out new designs with the owner when picked up.
- `docs/macaron.md` : Macaron's design tenets, current behavior, storage
  rules and earlier choices with their reasons.
- `docs/sync.md` : design for accounts and sync on Supabase; no sync code yet.
- `docs/brand.md` : names (site "Petit Four", grapher "Croissant", to-do app
  "Macaron"), colors, type, motion and marks.
- `docs/math-editing.md` : the editing rules in a math cell and MathLive's
  measured behavior.
- `.agents/` : git-ignored scratch space for task briefs and review notes.
  Nothing there is published; anything worth keeping moves to `TODO.md`.

## Working in this repository

- The repository lives in an iCloud-synced folder. If a tool hangs at 0% CPU,
  files under `node_modules` have probably been evicted; say so rather than
  working around it.
- Commit and push only when asked. Commit messages follow Conventional
  Commits (`feat(scope): ...`, `fix(scope): ...`).
