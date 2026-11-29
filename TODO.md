# TODO

Known bugs and maintenance items, newest first. Feature plans live in
[docs/roadmap.md](docs/roadmap.md); this file is for things that are broken,
unfinished or waiting on a decision.

Add an item as a checkbox with enough detail for someone else (or an agent) to
pick it up: what is wrong, where, and how to see it. Tick it off or delete it
when it is done.

## Next

- [ ] **More samples.** The Samples menu (`src/apps/croissant/hooks/samples.ts`) has
  Croissant, curves and asymptotes, implicit curves, a vector field and a
  matrix transform. Candidates: polar-looking curves drawn implicitly, a
  Lissajous-style implicit curve, and the playground demos once sliders
  exist (docs/roadmap.md).

## Bugs

- [ ] **Shift+Right does not mirror Shift+Left.** Shift+Left from just right
  of a fraction, root, matrix or bounded `\int` now selects the block as one
  unit (`planShiftLeft` in `src/apps/croissant/engine/bigOperatorBackspace.ts`).
  Shift+Right from just left of a block still enters it.

## Croissant editing and layout (reported 2026-11-28)

- [ ] **Backspace leaves an empty exponent box.** Type `x^3`, leave the
  exponent (caret right of the whole `x^3`) and press Backspace: the `3` goes
  but an empty `x^{\placeholder{}}` box stays. It should go straight to `x`.
  Handle it with the other MathLive editing rules: a capture-phase handler in
  `src/apps/croissant/components/MathInput.tsx`, planned from atom facts as in
  `src/apps/croissant/engine/bigOperatorBackspace.ts`. Note that
  `normalizeLatexPlaceholders` in `MathInput.tsx` puts `\placeholder{}` back
  into any empty `^{}` on input, which may be what keeps the box alive.
- [ ] **Mobile layout.** `CroissantApp.tsx` has no breakpoints: the resizable
  sidebar and graph sit side by side at any width. Plan: below `md`, stack
  graph over cells (or a Cells/Graph toggle), full-width keyboard, larger
  touch targets for the colour dot and drag handle, and pinch-zoom/pan on the
  canvas.
- [ ] **Alternative Croissant marks.** The ridge lines are now clipped to the
  lune (`src/shared/logos/CroissantLogo.tsx`). Still to do: draw a few
  alternatives (ridge count and angle, line-art only, filled without
  outline) side by side and pick one.

## Maintenance

- [ ] **Vendor chunks are still over 500 kB.** The sandbox is now split
  (`vite.config.ts`, `codeSplitting.groups`): app 232 kB, mathjs 649 kB,
  MathLive 799 kB, compute engine 1.73 MB. Each library ships as one
  pre-minified file, so Vite's warning stays until they are loaded on demand
  (for example, the compute engine only when a cell is first parsed).
- [ ] **`@types/node` is `^24` but CI and local development run Node 26.**

## Known limitations

- **Factorial and gamma lose the curve below about `x = -6`.** `y = x!` draws
  correctly near the origin, then turns invisible or glitchy further left.
  Between the poles the true values shrink towards zero (about `1/|x|!`) while
  the spikes at each negative integer narrow, so the sampled curve falls below
  what the plotter and float precision can resolve. Desmos shows the same
  behaviour. Accepted for now; a fix would need pole-aware sampling in
  `src/apps/croissant/engine/plotters.ts` and, for implicit curves, more than float32 in the
  shader gamma (`GLSL_GAMMA_SOURCE` in `src/apps/croissant/engine/glsl-compiler.ts`).

## Display-only math

Integrals, derivatives, limits, sums, determinants, 3D vectors and matrices
larger than 2×2 are shown in a cell with a "Display only" note but are not
evaluated or drawn. Supporting them is roadmap work.
