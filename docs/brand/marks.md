# Marks

The marks of Petit Four and its apps, as drawn. Rules for colour and style
are in [`docs/brand.md`](../brand.md). In light ("Shop window") every mark
uses flat fills with no outlines; in dark ("Night bakery") the app marks
become line art on chocolate.

## In use

| Mark | Light | Dark | Source |
|---|---|---|---|
| Petit Four | <img src="../../public/favicon.svg" width="96" alt="Petit Four: four glazed cakes"> | same drawing; the piped dot takes the page colour | `src/shared/logos/PetitFourLogo.tsx`, `public/favicon.svg` |
| Croissant | <img src="croissant-tiled.svg" width="120" alt="Croissant: a tiled crescent"> | <img src="croissant-tiled-dark.svg" width="120" alt="Croissant line art"> | `src/shared/logos/CroissantLogo.tsx`, `croissant-tiled.svg` |
| Macaron | <img src="macaron-domed.svg" width="110" alt="Macaron: domed shells with ruffled feet"> | <img src="macaron-domed-dark.svg" width="110" alt="Macaron line art"> | `src/shared/logos/MacaronIcon.tsx`, `macaron-domed.svg` |

The macaron is symmetric about its middle in an 80×56 box: dome 13, foot 6, filling 10, foot 6, dome 13, with 4 px
margins. The feet are a solid band 2 px wider than the shell with slanted
ruffle ticks.

## GitHub avatars

GitHub does not accept SVG avatars, so each has a 500×500 PNG beside it for
upload. Both keep everything inside the central circle, so the round crop
loses nothing.

| Account | Avatar | Files |
|---|---|---|
| `le-petit-four` (organization) | <img src="le-petit-four-avatar.png" width="120" alt="Petit Four mark on vanilla"> | `le-petit-four-avatar.svg`, `.png` |
| `peter-hunt` | <img src="peter-hunt-avatar.png" width="120" alt="Chef's toque on Framboise shell"> | `peter-hunt-avatar.svg`, `.png` |

## How the marks are built

- **Petit Four.** Four 43×43 cakes (corner radius 9.5) with a 4 unit gap in
  a 100×100 box. Each is a body square under one shared icing path: a pale
  fondant top with three drips. Bodies and glazes: Framboise (`#ea9fb0`
  under shell `#f4b6c2`), Pistache (`#b9d394` under `#cfe3b0`), Lavande
  (`#bfb1e2` under `#d7ccf0`) and Framboise filling (`#d6336c` under night
  `#f27a9c`). The piped dot (r = 5) sits on the last cake's glaze.
- **Croissant.** Five bands along a crescent: centre (100, 152), radius 54,
  spanning 100° either side of the top, the band thickness falling off
  towards the tips. Each band's outer edge puffs out a little, and the bands
  are separated by small gaps. Each is stroked in its own colour, which
  rounds the corners without an outline. Colours from tip to tip: light
  crust `#f2c27b`, crust `#d99a4e`, golden `#e9b56c`, crust, light crust.
- **Toque.** Three overlapping puffs over a band, with two pleat lines and a
  Framboise ribbon (`#d6336c`) across the band.

## Options not taken

Kept here so they are not redrawn by accident.

- **Petit Four:** *layered* (each square cut open to show two filling
  stripes), *in paper cases* (fluted cases under each cake; they merge into
  a band below 24 px) and *in the box* (the four cakes from above in a
  bakery box). The glazed cakes read most clearly as cakes, not tiles.
- **Croissant:** the original *lune* (a disc minus a smaller disc, three
  caramel ridges; still drawn by the "Croissant" sample in the app), a
  *rolled crescent* (the same bands joined, with caramel seams; set aside
  because its outlines did not match the outline-free macaron) and a
  straight *croissant au beurre* (weak at favicon size).
- **Macaron:** the original *pills* (shell, filling, shell), also tried
  *respaced* to be symmetric. The domed shape with feet has more character.
- **`peter-hunt` avatar:** a chef portrait with a face (too stereotyped), a
  macaron wearing the toque, and chef whites with a floating toque. The
  toque was also tried on Pistache, Lavande, Citron, Myrtille and chocolate
  backgrounds; Framboise matches the band and the site's accent best.
