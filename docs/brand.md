# Brand and visual style

Decisions about names, colours, type and drawing style. The rename, theme,
fonts, marks and routing are built; see "Migration" at the end for what is
left.

## Names

| What | Name | Notes |
|---|---|---|
| The whole site | **Petit Four** | A tray of small assorted pastries: a collection of small apps. Served at `le-petit-four.github.io` by the `le-petit-four` GitHub organization; `peter-hunt.github.io` redirects there. |
| The grapher (was Manifold) | **Croissant** | *Croissant* means crescent; a crescent is a lune, the region between two circles, which is how its logo is drawn. |
| The future to-do and idea app | **Macaron** | "A macaron at a time". In French a *macaron* is also a round badge or seal, so finishing a task earns one. |

The theme is French pastry. Later apps take pastry names too. Searchability
was knowingly traded for the theme: "Croissant" is also an ML metadata
format, a cross-posting app and a chess GUI.

Useful copy for Macaron, all real French idioms:

- *Avoir du pain sur la planche*: lots of work ahead (heading for a full list).
- *C'est du gâteau*: that's easy (message when a task is done).
- *Ce n'est pas de la tarte*: this one is hard (tag for difficult tasks).
- *La cerise sur le gâteau*: the finishing touch (optional extras).

## Style

**Light mode (default): "Shop window".** Flat pastel drawings with no
outlines, a serif italic wordmark, vanilla paper background, white tiles with
a thin warm border. Friendly and bakery-like; the maths shows in the apps
themselves.

**Dark mode: "Night bakery".** The same drawings as line art in pastel strokes
on chocolate brown.

Optional nod to the maths: in Croissant, show a pastry's construction (for
example the curve the croissant's bands are laid along) on hover or on its
own page, drawn with thin dashed lines.

## Colour

Two layers: a frame palette for the site chrome and the macaron palette for
content colours (curves in Croissant, task colours in Macaron).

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

Each flavour has a pale **shell**, a strong **filling** and a brighter
**night** tone. Light mode draws content in the filling colour. Dark mode
draws it in the night tone: the shells were tried first, but on chocolate
they are so pale that curves look white and cannot be told apart. Shells stay
for tints and drawings (logos, badges).

| Flavour | Shell | Filling | Night |
|---|---|---|---|
| Framboise | `#F4B6C2` | `#D6336C` | `#F27A9C` |
| Pistache | `#CFE3B0` | `#5E9C3A` | `#A6D47E` |
| Lavande | `#D7CCF0` | `#7C5CC4` | `#B49CF0` |
| Citron | `#F7E7A1` | `#C99A06` | `#F2D45C` |
| Myrtille | `#C5D3F2` | `#3E63C4` | `#8FA8EE` |
| Chocolat | `#CDB2A0` | `#6B3E26` | `#D9B49A` |

The source of truth is `MACARONS` in `src/apps/croissant/engine/colorUtils.ts` and the
`--color-<flavour>` tokens in `src/index.css`. Citron filling on vanilla is
the weakest pair for contrast.

## Type

- Headings and wordmarks: **Fraunces** (serif; italic for the "Petit Four"
  wordmark).
- UI text: the existing sans-serif.
- Numbers and code inside Croissant: a monospace font.

## Motion

Motion explains where things came from and went; it is never decoration.

- **Short.** 150 ms for hover and colour changes, 200 to 240 ms for things
  that appear, move or leave. Nothing over 300 ms except the theme
  cross-fade and the matrix animation the user starts.
- **Three curves, all starting from rest** (`--ease-enter`, `--ease-exit`,
  `--ease-move` in `src/index.css`): enter `cubic-bezier(0.3, 0, 0, 1)`
  (gentle start, long soft landing), exit `cubic-bezier(0.4, 0, 1, 1)`
  (gentle start, accelerating away), layout `cubic-bezier(0.4, 0, 0.2, 1)`
  (gentle at both ends). Because none starts at full speed, a motion that
  is reversed mid-way turns round smoothly. Plain `ease` for colour fades.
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
  script animations go through `prefersReducedMotion()` in `cellMotion.ts`.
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
  opacity, colour and height, never `transform` or `scale`.
- **The end state never waits on a frame.** Anything that finishes on an
  animation frame or a `finish` event also gets a timer, so a paused or
  throttled page still lands in the right state.
- **Small things do not zoom.** A tag or badge a few pixels across that
  changes size switches at once and transitions only its colours; scaling
  something that small reads as a jolt, not a movement.

## Marks

Every mark, with its dark version and the options that were not taken, is
shown in [`docs/brand/marks.md`](brand/marks.md). In light mode all marks use
flat fills with no outlines.

- **Petit Four:** four glazed cakes in a 2×2 grid. Each has a pale fondant
  top dripping over a deeper body (Framboise, Pistache, Lavande, and a
  Framboise-filling cake with a night-tone glaze), with a piped dot on the
  last. Also the favicon. The GitHub organization avatar is the same mark on
  vanilla, centred with wide margins so a circular crop keeps it whole:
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
  round "badge" form, a dashed ring with a short label, is the reward stamp
  for a finished task.

## Migration

1. **Done.** Rename Manifold to Croissant in code, docs and UI. No backward
   compatibility needed: nobody uses the site yet, so no route redirect and no
   localStorage key migration. Rename `ManifoldNode` to a product-neutral
   name (for example `ExprNode`).
2. **Done.** New Croissant pages start with one empty math cell. Whole-page
   samples, led by a "Croissant" sample that draws the logo from its two
   circles, are picked from the Samples menu (`src/apps/croissant/hooks/samples.ts`).
3. **Done.** Restructure into `src/site/`, `src/apps/croissant/`, `src/shared/`
   (logos and the theme bootstrap); tests in `tests/croissant/`.
4. **Done.** Switch from `HashRouter` to `BrowserRouter`, with
   `dist/<route>/index.html` copies (`scripts/spa-routes.mjs`).
5. **Done.** Apply this theme: tokens as CSS variables in `src/index.css`,
   with the dark set under `:root[data-theme="dark"]`, new marks and favicon, Petit Four landing
   page with a tile per app. The theme setting is named "Shop window",
   "Night bakery" and "Midnight" (Night bakery on true black). With no saved
   settings the theme follows the system.
