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
example the two circles behind the croissant lune) on hover or on its own
page, drawn with thin dashed lines.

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

## Marks

- **Petit Four:** four rounded iced squares in a 2×2 grid, in Framboise
  shell, Pistache shell, Lavande shell and Framboise filling, with a small
  piped dot on the last. Also the favicon.
  The GitHub organization avatar is the same mark on vanilla, centred with
  wide margins so a circular crop keeps it whole:
  [`docs/brand/le-petit-four-avatar.svg`](brand/le-petit-four-avatar.svg), with
  a 500×500 PNG beside it for upload (GitHub does not accept SVG avatars).
- **Croissant:** a lune cut from two circles (outer `r = 48`, inner `r = 40`,
  centres offset by `(22, -16)`), golden crust fill with three caramel ridge
  lines. Line-art version for dark mode.
- **Macaron:** side view of a macaron (shell, filling, shell). The round
  "badge" form, a dashed ring with a short label, is the reward stamp for a
  finished task.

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
