# TODO

Known bugs and maintenance items, newest first. Feature plans live in
[docs/roadmap.md](docs/roadmap.md); this file is for things that are broken,
unfinished or waiting on a decision.

Add an item as a checkbox with enough detail for someone else (or an agent) to
pick it up: what is wrong, where, and how to see it. Tick it off or delete it
when it is done.

## Bugs

- [ ] **`x!=y` without a space parses as "not equal".** Cortex reads `x!=y` as
  `["NotEqual","x","y"]`, so the row fails with "Unsupported MathJSON operator:
  NotEqual". `x! = y` typed through MathLive may hit the same path. Forms such
  as `y!+x=1` work. Probably needs a pre-pass on the LaTeX in
  `parseExpression` (`src/engine/evaluator.ts`).
- [ ] **Odd roots of negative x disagree between the back ends.** `y = \sqrt[3]{x}`
  draws nothing for `x < 0`: `src/engine/mathjson.ts` emits `x ^ (1 / 3)`, which
  mathjs evaluates to a complex number. The shader treats odd roots as
  sign-preserving (`src/engine/glsl-compiler.ts`), so the implicit form does
  draw. Use `nthRoot` on the mathjs side.
- [ ] **Operators Cortex emits that have no mapping:** `Binomial` (`\binom`),
  `Factorial2` (`x!!`), `Sinc`. Each needs both back ends.
- [ ] **`\operatorname{erf}(x)` and `\operatorname{arccot}(x)` are read as
  products** (`["Multiply","erf","x"]`), so they error or silently do not plot.
  The `Arccot` case in `mathjson.ts` is unreachable from typed input.
- [ ] **Out-of-domain input differs between back ends.** The shader calls
  built-in `sqrt`/`log` directly (undefined for negative input in GLSL, NaN on
  most GPUs) while `mpow` and the inverse hyperbolics return the
  `GLSL_UNDEFINED` sentinel. `mod(x, 0)` is `x` in mathjs and NaN in the shader.
- [ ] **Implicit curves through gamma show faint streaks along the poles.**
  Enter `y!+x=1`: thin grey horizontal lines appear at `y = -1, -2, -3, ...`.
  The pole test in the fragment shader does not fully reject those pixels.
- [ ] **Keys typed straight after creating a cell are lost.** Click the ghost
  row and type immediately: the new math field takes focus about 200 ms after
  the click, and keystrokes before that go nowhere. Not checked whether this
  predates the sidebar rework. See the one-shot focus request in
  `src/components/MathInput.tsx` / `ExpressionRow.tsx`.

## UI polish

- [ ] **Narrow sidebar leftovers.** At the 320 px minimum width the header's
  "Algebra CAS" button wraps to two lines, and long template card titles
  ("3D Vector" next to its "Display only" badge) wrap in the Templates flyout.

## Maintenance

- [ ] **Vendor chunks are still over 500 kB.** The sandbox is now split
  (`vite.config.ts`, `codeSplitting.groups`): app 232 kB, mathjs 649 kB,
  MathLive 799 kB, compute engine 1.73 MB. Each library ships as one
  pre-minified file, so Vite's warning stays until they are loaded on demand
  (for example, the compute engine only when a cell is first parsed).
- [ ] **`@types/node` is `^24` but CI and local development run Node 26.**
- [ ] **AGENTS.md is slightly off.** An unknown symbol in an *implicit*
  equation shows a per-row "Cannot draw on the GPU" error rather than silently
  not plotting; the workflow also deploys on `master` and manual dispatch; and
  the `AlgebraSandbox.tsx` "Algebra CAS" view is not mentioned.
- [ ] **Vitest and oxlint pick up `.claude/worktrees/`.** When agent worktrees
  exist, `npm test` runs every copy of the suite. Exclude `.claude/` in the
  Vitest and oxlint configs and add it to `.gitignore`.

## Display-only math

Integrals, derivatives, limits, sums, determinants, 3D vectors and matrices
larger than 2×2 are shown in a cell with a "Display only" note but are not
evaluated or drawn. Supporting them is roadmap work.
