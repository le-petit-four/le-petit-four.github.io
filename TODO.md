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
- [ ] **The keyboard covers the bottom-left icons (reported 2026-11-29).**
  With the math keyboard open, the buttons at the bottom left of the
  sidebar cannot be reached. They should stay usable: either the keyboard
  leaves room for them (sits beside or above them, or the sidebar's bottom
  bar moves above it) or the keyboard is redesigned a bit, for example
  narrower or docked under the graph rather than across the whole window.
  Decide together with the keyboard animation item under "Motion polish".
- [ ] **Mobile layout.** `CroissantApp.tsx` has no breakpoints: the resizable
  sidebar and graph sit side by side at any width. Plan: below `md`, stack
  graph over cells (or a Cells/Graph toggle), full-width keyboard, larger
  touch targets for the colour dot and drag handle, and pinch-zoom/pan on the
  canvas.
- [ ] **Croissant sample and the new mark.** The Croissant mark is now the
  tiled crescent (`src/shared/logos/CroissantLogo.tsx`), but the "Croissant"
  sample (`hooks/samples.ts`) still draws the old lune from two circles.
  Either keep it as a lune sample or add one that lays the five bands along
  their curve.

## Motion polish (reviewed 2026-11-28)

Principles in [docs/brand.md](docs/brand.md#motion). Done: cell enter and
exit with the ghost row gliding, `animate-in` entrances and interruptible
`pop` transitions for popovers and panels (`src/index.css`,
`hooks/usePresence.ts`), staggered sample loading, explicit-curve fades
(`engine/curveFades.ts`), main-view cross-fades (`components/viewSwitch.ts`), the visibility dot, row notes, and the keyboard close tab
sitting on the keyboard's edge.

- [ ] **Implicit curves still appear and vanish at once.** They are drawn by
  the shader; a fade needs a per-curve alpha uniform in
  `engine/glsl-compiler.ts` and a frame loop like the overlay's.
- [ ] **Loading a sample drops the old cells at once.** The new ones stagger
  in; the old ones could fade out first (or cross-fade the list with a view
  transition, as the theme switch does).
- [ ] **Row notes push the row taller in one frame.** They fade in, but the
  height jump below them is not animated. `cellMotion.ts` could open them
  the same way it opens rows if it bothers anyone.
- [ ] **The inspector's split resizes the graph at once.** The incoming view
  fades in; animating the split height would resize the WebGL canvas every
  frame, so it was left out.
- [ ] **Fades must not depend on animation frames alone.** Frames are
  paused in background tabs and starved in some embedded browsers. Curve
  fades (`createFadeScheduler`) and row exits (`animateCellOut`) now have
  timer backstops; anything new that waits for a frame or a `finish` event
  to reach its end state needs one too.
- [ ] **The keyboard close tab is white on MathLive's grey keyboard.** It now
  sits exactly on the keyboard's top edge with a matching shadow, but the
  colours still differ. Theming the keyboard with the app's tokens
  (`--keyboard-*` variables in `src/index.css`) would make it one piece.
- [ ] **Breaking a curve mid-edit: fade or not?** Typing `y=x` then `y=x+`
  makes the cell invalid. The colour dot fades to its dashed "no curve" look,
  and the curve now fades out over 150 ms too (`curveFades.ts`). Before the
  fade timer fix the curve appeared not to fade at all, and that looked fine:
  if an instant change reads better while typing, tell apart "invalid while
  editing" (instant) from "hidden or deleted" (fade) in `stepCurveFades`.
- [ ] **Backspace in an empty first cell does nothing.** It used to delete
  the cell and pull every row below it up under the caret, which felt like
  the page jumping (`planEmptyCellBackspace` in
  `src/apps/croissant/hooks/emptyCellBackspace.ts`). The delete button still
  removes it. Ideas if it needs revisiting: delete it but keep the caret in
  place (focus the row that moves up without scrolling), or animate the rows
  up more slowly in that one case.
- [ ] **The vector side tag's motion is inconsistent.** It is remounted when
  it switches between the chevron and the labelled form, so moving the
  pointer quickly in and out of a row replays the 150 ms slide each time,
  and collapsing back to the bare `>` still slides rightward, as if it were
  opening. Wanted (2026-11-29): one element where the `>` itself moves right
  to reveal the word "vector" and moves back left to hide it, or another
  design whose open and close read as the same motion in reverse.
- [ ] **The math keyboard has no animation (reported 2026-11-29).** The
  MathLive virtual keyboard appears and disappears at once, and the order
  in which it and the hanging "close keyboard" tab appear and leave looks
  odd (the tab is not in step with the keyboard). Give the keyboard an
  enter and exit, and move the tab with it as one piece. Related: the
  keyboard theming item below, and the keyboard layout item under
  "Croissant editing and layout".
- [ ] **Browsers without `@starting-style`** (Safari before 17.5, Firefox
  before 129) show `pop` panels without an entrance; exits still animate.
- [ ] **Check in a visible browser.** The built-in browser pane throttles
  animations while hidden, so timings measured there are unreliable; check
  new motion with the pane shown or in a normal browser tab.

## Maintenance

- [ ] **Vendor chunks are still over 500 kB.** The sandbox is now split
  (`vite.config.ts`, `codeSplitting.groups`): app 232 kB, mathjs 649 kB,
  MathLive 799 kB, compute engine 1.73 MB. Each library ships as one
  pre-minified file, so Vite's warning stays until they are loaded on demand
  (for example, the compute engine only when a cell is first parsed).
- [ ] **`@types/node` is `^24` but CI and local development run Node 26.**

- [ ] **Main-area views: one page over the graph at a time, for now.** The
  Algebra CAS and the full-screen AST Explorer are pages over the graph, and
  opening one closes the other (`goToView`, `toggleAlgebraCas` and
  `toggleAstExplorer` in `src/apps/croissant/CroissantApp.tsx`), so closing
  either returns to the graph. The AST's split layout is part of the graph
  page: it is kept while the CAS is shown and is back with the graph. Design questions for later: should the two buttons look like one
  segmented "Graph / AST / CAS" switch, should the AST's split layout be
  allowed beside the CAS, and should the CAS button move next to the AST
  button in the bottom bar instead of the header.
- [ ] **Removable discontinuities and step functions (later; design
  first).** Holes are drawn only where `extractDomainConstraints`
  (`src/apps/croissant/engine/algebra/domain.ts`) finds a single forbidden
  value, as for `sin(x)/x` at 0 (`plotExplicitY` in
  `src/apps/croissant/engine/plotters.ts` evaluates the limit beside it and
  draws an open circle). This is not systematic: `y = x/x` should be the
  line `y = 1` with a hole at 0, and similar cancelling factors elsewhere
  should be too. Step functions need their own handling: `floor`, `ceil`,
  the fractional part, `round`, `sign` and future piecewise or stepwise
  definitions should draw a break at each jump (no vertical connecting
  line) with a filled dot on the side that owns the value and an open dot
  on the other. The plotter today has no idea which side a jump's value
  belongs to, and the shader (implicit curves) draws none of this. Kept
  out of the motion work on purpose, since the logic grows quickly: decide
  how jumps and holes are represented (from the AST, from sampling, or
  both) before building it.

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
