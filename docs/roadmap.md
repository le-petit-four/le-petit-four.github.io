# Roadmap

Topics and rough direction. Work out details from the current code when an
item is picked up; alternatives are welcome. Macaron's tenets and earlier
choices are in [its own page](macaron.md). Bugs and limitations are in
[TODO.md](../TODO.md); what is built is in [AGENTS.md](../AGENTS.md).

## Site (Petit Four)

- **Saving work.** Macaron's prototype saves locally. Croissant still needs
  named, saved graphs. Extract shared storage when both apps need it.
- **Moving work around.** Files in and out, and a link that opens a graph.
  Macaron's backup file through the system share sheet (AirDrop, messages,
  email) is the first step between devices: no server, but it replaces the
  other copy, it does not merge.
- **Croissant in another page.** A graph embedded in an article, first for
  the owner's blog (a separate project at `peter-hunt.github.io`, not part
  of this repository). Proposed order (2026-12-28, not yet designed): the
  link that opens a graph, then a view of that link without the header and
  sidebar for an `<iframe>`, then, only if a page needs to drive a graph, a
  script API. See the choices below.
- **Undo for whole-page changes.** Loading a sample over existing cells
  cannot be undone today.
- **The same data on two devices.** Optional accounts and sync on Supabase
  (direction agreed 2026-12-28). The order:
  1. The fixes sync depends on: Macaron's validation, recovery, stale-window
     and failed-save items in [TODO.md](../TODO.md). A damaged document
     would otherwise reach every device.
  2. Sharing the backup file (above).
  3. A sync engine in `src/shared/` that knows no backend: a remote copy
     with a revision number, written only if the revision is the one this
     device last saw, as `saveDocument` already does between tabs. What
     a refusal does is open. Between tabs the owner prefers the conflict
     banner, which changes nothing unseen (2026-12-28). Two devices used
     offline would meet it far more often, so a merge may be needed there:
     fetch the remote document and replay this device's unsynced actions on
     it (`updateDocument` is a pure reducer whose actions do nothing when
     they no longer apply). It has to be shown safe first: positional
     actions (`move`, `plan` with a slot), `roll` and two devices on
     different dates need tests, and the person should see what was merged.
  4. Supabase behind it: sign-in, and a table of many documents for each
     owner (`owner, app, doc_id, rev, body`) with row-level security.
     Macaron uses one document; Croissant's saved graphs use many.

  Signed out, everything works as it does today. Still to decide: the
  sign-in providers (see the email constraint below), the privacy policy
  and account deletion, and how a conflict between devices is settled.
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
- Browser storage belongs to the site's address. Moving to a custom domain
  strands local data unless people export or sync first. An ordinary `.com`
  is about $10 to $11 a year (checked 2026-12-28); none is planned for now.
- Without a domain the site cannot send its own email. Supabase's built-in
  sender is rate-limited and meant for testing, so sign-in by email link is
  not dependable; sign-in through a provider (GitHub, Google) is.
- Supabase's free plan (checked 2026-12-28): a 500 MB database, two
  projects. A project with too little database activity for a week is
  paused: its API stops answering until it is restored by hand in the
  dashboard. Data is kept, but only restorable for a limited time (Supabase
  says 90 days in one place and a year in another). A scheduled request
  keeps it awake. Sync being down must never block local work.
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
| Supabase confirmed, with sign-in accounts (2026-12-28) | A sync key: a random key made on the device, the document encrypted in the browser, stored on a Cloudflare Worker with D1 | No email or personal data held and no pausing, but a worker to write and no recovery once the key is lost. With accounts the account is the identity, so no key is needed. |
| | The user's own Google Drive, Dropbox or OneDrive | Possible without a proxy (the earlier reason holds for GitHub only), but a small tool site asking for access to someone's drive asks for too much trust. |
| | Firebase | No pausing, but unreachable in mainland China. The audience is international, including Chinese speakers abroad, so this was not decisive. |
| Between tabs, keep the conflict banner (2026-12-28) | Replaying the refused change on the newer document | The banner never changes anything unseen. Replay is welcome once shown safe; for two devices the question is still open. |
| Embed Croissant by `<iframe>` of a link first (2026-12-28, proposed) | A script library or API | The link is needed anyway, an iframe keeps WebGL, MathLive and the styles apart from the host page, and nothing has to be published or versioned. |
| | Manim or another renderer for the blog | Those make video; a reader cannot pan, zoom or edit the result. |
| Language in the path, `/zh-cn/` and `/fr/`, English without a prefix (2026-12-19) | A cookie or `localStorage` alone | A link keeps its language, each language can be found by search, and there is no server to read a cookie. |
| | A subdomain or site per language | It would split Macaron's saved data by address. |
| Typed message files in the code (2026-12-19) | Lingui, i18next, Paraglide | No dependency, and a missing translation fails the typecheck. Reconsider with outside translators or more languages. |
| ML demonstrations as their own app (2026-11-29) | Inside Croissant | Asked for that way; no reason recorded beyond keeping the grapher apart. |
| The Marching Squares CPU plotter for implicit curves was removed | Keeping it beside the shader | No reason recorded. |
