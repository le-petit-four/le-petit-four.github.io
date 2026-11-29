# TODO

Known bugs and maintenance items, newest first. Feature plans live in
[docs/roadmap.md](docs/roadmap.md); this file is for things that are broken,
unfinished or waiting on a decision.

Add an item as a checkbox with enough detail for someone else (or an agent) to
pick it up: what is wrong, where, and how to see it. Tick it off or delete it
when it is done.

## Next (rebrand, step 3 of docs/brand.md)

- [ ] **Split the code by app.** Move to `src/site/` (landing page, shared
  layout), `src/apps/croissant/` (engine, components, hooks, `CroissantApp`)
  and `src/shared/` (logos, theme helpers). Update import paths, tests,
  `vite.config.ts` chunk rules and the file paths in AGENTS.md and `docs/`.
- [ ] **More samples.** The Samples menu (`src/hooks/samples.ts`) has
  Croissant, curves and asymptotes, implicit curves, a vector field and a
  matrix transform. Candidates: polar-looking curves drawn implicitly, a
  Lissajous-style implicit curve, and the playground demos once sliders
  exist (docs/roadmap.md).

## Bugs

- [ ] **Dots on implicit curves where F has a repeated factor.** In the
  "Implicit curves" sample the heart `((x+6)^2+(y+6)^2-9)^3 = 3(x+6)^2(y+6)^3`
  shows small blobs at `(-9, -6)` and `(-3, -6)`, where the `(y+6)^3` factor
  makes the gradient of F nearly vanish. The width test in the fragment
  shader (`src/engine/glsl-compiler.ts`) divides by that gradient.
- [ ] **`x!=y` without a space parses as "not equal".** Cortex reads `x!=y` as
  `["NotEqual","x","y"]`, so the row fails with "Unsupported MathJSON operator:
  NotEqual". `x! = y` typed through MathLive may hit the same path. Forms such
  as `y!+x=1` work. Probably needs a pre-pass on the LaTeX in
  `parseExpression` (`src/engine/evaluator.ts`).
- [ ] **Odd roots of negative x disagree between the back ends.** `y = \sqrt[3]{x}`
  draws nothing for `x < 0`: `src/engine/mathjson.ts` emits `x ^ (1 / 3)`, which
  mathjs evaluates to a complex number. The shader treats odd roots as
  sign-preserving (`src/engine/glsl-compiler.ts`), so the implicit form does
  draw. Use `nthRoot` on the mathjs side.
- [ ] **Operators Cortex emits that have no mapping:** `Binomial` (`\binom`),
  `Factorial2` (`x!!`), `Sinc`. Each needs both back ends.
- [ ] **`\operatorname{erf}(x)` and `\operatorname{arccot}(x)` are read as
  products** (`["Multiply","erf","x"]`), so they error or silently do not plot.
  The `Arccot` case in `mathjson.ts` is unreachable from typed input.
- [ ] **Out-of-domain input differs between back ends.** The shader calls
  built-in `sqrt`/`log` directly (undefined for negative input in GLSL, NaN on
  most GPUs) while `mpow` and the inverse hyperbolics return the
  `GLSL_UNDEFINED` sentinel. `mod(x, 0)` is `x` in mathjs and NaN in the shader.
- [ ] **Implicit curves through gamma show faint streaks along the poles.**
  Enter `y!+x=1`: thin grey horizontal lines appear at `y = -1, -2, -3, ...`.
  The pole test in the fragment shader does not fully reject those pixels.
- [ ] **Keys typed straight after creating a cell are lost.** Click the ghost
  row and type immediately: the new math field takes focus about 200 ms after
  the click, and keystrokes before that go nowhere. Not checked whether this
  predates the sidebar rework. See the one-shot focus request in
  `src/components/MathInput.tsx` / `ExpressionRow.tsx`.

## Croissant editing and layout (reported 2026-11-28)

- [ ] **Shift+Left from the right of a block enters it.** With the caret
  right of a fraction, root, matrix or bounded `\int`, Shift+Left should
  select the whole block first, as one unit. Needs a capture-phase handler
  like the Backspace one in `MathInput.tsx`, built on the atom facts in
  `src/engine/bigOperatorBackspace.ts`.
- [ ] **Backspace deletes a bounded operator in one step.** Make it two-step:
  the first Backspace selects the whole operator with its bounds (so the user
  sees what will go), the second deletes it (`bigOperatorBackspace.ts`).
- [ ] **Theme changes fade out of step.** `body` fades colours over 200 ms,
  other elements use their own `transition-colors` timings, and the graph
  canvas switches at once. Wrap the theme change in
  `document.startViewTransition` (fallback: instant) so the whole page
  cross-fades together (`useVisualSettings.ts`).
- [ ] **Fonts.** Inter is named in `--font-sans` but never loaded, so UI text
  is the system font. Use Fraunces (the "Petit Four" face) for headings, app
  and panel titles and empty states in Croissant; keep a plain sans for
  controls and JetBrains Mono / MathLive's fonts for maths and numbers.
  Decide whether to load Inter or drop it from the stack.
- [ ] **Mobile layout.** `CroissantApp.tsx` has no breakpoints: the resizable
  sidebar and graph sit side by side at any width. Plan: below `md`, stack
  graph over cells (or a Cells/Graph toggle), full-width keyboard, larger
  touch targets for the colour dot and drag handle, and pinch-zoom/pan on the
  canvas.
- [ ] **Alternative Croissant marks.** The ridge lines are now clipped to the
  lune (`src/components/CroissantLogo.tsx`). Still to do: draw a few
  alternatives (ridge count and angle, line-art only, filled without
  outline) side by side and pick one.

## UI polish

- [ ] **Narrow sidebar leftovers.** At the 320 px minimum width the header's
  "Algebra CAS" button wraps to two lines, and long template card titles
  ("3D Vector" next to its "Display only" badge) wrap in the Templates flyout.

## Maintenance

- [ ] **Vendor chunks are still over 500 kB.** The sandbox is now split
  (`vite.config.ts`, `codeSplitting.groups`): app 232 kB, mathjs 649 kB,
  MathLive 799 kB, compute engine 1.73 MB. Each library ships as one
  pre-minified file, so Vite's warning stays until they are loaded on demand
  (for example, the compute engine only when a cell is first parsed).
- [ ] **`@types/node` is `^24` but CI and local development run Node 26.**
- [ ] **AGENTS.md is slightly off.** An unknown symbol in an *implicit*
  equation shows a per-row "Cannot draw on the GPU" error rather than silently
  not plotting; the workflow also deploys on `master` and manual dispatch; and
  the `AlgebraSandbox.tsx` "Algebra CAS" view is not mentioned.

## Known limitations

- **Factorial and gamma lose the curve below about `x = -6`.** `y = x!` draws
  correctly near the origin, then turns invisible or glitchy further left.
  Between the poles the true values shrink towards zero (about `1/|x|!`) while
  the spikes at each negative integer narrow, so the sampled curve falls below
  what the plotter and float precision can resolve. Desmos shows the same
  behaviour. Accepted for now; a fix would need pole-aware sampling in
  `src/engine/plotters.ts` and, for implicit curves, more than float32 in the
  shader gamma (`GLSL_GAMMA_SOURCE` in `src/engine/glsl-compiler.ts`).

## Display-only math

Integrals, derivatives, limits, sums, determinants, 3D vectors and matrices
larger than 2×2 are shown in a cell with a "Display only" note but are not
evaluated or drawn. Supporting them is roadmap work.
