# Roadmap

Topics and rough direction. Work out details from the current code when an
item is picked up; alternatives are welcome. Macaron's tenets and earlier
choices are in [its own page](macaron.md). Bugs and limitations are in
[TODO.md](../TODO.md); what is built is in [AGENTS.md](../AGENTS.md).

## Site (Petit Four)

- **Saving work.** Macaron's prototype saves locally. Croissant still needs
  named, saved graphs. Extract shared storage when both apps need it.
- **Moving work around.** Files in and out, and a link that opens a graph.
- **Undo for whole-page changes.** Loading a sample over existing cells
  cannot be undone today.
- **The same data on two devices.** Accounts and sync, as a later trial, after
  the local version has been used for a while.
- **Languages.** English, Simplified Chinese and French as the first group.
  The routes, the switcher, the landing page and Macaron are built but
  unlisted. Next: listing the languages, then Croissant. A fluent reader
  reviews each language.
- **Macaron.** A daily planning box and dated record of effort. The first
  version is built; refine it through use. See [Macaron](macaron.md) for how
  it behaves and why.
- **Brainstorming.** Macaron has a lightweight Ideas notebook. A relationship
  graph, freeform board or separate app needs the owner's agreement first.
- **Machine-learning demonstrations.** Step-by-step visual demos (clustering,
  regression, small classifiers) as an app of their own.

## Croissant

Most of the interactive items wait on the first one.

- **Names across rows.** `a = 5` on one row used by another; sliders for
  constants.
- **Conditions.** Restricted curves (`y = x^2 {0 < x < 2}`), piecewise
  definitions and shaded inequalities, which want one shared notion of a
  condition. Parsing findings are in TODO.md. Built so far (2026-12-21): a
  curve is cut to the domain its own equation implies, on both back ends
  (`DomainConstraint`), which is the test a written condition would
  reuse.
- **Implicit curves without WebGL**, and steadier implicit curves near
  asymptotes and with transcendental functions.
- **Evaluating what is display-only today**: integrals, sums, limits,
  derivatives, larger matrices; matrix and vector arithmetic.
- **Angle modes** (degrees and radians).
- **Data tables and curve fitting** (asked for twice, 2026-11-29).
- **Reading and touching the graph.** Tracing a point along a curve;
  draggable points that drive values.
- **Playground.** Small guided demos (Taylor and Fourier series, Riemann
  sums, Newton's method, linear maps) built on the canvas.
- **Further out.** Complex plane and domain coloring, 3D surfaces, the
  Geometry and Sets tabs, a physics layout for the AST Explorer.

## Constraints

Facts that any design has to live with.

- GitHub Pages is static. Anything shared between devices needs a hosted
  service, and a path that is not in `PAGES` returns HTTP 404, so anything
  addressed in the URL needs a query, a hash or a listed route.
- Browser storage is fragile: Safari can clear script-written storage after
  about a week without a visit. Cookies are sent with every request and hold
  about 4 kB.
- A file a user loads is untrusted input.
- MathLive keeps its own undo inside a field.
- With no accounts and no tracking the site needs no cookie banner. Accounts
  bring a privacy policy and account deletion.

## Earlier choices, and why

A record, not a rule. Each reason was true when it was written; if it no
longer holds, or a new design makes the question different, reopen it.

| Choice | Instead of | Reason at the time |
|---|---|---|
| Build saving for Macaron first; Croissant adopts it (2026-12-01) | Croissant first | A to-do list is a simpler document than a graph and is useless without saving, so it proves the storage layer cheaply. |
| One document shape for autosave, file, link, undo snapshot and synced record (2026-12-01) | A mechanism for each | Accounts become an add-on, not a rewrite. |
| IndexedDB for documents; `localStorage` stays for small settings | Cookies, `localStorage` | The cookie limits above. |
| Sync through a hosted backend, Supabase first choice (2026-12-01) | Own backend | Full control, but own authentication and operations. |
| | The user's own storage (a GitHub Gist, a cloud drive) | The site holds no user data, but OAuth still needs a small proxy. |
| | Local-first sync with a CRDT | More moving parts than single-user documents need. |
| | Firebase | Listed beside Supabase; no reason recorded. Supabase was preferred for Postgres, row-level security and easy export. |
| Language in the path, `/zh-cn/` and `/fr/`, English without a prefix (2026-12-19) | A cookie or `localStorage` alone | A link keeps its language, each language can be found by search, and there is no server to read a cookie. |
| | A subdomain or site per language | It would split Macaron's saved data by address. |
| Typed message files in the code (2026-12-19) | Lingui, i18next, Paraglide | No dependency, and a missing translation fails the typecheck. Reconsider with outside translators or more languages. |
| ML demonstrations as their own app (2026-11-29) | Inside Croissant | Asked for that way; no reason recorded beyond keeping the grapher apart. |
| The Marching Squares CPU plotter for implicit curves was removed | Keeping it beside the shader | No reason recorded. |
