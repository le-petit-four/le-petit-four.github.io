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

## Design first

- [ ] **Constant value dragger (noted 2026-11-29).** Drag a number in a
  cell (or a slider created for an unknown constant, as Desmos offers "add
  slider" for `a` in `y = ax`) to change it and watch the curve follow.
  Needs: which numbers are draggable (every literal, or only those marked),
  step size and range (from the digits shown? a settings popover?), the
  gesture inside a MathLive field without breaking caret placement (a
  modifier key, a handle beside the cell, or a separate slider row), and,
  for named constants, Cross-Row Variable Scope (docs/roadmap.md, Stage 3).
  Unknown constants are reported as an error for now ("Unknown constant a",
  `findUnknownSymbols` in `src/apps/croissant/engine/evaluator.ts`); that
  error is where an "add slider" action would go.
- [ ] **How and when a cell shows its error (noted 2026-11-30).** Errors
  appear with the edit itself, 300 ms after the last keystroke (the
  debounce in `src/apps/croissant/components/MathInput.tsx`), which is too
  fast for input that is only unfinished: typing `sin` shows "Empty
  function: sin needs an argument" before the `(` comes. Two ideas, to
  decide together:
  - *Timing.* Hold "unfinished" errors (empty function, missing argument,
    incomplete expression, unbalanced brackets) while the cell is focused,
    until a longer pause (about 1 s) or blur; real errors (unknown
    constant) keep the 300 ms delay. The graph update stays at 300 ms.
  - *Form.* Replace the red note under the row
    (`components/ExpressionRow.tsx`, "Inline Errors") with an error sign in
    the row and the message on hover, so the row does not change height as
    errors come and go. Needs a touch and keyboard equivalent of hover, and
    the "Display only" and render-error notes moved the same way.
- [ ] **Animate a curve as its expression changes (noted 2026-11-29).**
  Editing `y = x` to `y = x + 1` could morph the old curve into the new one
  instead of swapping it, and a dragged constant (above) would need the
  same smooth redraw. Needs a revamp of how curves are displayed: keep the
  previous compiled function, interpolate samples between old and new
  (explicit curves, `engine/plotters.ts`) or blend residuals (implicit,
  `engine/glsl-compiler.ts` with a mix uniform), and a frame loop with a
  timer backstop like `curveFades.ts`. Check the cost first: re-sampling
  two functions per frame for every edited curve, and recompiling the
  shader on each keystroke, must stay within a frame on a laptop.
  Decide what morphs (same plot type only? explicit to implicit?).
- [ ] **Restrictions on a curve, and and/or between them (noted
  2026-11-29).** As in Desmos: `y = x + 1 {x > 0}` draws the curve only
  where the condition holds. Design it as a whole before building any of it:
  - *Syntax.* Braces after the expression; several conditions; "and" as
    `{0 < x < 2}`, `{x > 0, y < 3}` or `{x > 0}{y < 3}`; "or" needs its own
    spelling (Desmos has none inside one brace: it uses a piecewise list).
    Decide whether `and` / `or` are typed as words (MathLive already has
    `and` and `or` inline shortcuts for `\land` and `\lor`), which binds
    tighter, and whether parentheses group them.
  - *Which variables.* `x` and `y` only at first, or any expression
    (`{x^2 + y^2 < 4}`, which clips a curve to a disc)?
  - *Parsing.* Typed in a cell, braces arrive as
    `\left\lbrace x>0\right\rbrace`, which Cortex reads as a set and rejects
    ("incompatible type"); the plain form `y=x+1\{x>0\}` parses to
    `["Add", "x", ["When", 1, ["Less", 0, "x"]]]`, binding the condition to
    the last term only. So the restriction has to be split off the LaTeX
    before `ce.parse` (`parseExpression` in
    `src/apps/croissant/engine/evaluator.ts`) and parsed on its own into a
    condition tree (comparisons under And / Or / Not).
  - *Evaluation.* Both back ends, as for any function: a mathjs predicate
    for explicit curves (`engine/plotters.ts`, which must also break the
    line and decide open or closed end points at the boundary) and a GLSL
    mask for implicit ones (`engine/glsl-compiler.ts`; `GLSL_UNDEFINED`
    outside). Strict and non-strict comparisons look the same except for
    the end-point dot.
  - *Relation to what exists.* `DomainConstraint` in
    `engine/algebra/domain.ts` already describes where an expression is
    defined; a user restriction is the same idea from the other side and
    should probably share the type. Inequalities as regions (`y > x`) and
    piecewise functions are separate roadmap items that will want the same
    condition tree.

## Bugs

- [ ] **Math editing: known gaps.** Listed under "Known gaps" in
  [docs/math-editing.md](docs/math-editing.md): an empty base (D6) is
  MathLive's solid placeholder square rather than the dashed slot box, a
  base deleted through a selection still orphans its scripts, clearing a
  bounded integral takes many presses, the caret shows just right
  of an empty slot's box rather than inside it (feels a little odd; a CSS
  idea is in the doc), and the slot CSS depends on MathLive's internal
  markup (recheck on upgrade).
- [ ] **Shortcut words fire inside longer words.** With smart mode off
  (`engine/mathFieldOptions.ts`), MathLive's inline shortcuts fire as soon
  as their letters are typed. The ones that broke products of `x` and `y`
  (`xx`, `xin`) and the units are dropped (`DROPPED_SHORTCUTS`); `and`, `or`,
  `not`, `of`, `th`, `sh`, `ch` and the Greek names remain. Harmless while
  cells hold only `x` and `y`; prune further when named variables arrive.

## Croissant editing and layout (reported 2026-11-28)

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
  should be too (today Cortex's canonical form folds `x/x` to `1` before
  the algebra layer sees it, so the cell draws `y = 1` with no hole). Step functions need their own handling: `floor`, `ceil`,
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
