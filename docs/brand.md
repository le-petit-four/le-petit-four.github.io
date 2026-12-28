# Brand and visual style

Decisions about names, colors, type, motion and drawing style. How
Macaron uses them is in [Macaron](macaron.md).

## Names

| What | Name | Notes |
|---|---|---|
| The whole site | **Petit Four** | A tray of small assorted pastries: a collection of small apps. Served at `le-petit-four.github.io` by the `le-petit-four` GitHub organization; `peter-hunt.github.io` redirects there. |
| The grapher (was Manifold) | **Croissant** | *Croissant* means crescent; a crescent is a lune, the region between two circles, which is how its logo is drawn. |
| The daily planning app | **Macaron** | "A macaron at a time". A finished daily box preserves the day's accomplishments. |

The theme is French pastry. Later apps take pastry names too. Searchability
was knowingly traded for the theme: "Croissant" is also an ML metadata
format, a cross-posting app and a chess GUI.

Possible copy for Macaron, all real French idioms. Keep action labels plain:

- *Avoir du pain sur la planche*: lots of work ahead (heading for a full list).
- *C'est du gâteau*: that's easy (message when a task is done).
- *Ce n'est pas de la tarte*: this one is hard (tag for difficult tasks).
- *La cerise sur le gâteau*: the finishing touch (optional extras).

## Style

**Light mode (default): "Shop window".** Flat pastel drawings with no
outlines, a serif italic wordmark, vanilla paper background, white tiles with
a thin warm border. Friendly and bakery-like; the math shows in the apps
themselves.

**Dark mode: "Night bakery".** The same drawings as line art in pastel strokes
on chocolate brown.

Optional nod to the math: in Croissant, show a pastry's construction (for
example the curve the croissant's bands are laid along) on hover or on its
own page, drawn with thin dashed lines.

## Color

Two layers: a frame palette for the site chrome and the macaron palette for
content colors (curves in Croissant, optional labeled categories in Macaron).

### Frame

| Token | Light (Viennoiserie) | Dark (Night bakery) | Use |
|---|---|---|---|
| page | `#FBF5EA` vanilla | `#1E1714` chocolate | page background |
| surface | `#FFFFFF` | `#2A201B` | tiles, panels |
| border | `#EEDFCB` | `#3C2F28` | hairlines |
| text | `#3B2A20` | `#F3E6D3` | body text |
| text-muted | `#8A7262` | `#B49E86` | captions, taglines |
| crust | `#D99A4E` | `#F2C27B` | warm accent, croissant |
| caramel | `#9C6324` | `#D99A4E` | links, croissant ridges |

### Macaron

Each flavor has a pale **shell**, a strong **filling** and a brighter
**night** tone. Light mode draws content in the filling color. Dark mode
draws it in the night tone: the shells were tried first, but on chocolate
they are so pale that curves look white and cannot be told apart. Shells stay
for tints and drawings (logos, badges).

| Flavor | Shell | Filling | Night |
|---|---|---|---|
| Framboise | `#F4B6C2` | `#D6336C` | `#F27A9C` |
| Pistache | `#CFE3B0` | `#5E9C3A` | `#A6D47E` |
| Lavande | `#D7CCF0` | `#7C5CC4` | `#B49CF0` |
| Citron | `#F7E7A1` | `#C99A06` | `#F2D45C` |
| Myrtille | `#C5D3F2` | `#3E63C4` | `#8FA8EE` |
| Chocolat | `#CDB2A0` | `#6B3E26` | `#D9B49A` |

The source of truth is `MACARONS` in `src/apps/croissant/engine/colorUtils.ts` and the
`--color-<flavour>` tokens in `src/index.css`. Macaron's pastry art takes its
shells from `--macaron-shell-<flavour>` there, with deeper tones on dark themes. Citron filling on vanilla is
the weakest pair for contrast.

## Type

- Headings and wordmarks: **Fraunces** (serif; italic for the "Petit Four"
  wordmark).
- UI text: the existing sans-serif.
- Numbers and code inside Croissant: JetBrains Mono.
- Both web fonts are served by the site (`src/main.tsx`), not by Google, so
  a slow or blocked third party cannot hold up the page.
- Chinese (`:lang(zh)` at the end of `src/index.css`): headings in the
  system sans at weight 600, with no italics or letter spacing and more line
  height. App names stay in Fraunces (mark them `lang="fr"`), with the Chinese
  word beside them on the landing page: Croissant 可颂, Macaron 马卡龙.

## Interface text and controls

Shared by every app:

- **Sentence case** for labels, buttons and headings ("Vector field options").
  Names keep their capitals ("AST Explorer", "Algebra CAS").
- **American spelling** in interface text, docs and comments ("color",
  "center", "math"). Code names that are saved in documents keep their
  spelling: Macaron's `flavour` field and the names built on it.
- **Punctuation:** `…` and curly apostrophes (`’`).
- **Plain action words:** Macaron's buttons and messages say "task"; "macaron"
  is the drawing.
- **Header:** mark plus upright semibold Fraunces name, together linking home.
- **Warnings** are a Citron tint under normal text (Citron text is too faint on
  light themes); **errors** are Framboise.
- **Keyboard focus** is a 2 px primary outline, set once in `src/index.css`.
- **Touch.** On touch screens (`touch:`) a control is at least 44 px high; one
  that cannot grow reaches past its box with a `before:` area. On phones a
  panel that would float beside its button is a bottom sheet
  (`src/shared/ui/Sheet.tsx`).

## Motion

Motion explains where things came from and went; it is never decoration.

- **Short.** 150 ms for hover and color changes, 200 to 240 ms for things
  that appear, move or leave. Nothing over 300 ms except the theme
  cross-fade, the matrix animation the user starts and the assembly of a
  finished macaron (2.4 s, the length of the hold that completes it).
- **Three curves, all starting from rest** (`--ease-enter`, `--ease-exit`,
  `--ease-move` in `src/index.css`): enter `cubic-bezier(0.3, 0, 0, 1)`
  (gentle start, long soft landing), exit `cubic-bezier(0.4, 0, 1, 1)`
  (gentle start, accelerating away), layout `cubic-bezier(0.4, 0, 0.2, 1)`
  (gentle at both ends). Because none starts at full speed, a motion that
  is reversed mid-way turns round smoothly. Plain `ease` for color fades.
- **Interruptible.** Anything that opens and closes uses CSS transitions,
  not keyframes, so a second click reverses it from where it is instead of
  jumping to an end and starting over.
- **Things come from somewhere.** A new cell grows out of the ghost row and a
  deleted one goes back to a dashed outline. A popover grows from its button,
  a panel slides from the edge it is attached to.
- **Layout moves, it does not jump.** When a row opens or closes, the rows
  below it and the ghost row glide (row heights animate,
  `src/apps/croissant/components/cellMotion.ts`). A dropped row settles into
  its slot (`settleDroppedRow`).
- **Exits mirror entrances**, a little faster, and the leaving element is
  inert at once so it cannot take focus or clicks.
- **Reduced motion** (`prefers-reduced-motion: reduce`) turns all of it off:
  every animation class in `src/index.css` is listed in its media query, and
  script animations go through `prefersReducedMotion()` in `src/shared/motion/`.
- **Where it lives.** CSS keyframes in `src/index.css` for looks (opacity,
  border, scale); the Web Animations API for anything that needs measuring
  (heights, FLIP moves). No animation library. Popovers and panels use the
  `pop` transition classes (`pop pop-zoom`, `pop-from-*`, plus `pop-closed`
  while closing), kept mounted for the exit by `usePresence`; give popovers
  an `origin-*` at their button. Things that only appear use the one-shot
  `animate-in fade-in ...` classes. Main-view switches are view transitions
  (`components/viewSwitch.ts`).
- **The graph is the base page and stays pinned.** Pages laid over it (the
  Algebra CAS, the full-screen AST Explorer) rise in on top of a still
  graph and fade out on top of it when closed; the graph itself never fades
  or moves in a view switch. The AST's split layout counts as the graph.
- **Rows do not transform.** A row is the containing block for fixed
  elements inside it (the vector tag and popover), so its animations use
  opacity, color and height, never `transform` or `scale`.
- **The end state never waits on a frame.** Anything that finishes on an
  animation frame or a `finish` event also gets a timer, so a paused or
  throttled page still lands in the right state.
- **Small things do not zoom.** A tag or badge a few pixels across that
  changes size switches at once and transitions only its colors; scaling
  something that small reads as a jolt, not a movement.

## Marks

Every mark, with its dark version and the options that were not taken, is
shown in [`docs/brand/marks.md`](brand/marks.md). In light mode all marks use
flat fills with no outlines.

- **Petit Four:** four glazed cakes in a 2×2 grid. Each has a pale fondant
  top dripping over a deeper body (Framboise, Pistache, Lavande, and a
  Framboise-filling cake with a night-tone glaze), with a piped dot on the
  last. Also the favicon. The GitHub organization avatar is the same mark on
  vanilla, centered with wide margins so a circular crop keeps it whole:
  [`docs/brand/le-petit-four-avatar.svg`](brand/le-petit-four-avatar.svg), with
  a 500×500 PNG beside it for upload (GitHub does not accept SVG avatars).
- **PeterHunt (the toque):** the avatar of the `peter-hunt` GitHub account, a
  chef's toque with a Framboise band on Framboise shell. No face.
  [`docs/brand/peter-hunt-avatar.svg`](brand/peter-hunt-avatar.svg), with a
  500×500 PNG beside it for upload.
- **Croissant:** a tiled crescent, five flat bands along a curve with small
  gaps and no outlines, pale gold at the tips and crust in between. Line-art
  version for dark mode.
- **Macaron:** side view of a macaron: domed shells, each on a ruffled foot,
  around a thick filling, symmetric with 4 px margins in an 80×56 box. The
  round "badge" form is available for exploration. In the daily box the same
  drawing is assembled in stages to show a task's state.
