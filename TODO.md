# TODO

Known bugs and maintenance items, newest first. Feature plans live in
[docs/roadmap.md](docs/roadmap.md); this file is for things that are broken,
unfinished or waiting on a decision.

Add an item as a checkbox with enough detail for someone else (or an agent) to
pick it up: what is wrong, where, and how to see it. Tick it off or delete it
when it is done.

## Next

- [ ] **Macaron has no recovery when rendering throws (found by reading,
  2026-12-20; not reproduced).** There is no error boundary in `src/`.
  `isDocument` (`model/storage.ts`) only checks that `dueDate`, `plannedDate`
  and `day.date` are strings, and `format` in `components/calendarDates.ts`
  throws `RangeError` on an invalid date. Restore a backup with
  `"dueDate": "2026/12/25"`: it is saved, then every render and reload
  crashes with Export out of reach. Add a boundary around the Macaron route
  that still offers *Export backup*, and validate `YYYY-MM-DD` dates (with
  the backup item below).
- [ ] **Macaron: the first click in a stale window gives a conflict (found
  by reading, 2026-12-20; timing not measured).** `sync` in
  `hooks/useMacaron.ts` awaits a read on focus, but `dispatch` does not wait
  for it. Change something in window A, then click *Complete* directly in
  window B: B writes against its old copy and shows the conflict banner.
  `replace` (Restore backup) writes against the same stale copy, so a restore
  during a conflict cannot succeed, yet `MacaronApp.tsx` still says "Backup
  restored".
- [ ] **Macaron navigation after a failed save.** Fail a capture write, then
  follow the Petit Four link with no editor drafts. `leave` in `MacaronApp.tsx`
  lets the only unsaved copy go. Guard in-app navigation on save errors and
  conflicts too, including Back, and keep retry and export reachable.
- [ ] **Macaron closed box consistency.** Complete a task, close today and
  rename it in Tasks. Today shows the new name while Collection keeps the
  recorded one. Use the snapshot for closed today in `MacaronApp.tsx`.
  Also test clearing Work on while closed and reopening. `resumeDay` in
  `model/day.ts` treats an explicitly cleared date like a missing legacy date.
- [ ] **Macaron empty place picker.** On a fresh day, Choose a task directs
  people to capture behind the overlay. Let them create and place the typed
  title in one action. Keep Tab within the picker and restore focus on close.
- [ ] **Macaron rescheduling.** Place a task tomorrow and look for it in
  today's Showcase and picker. Neither shows its existing plan. Show the
  Work on date and make moving it to a different date explicit.

- [ ] **Macaron portable backups and recovery (before broad early releases).**
  Reject cyclic task parent links before restore (`mainTask` stops at a
  cycle, but such a document is still damaged)
  and validate the migrated document before replacing local work. A v1 file
  with `plans: {}` currently passes validation but produces invalid v2 data.
  JSON text export/restore already exists and is now visible in the local-only
  warning. Exercise round trips across browser profiles, site origins and
  document versions; validate malformed/unsupported files and provide a
  non-destructive recovery/export path if a stored document cannot load.
  Consider a plain-text/Markdown interchange format separately from the
  lossless versioned JSON backup.
- [ ] **Petit Four accounts and project/workspace saving (design first).**
  Plan optional account-backed storage and cross-device sync for Macaron,
  with a broader saved-workspace model for Petit Four (including Croissant).
  Keep offline local work and portable backups available; define ownership,
  privacy, migrations, conflict handling and recovery before choosing a
  backend or sign-in provider.

- [ ] **Macaron checks still to do by hand.** Dragging in the box, panel
  focus, saving across a reload and the phone layout were checked in the
  browser on 2026-12-15. Not yet checked: real touch (hold, drag and
  scrolling), calendar drops, the resize tab's flick and settle, a screen
  reader, the OLED theme and reduced motion.
- [ ] **Macaron assembly.** `BoxMacaron.tsx` uses a rounded central
  mound that morphs continuously into the exact capsule band while the upper
  cookie descends. Distinct shell/foot/filling tones now need live visual
  acceptance. Tune volume-preserving spread/contact and reversal/settle; make both ruffled feet and the ghost outline
  match the chosen logo at all stages. Test planned/started/done mixed in a
  tray so planned doesn't read as empty. The optional top view is a first
  management-view trial; refine viewpoint transition and category clarity.
- [ ] **Macaron interaction refinements.** Tune initial tray capacity and the chevron-only resize tab
  travel/velocity at real sizes. Explore Showcase date organization and
  filtering (scheduled work vs deadlines), calendar week/agenda zoom, duration/
  workload planning, category renaming/merging and explicit archived corrections.
  Check the completion reward for unplaced tasks which leave the Showcase
  immediately on completion. Keep the notebook lightweight until its next design review.
- [ ] **An easy way to set a macaron to "ongoing" (noted 2026-12-15).** A
  task should be able to have its filling piped without the upper cookie
  pressing it down yet, including a task with no completed step. *Mark
  started* in the "More options" menu looks like it already sets this state
  (`started`; read in the code, not checked in the app), so it may be too
  hard to find. Open: whether to surface it better, rename it, or both.
- [ ] **Livelier macaron motion (later).** Consider a fake-3D macaron that
  turns a little while it is dragged, instead of the flat pastry that follows
  the pointer now.
- [ ] **A reward for completing a task (later).** Plan a small visual
  celebration when a macaron is finished: confetti, or something that suits
  macarons better. Both need a reduced-motion version and a look at the
  "never decoration" rule in [the brand's motion section](docs/brand.md#motion).
- [ ] **Macaron small fixes (found by reading, 2026-12-20).**
  - Focus drops to `<body>` after a menu action that removes the focused
    card (*Choose for today*, *Small bite today*, *Return to showcase*,
    *Complete* on a Showcase row): `components/TaskMenu.tsx` moves focus to
    the trigger, which then unmounts. Only delete has a fallback.
  - A new idea saves the localized placeholder as its real title
    (`onAdd` of `IdeasNotebook` in `MacaronApp.tsx` passes
    `m.ideas.untitled`), so it stays in the language it was made in.
  - `components/DatePicker.tsx` has a document-level Escape handler that
    does not check `isImeKey`.
  - A Showcase search with no match shows the "nothing captured" message
    (`components/TodayView.tsx`); the search text is shared with Tasks.
  - A past day shows "N min remaining (estimated)" (`todayEstimate` in
    `MacaronApp.tsx`).
  - Text joined from pieces: `FilterSelect.tsx` (`label + ': ' + value`),
    the flavor line in `TaskEditor.tsx`, and "Categories · N" in
    `MacaronApp.tsx`. Raw `bg-black` backdrops in `TodayView.tsx` and
    `ConfirmDialog.tsx`.
- [ ] **Macaron storage hardening (found by reading, 2026-12-20).** The
  page never calls `navigator.storage.persist()`, although Safari can clear
  script-written storage (docs/roadmap.md, Constraints). `saveDocument`
  (`model/storage.ts`) stringifies the whole document twice for its conflict
  check, and Ideas saves on every keystroke; a revision number in the
  document would be cheaper as the collection grows.
- [ ] **Macaron questions to answer from use.** Do empty places feel like
  obligations? Is the box the right form on a phone? Which suggestions in
  Recommended next get skipped? Deleting a task asks first but cannot be undone.

- [ ] **Check typing with a real input method (noted 2026-12-19).** Enter and
  Escape are left to the input method while it composes (`src/shared/ime.ts`),
  but only simulated key events were tested. With Chinese pinyin, in Safari
  and Chrome, press both mid-composition in a Croissant math, text and plain
  cell (with the settings or AST panel open for Escape) and in Macaron's
  capture, step and picker fields.
- [ ] **Macaron page tests time out under load (noted 2026-12-19).** Three
  tests in `tests/macaron/page.test.tsx` (the details-panel draft test, the
  collection and calendar test, and "clears a detail the user empties")
  failed once in a full `npm test` run, taking 7 to 16 s, and passed on
  rerun and on their own. Shorten them or raise their timeout before CI
  starts failing at random.
- [ ] **Croissant's settings Reset has no undo.** *Reset* in the visual
  preferences drawer replaces every setting, theme included, on one click.
  Offer an undo in place, or ask first as the Samples panel does.
- [ ] **More samples.** The Samples menu (`src/apps/croissant/hooks/samples.ts`) has
  Croissant, curves and asymptotes, implicit curves, a vector field and a
  matrix transform. Candidates: polar-looking curves drawn implicitly, a
  Lissajous-style implicit curve, and the playground demos once sliders
  exist (docs/roadmap.md).

## Design first

Each item is a problem and what has been measured, not a design. Ideas
already raised are listed as ideas; better ones are welcome.

- [ ] **Constant value dragger (noted 2026-11-29).** Drag a number in a
  cell, or a slider made for an unknown constant, and watch the curve
  follow. Open: which numbers are draggable, step and range, and a gesture
  that does not break caret placement in a MathLive field. Named constants
  need names across rows (docs/roadmap.md). Known: an unknown constant is
  reported as an error today (`findUnknownSymbols` in
  `src/apps/croissant/engine/evaluator.ts`).
- [ ] **How and when a cell shows its error (noted 2026-11-30).** Errors
  appear 300 ms after the last keystroke (the debounce in
  `src/apps/croissant/components/MathInput.tsx`), too fast for input that
  is only unfinished: typing `sin` shows "Empty function: sin needs an
  argument" before the `(` comes. The red note under the row also changes
  the row's height as errors come and go. Ideas raised: hold "unfinished"
  errors longer than real ones; an error sign in the row with the message
  on hover (needs a touch and keyboard equivalent).
- [ ] **Animate a curve as its expression changes (noted 2026-11-29).**
  Editing `y = x` to `y = x + 1` could morph the old curve into the new
  one, and a dragged constant would want the same smooth redraw. Open: what
  morphs (same plot type only?), and the cost, which must stay within a
  frame on a laptop for both back ends. Known: fades need a timer backstop
  (`engine/curveFades.ts`).
- [ ] **Restrictions on a curve, and and/or between them (noted
  2026-11-29).** As in Desmos: `y = x + 1 {x > 0}` draws the curve only
  where the condition holds. Design it as a whole, with inequalities and
  piecewise functions in mind (docs/roadmap.md, Conditions). Open: the
  syntax for "and" and "or", and whether a condition may be any expression
  (`{x^2 + y^2 < 4}`). Known:
  - Typed in a cell, braces arrive as `\left\lbrace x>0\right\rbrace`,
    which Cortex reads as a set and rejects ("incompatible type").
  - The plain form `y=x+1\{x>0\}` parses to
    `["Add", "x", ["When", 1, ["Less", 0, "x"]]]`: the condition binds to
    the last term only.
  - MathLive already has `and` and `or` inline shortcuts (`\land`, `\lor`).
  - `DomainConstraint` in `engine/algebra/domain.ts` already describes
    where an expression is defined.
  - Desmos has no "or" inside one brace; it uses a piecewise list.

## Bugs

The LaTeX autocomplete item and the six after it were found by reading the code on 2026-12-20 and have not
been reproduced in the app.

- [ ] **`\cot^{-1}(x)` and `\coth^{-1}(x)` show an error (found
  2026-12-22).** Cortex keeps them as `["Apply", ["InverseFunction", "Cot"],
  "x"]`, and `detectMathJSONError` (`engine/evaluator.ts`) takes `"Cot"` for
  a function with no argument. `mathJSONToMathJS` already converts them.
- [ ] **LaTeX autocomplete in a note cannot be navigated or dismissed.**
  `onKeyUp` in `components/TextCellInput.tsx` calls `updateAutocompleteState`
  for every key, which resets `selectedIndex` to 0 and shows the list. Type
  `\in` and press ArrowDown: the highlight returns to the first item on
  release. Escape hides the list on keydown and reopens it on keyup, so the
  note never leaves edit mode. Skip navigation keys there.
- [ ] **Right-clicking the color dot also hides the curve.** In
  `components/ExpressionRow.tsx` the dot's `onPointerDown` starts the hold
  timer for any button; after the context menu opens the picker, `onPointerUp`
  finds the timer pending and calls `toggleVisibility`. Ignore buttons other
  than the primary one, or clear the timer in `onContextMenu`.
- [ ] **The theme stops following the system.** With nothing saved,
  `loadVisualSettings` (`hooks/useVisualSettings.ts`) returns the system
  theme and the save effect writes it at once, so later visits are pinned to
  it. *Reset* sets `light` whatever the system prefers. Save a theme only
  when one is chosen.
- [ ] **One Escape closes several things.** Separate listeners in
  `CroissantApp.tsx` (keyboard, then settings), `ASTExplorerPanel.tsx` and
  `ExpressionRow.tsx` all run, and `TextCellInput.tsx` does not stop the
  event. With the split AST view open, Escape in a note leaves edit mode and
  also closes the explorer and the settings drawer. The Templates flyout
  (`NewCellPopover.tsx`) only hears Escape once focus is inside it. Use one
  handler that closes the top layer, and check `isImeKey` in each.
- [ ] **A previewed note cannot be opened from the keyboard.** Preview mode
  in `components/TextCellInput.tsx` is a `div` with only `onDoubleClick`.
  Notes in samples start in preview.
- [ ] **Undefined regions cost the explicit plotters the most.** `sample`
  in `engine/plotters.ts` subdivides to full depth whenever any of its three
  points is NaN, even when all are: about 63 evaluations per starting
  interval, every frame, for `y = \ln(x)` viewed at `x < 0`. Stop when all
  three are NaN, in both plotters, and measure before and after.
- [ ] **Per-cell vector options cannot be cleared.** Any click in a cell's
  vector popover stores a value that overrides the graph's Heatmap,
  Normalize and Scale buttons for that field (`vec.vectorColorMode ||
  colorMode` in `WebGLGraphCanvas.tsx`), with no "use default". The cell's
  slider stops at 1.0 while the global scale reaches 1.5.

- [ ] **Zero-valued expressions disappear.** Entering `0` or `1-1` gives
  MathJSON `0`, which `parseExpression` in `engine/evaluator.ts` treats as
  blank; `buildGraphScene` then compiles a constant implicit residual instead
  of drawing the horizontal line. Distinguish null/empty from numeric zero
  through parsing, cell state and scene construction. Confirmed by a
  LaTeX-to-scene probe.

- [ ] **Chained equality silently drops operands.** `x=y=1` arrives as
  `["Equal","x","y",1]`, but the `Equal` case of `engine/mathjson.ts`
  takes only the first two operands, drawing `x=y`. Reject unsupported
  chained equalities until their semantics are designed; test via LaTeX.

- [ ] **Large integral GLSL literals are malformed.** `compileToGLSL`
  appends `.0` to any integer, producing `1e+21.0` for `1e21`. Format
  finite scientific-notation literals correctly and reject non-finite or
  out-of-range constants. Add a compiler regression.

- [ ] **Graph viewport resets on switching main views.** `CroissantApp.tsx`
  mounts separate graph instances in the full and split layouts and unmounts
  the graph in Algebra CAS/full AST. The canvas owns its bounds in refs, so
  returning resets pan and zoom. Lift bounds into persistent page state;
  verify view switching in the browser.

- [ ] **Unbounded drawing loops during zoom/pan.** `drawTransformedGrid`
  in `engine/plotters.ts` sizes its loops by distance from the origin, not
  viewport size; panning far away or zooming out with a matrix can require
  excessive strokes. The vector and label loops in
  `components/WebGLGraphCanvas.tsx` likewise need finite bounds and iteration
  limits. Zoom itself is limited (`engine/graphView.ts`), panning is not. Use
  viewport-aware sampling and test a bounded draw budget. Vector fields also
  evaluate every grid point twice per frame.

- [ ] **WebGL lifecycle and fallback.** `WebGLGraphCanvas.tsx` has no context
  loss/restoration handling or unmount cleanup for GPU resources.
  Changing anti-aliasing rebuilds the program but reuses the original
  context. If a combined shader fails even though individual curves compile,
  the fallback can still fail without a row error. Make resource ownership,
  context recovery and combined-shader failure explicit.

- [ ] **AST Explorer skips dark-theme color resolution and re-parses on render.**
  `ASTExplorerPanel.tsx` (`src/apps/croissant/components/ASTExplorerPanel.tsx`)
  passes raw `expr.color` to its filter-tab dots and `VisualAST` instead of
  `resolveVisibleColor(expr.color, theme)`, so dark and OLED themes show
  light-mode macaron fillings. It also calls `parseExpression(expr.mathJSON)`
  inline during render on every pan, zoom or drag update instead of reusing
  `expr.parsed.node` already stored on `MathCellItem`.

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

- [ ] **Up and Down should move between cells (reported 2026-11-30).** In
  a math cell, Up and Down should first move the caret between levels
  (into or out of a superscript or subscript, a fraction's numerator and
  denominator) as MathLive does, and only when there is no level left to
  go to in that direction move focus to the cell above or below. Text
  cells already do this (`components/TextCellInput.tsx`, the `ArrowUp` /
  `ArrowDown` branch); math cells do not. Needs a way to tell that
  MathLive's move did nothing (compare the selection before and after, or
  MathLive's `move-out` / boundary events) and a caret position for the
  cell entered (start or end, or nearest horizontally). Editing rules go
  through `docs/math-editing.md`.
- [ ] **Dragging a cell sideways widens the sidebar (reported
  2026-11-30).** Dragging a row to the right stretches the sidebar's
  content towards the graph instead of keeping the list fixed. The drag
  should be vertical only: the row's background stays anchored to the
  left edge of the sidebar. `DndContext` in `CroissantApp.tsx` has no
  `modifiers`; restricting to the vertical axis (and to the list's
  bounds) and clipping horizontal overflow in the sidebar's scroll
  container is the likely fix. Check in the running app.
- [ ] **Discontinuity markers: per-curve choice and size (reported
  2026-11-30).** *Hole markers* in Settings > Appearance
  (`showHoleMarkers`) now hides every open circle, on explicit and
  implicit curves alike; a hidden hole keeps its tiny gap in the line.
  Still open: a per-curve override in the cell's settings popover, as
  vectors have, and whether the marker could be smaller or drawn under
  other curves so it hides less of them.

- [ ] **The keyboard covers the bottom-left icons (reported 2026-11-29).**
  Fixed where the page is stacked (phones held upright), not elsewhere.
  With the math keyboard open, the buttons at the bottom left of the
  sidebar cannot be reached. They should stay usable: either the keyboard
  leaves room for them (sits beside or above them, or the sidebar's bottom
  bar moves above it) or the keyboard is redesigned a bit, for example
  narrower or docked under the graph rather than across the whole window.
  Decide together with the keyboard animation item under "Motion polish".
- [ ] **Phones: what is left for Croissant.** Below 640 px the graph is
  stacked over the cells (`components/pageLayout.ts`), and it pans, pinches and
  zooms by touch (`hooks/useGraphGestures.ts`). Still to do: the math keyboard
  on a phone held sideways, where it covers the whole page (so there it opens
  only from its button). Going straight from a math cell to a note, the note
  stays behind the phone's keyboard until the first key: Safari scrolls before
  the math keyboard has closed and the page has grown. Checked in Safari in the
  iOS Simulator (iPhone 18 Pro) on 2026-12-22; not on a real phone, nor how
  smoothly heavy graphs follow the fingers there.
- [ ] **Trackpad pinch in Safari on a Mac.** Handled through Safari's own
  gesture events in `hooks/useGraphGestures.ts`, tested only with made-up
  events. The AST Explorer does not handle them, so there it zooms the page.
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
- [ ] **The keyboard close tab is white on MathLive's gray keyboard.** It now
  sits exactly on the keyboard's top edge with a matching shadow, but the
  colors still differ. Theming the keyboard with the app's tokens
  (`--keyboard-*` variables in `src/index.css`) would make it one piece.
- [ ] **Breaking a curve mid-edit: fade or not?** Typing `y=x` then `y=x+`
  makes the cell invalid. The color dot fades to its dashed "no curve" look,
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
  it switches between the chevron and the labeled form, so moving the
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

- [ ] **`LICENSE` is not the full GPL text (noted 2026-12-20).** It holds
  the preamble's start and "[... Full text of the GPLv3 can be found
  at ...]". The license asks for the whole text to be included.
- [ ] **Checks run only after a push to `main` (noted 2026-12-20).**
  `.github/workflows/deploy.yml` has no `pull_request` trigger, so a failing
  check is found once `main` is already red. Run lint, typecheck and tests
  on pull requests without the deploy steps. Its `cancel-in-progress: true`
  can also cancel a run in mid-deploy; GitHub's Pages template uses `false`.
- [ ] **Croissant rows re-render on unrelated changes (found by reading,
  2026-12-20).** `sidebarWidth` and the whole `settings` object are props of
  every memoized `ExpressionRow`, so dragging the splitter or a settings
  slider renders every row, and `TextCellInput.tsx` runs
  `validateMarkdownSyntax` (a parse per `$...$`) on each render, in preview
  too. `MathInput.tsx` also assigns `mathVirtualKeyboard.layouts` on every
  cell mount; check whether that resets an open keyboard's tab.
- [ ] **Croissant convention slips (found by reading, 2026-12-20).**
  `bg-white` on switch thumbs (`ExpressionRow.tsx`,
  `VisualSettingsDrawer.tsx`); hex colors for axis labels in
  `WebGLGraphCanvas.tsx`; `replaceCount === 1` in `SamplesPanel.tsx`;
  English sentences built in `engine/algebra/domain.ts` (`description`).
  The range inputs in `VisualSettingsDrawer.tsx` have labels without
  `htmlFor`, and the two splitters are pointer-only `div`s. The `*` branch
  of `cancelPositiveExponentialFactors` cannot be reached from
  `transformEquation`, whose residual is always `L - (R)`.
- [ ] **Splitter resize cleanup in `CroissantApp` and `act(...)` warning in `leavingCells.test.tsx`.**
  In `src/apps/croissant/CroissantApp.tsx`, the component-level `stopResizing`
  bound to `window` `blur` and `mouseleave` only clears `isResizingRef.current`
  (not `isAstResizingRef.current`) and cannot remove the closure-scoped
  `pointermove` listeners attached inside `handlePointerDownResize` and
  `handlePointerDownAstResize`; switching both splitters to `setPointerCapture`
  on the handle element avoids global `window` listeners altogether.
  Separately, `does not keep its neighbor from taking a focus request` in
  `tests/croissant/leavingCells.test.tsx` logs two React `act(...)` warnings
  to `stderr` during `npm test`.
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
  draws an open circle). Factors that cancel (`x/x`) count since 2026-12-22. An
  excluded value of an expression not linear in one variable is left out of
  the curve but gets no circle (`e^{-1/x^2}` at 0).
  Implicit equations now get an open circle where the curve meets a single
  excluded value of `x` or `y` (`x/y = 1/y` at `(1, 0)`;
  `engine/implicitHoles.ts`, drawn by the overlay), found by sampling:
  none on a line with more than 64, none where the curve only touches
  zero, none where its domain ends on the line (`sqrt(x)/y = 1` at the origin), and none for a denominator that is not linear in one variable
  (`1/(x^2 + y^2)`). The *Hole markers* setting hides them all. Step functions need their own handling: `floor`, `ceil`,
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
  behavior. Accepted for now; a fix would need pole-aware sampling in
  `src/apps/croissant/engine/plotters.ts` and, for implicit curves, more than float32 in the
  shader gamma (`GLSL_GAMMA_SOURCE` in `src/apps/croissant/engine/glsl-compiler.ts`).

## Display-only math

Integrals, derivatives, limits, sums, determinants, 3D vectors and matrices
larger than 2×2 are shown in a cell with a "Display only" note but are not
evaluated or drawn. Supporting them is roadmap work.
