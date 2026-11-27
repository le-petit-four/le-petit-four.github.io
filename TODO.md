# TODO

Known bugs and maintenance items, newest first. Feature plans live in
[docs/roadmap.md](docs/roadmap.md); this file is for things that are broken,
unfinished or waiting on a decision.

Add an item as a checkbox with enough detail for someone else (or an agent) to
pick it up: what is wrong, where, and how to see it. Tick it off or delete it
when it is done.

## Bugs

- [ ] **Backspace after an integral with bounds skips into it instead of deleting it.**
  Put the caret just right of `\int_{a}^{b}` in a math cell and press Backspace:
  the caret moves into the bounds and the integral stays. The existing handler
  (`handleKeydown` in `src/components/MathInput.tsx`, the `Backspace` branch)
  does not cover this case. It only fires when the caret is already inside an
  *empty* bound, and it has three further weaknesses to check while fixing:
  it finds the caret through MathLive internal class names (`.ML__caret`,
  `.ML__sup`, `.ML__subsup`), which may not match MathLive 0.110; its regex only
  matches `\int` with both bounds in braces, so `\int_0^1`, nested braces,
  `\sum` and `\prod` (which the `sum` / `prod` shortcuts insert in the same
  shape) are missed; and it picks which integral to edit by DOM order of
  `.ML__subsup`, which also counts ordinary sub/superscripts. Prefer MathLive's
  model API (`mf.position`, `mf.getOffsetFromPoint`, `executeCommand`) over the
  shadow DOM. Covers `\sum` and `\prod` too.
- [ ] **AST Explorer: connector lines move out of step with the nodes while dragging.**
  Open the AST Explorer and drag a node with children: the lines jump or lag
  relative to the pills. In `src/components/VisualAST.tsx` the two are driven by
  different clocks. Node positions come from React state (`dragOffsets`), and
  every node that is not the one under the pointer has
  `transition-all duration-300`, so the dragged node's subtree eases for 300 ms.
  Connector paths are written straight to the DOM by the spring
  `requestAnimationFrame` loop from `flatEdgesRef`, with no easing on the
  endpoints. Drive both from the same source: either drop the CSS transition on
  nodes that move with the drag, or compute node transforms in the same frame
  loop as the paths.
- [ ] **Factorial is only defined for non-negative input.** `y = x!` draws nothing
  for `x < 0`. `src/engine/mathjson.ts` maps `Factorial` to mathjs `x!`, which
  throws for negative numbers. It should be the gamma function, `gamma(x + 1)`,
  which is defined for all reals except the negative integers. The implicit
  path needs the same: `src/engine/glsl-compiler.ts` has no factorial or gamma,
  so `x! = y` style equations need a shader approximation (Lanczos or
  Stirling with reflection for `x < 0`). Check other functions for the same
  kind of domain restriction while there.

## UI polish

- [ ] **"Click here to add an expression" row.** In `src/pages/ManifoldApp.tsx`
  (the "Ghost Prompt Row" button), make it the same height and shape as an
  empty math cell and remove the text, so it reads as an empty slot rather than
  a labelled button. It must still be obviously clickable (dashed outline, a
  `+` or hover state, pointer cursor) and keep an `aria-label`.

## Maintenance

- [ ] **Docs describe code that does not exist.** `docs/architecture.md` shows a
  "Scope & Dependency Graph Evaluator" resolving `a = 5`, `y = a*x` across rows,
  and both it and `docs/engine.md` describe a Marching Squares CPU path for
  implicit curves. There is no cross-row variable scope in the code, and the
  Marching Squares plotter was deleted; implicit curves are drawn only by the
  WebGL shader. Rewrite those sections (or move them to the roadmap).
  `docs/infrastructure-and-tools.md` also lists only one test file.

- [ ] **Sandbox bundle is 3.4 MB (935 kB gzipped).** `/manifold` is lazy-loaded,
  so the landing page is small (238 kB), but the sandbox chunk still triggers
  Vite's "chunks larger than 500 kB" warning. Split MathLive, mathjs and the
  Cortex compute engine into separate chunks (`build.rollupOptions.output.manualChunks`
  in `vite.config.ts`) or load them on demand.
- [ ] **CI Node version.** `.github/workflows/deploy.yml` uses Node 24 (LTS).
  Move to 26 once it reaches LTS (local development already runs 26).

## Display-only math

Integrals, derivatives, limits, sums, determinants, 3D vectors and matrices
larger than 2×2 are shown in a cell with a "Display only" note but are not
evaluated or drawn. Supporting them is roadmap work.
