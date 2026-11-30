# Math editing in Croissant cells

How typing, the caret and deletion behave in a math cell, why, and what is
built. This is the design record: add to it when an editing rule is
proposed, decided or changed, and agree a change with the owner before
building it. The MathLive integration itself (setup, shadow DOM styling,
keyboard layouts) is in [mathlive-latex.md](mathlive-latex.md).

Status: **decided and built (2026-11-29; forward Delete, shortcut clean-up
and empty bases 2026-11-30).** Decisions in section 4; rules in
`src/apps/croissant/engine/mathEditing.ts`, wired up in
`src/apps/croissant/components/MathInput.tsx`.

---

## 1. Principles

**P1. One kind of empty slot, always visible.** An empty slot is an empty
MathLive branch (`\sqrt{}`, `x^{}`, `\frac{1}{}`, `\int_{}^{}`), drawn as a
dashed box by CSS in the field's shadow root whether or not the caret is in
it. Croissant does not insert `\placeholder{}` / `#?` into slots. Placeholder
atoms remain only where a slot has no branch to be empty in: an integrand
after `\int` on the Calculus keyboard, the index of `\sqrt[#?]{}`
(MathLive drops an empty `[]` index), and an empty base (D6).

**P2. A new block puts a plain caret in its first empty slot.** Inline
shortcuts (`sqrt`, `cbrt`, `abs`, `int`...), a command completed after a
backslash (`\sqrt` then Enter, Tab or Space) and keyboard keys all end with
the caret inside, nothing selected. Tab and Shift+Tab move between slots
(MathLive visits empty branches as it does placeholders). Bounds fill upper
first, then Tab moves to the lower one, in MathLive's slot order.

**P3. Backspace follows one rule for every block** (fraction, square and
nth root, bracket pair, scripts, bounded `\int` / `\sum` / `\prod`, matrix):

1. Caret just right of a block: step into its last slot; delete nothing.
   A bracket pair is the exception (D7): its closing bracket opens.
2. Caret at the start of an empty slot: remove that slot. A script or a
   bound goes on its own (the base or operator stays); a fraction becomes
   its other part; a root or bracket pair with nothing in it goes; a matrix
   with every cell empty goes.
3. Caret at the start of a slot with content: a root or bracket pair is
   unwrapped (content kept); otherwise the caret moves to the end of the
   previous slot, or out to the left of the block from its first slot.

Everything else (ordinary characters, selections, blocks with no rule such
as `\operatorname{...}`) is MathLive's default.

**Forward Delete mirrors it** (D5): just left of a block, step into its
first slot (a bracket pair's opening bracket opens, D7); in an empty slot, remove it as Backspace does; at the end of a
slot with content, unwrap a root or bracket pair, otherwise move to the
start of the next slot or out to the right of the block.

**Deleting a base keeps its scripts on an empty base** (D6). Backspace
just after `x` in `x^2`, or Delete just before it, turns `x` into an empty
base: a placeholder, drawn as a box, clickable, and selected, so the next
character typed becomes the new base (`x^2` → `▢^2` → `z^2`). With the
empty base selected, Backspace and Delete move past it and delete nothing;
removing the last script (from inside it) takes the empty base with it.
This is the second place a placeholder atom is used (P1): a base is not a
branch, so it cannot be an empty slot.

**Backspace opens a bracket pair** (D7). Just right of `(x+1)`, Backspace
turns the `)` into a ghost, the faint bracket MathLive draws while a pair is
unfinished, and puts the caret inside after `1`. Typing `)` closes it again,
wherever the caret is: after `x` it gives `(x)+1`. A ghost `)` is not
content, so Backspace just right of one deletes inside the pair (as if the
caret were after the content), and an empty pair goes. Delete just left of
`(` mirrors it: the opening bracket goes (drawn as nothing; MathLive has no
faint opening bracket) and the caret goes inside, before the content.
`sin(x)` from the right is then four presses, each visibly doing something:
`)` opens, `x`, the empty pair, `sin`. While a pair is open it counts as
closed: the curve still plots, and the field commits it closed on blur.

**Inline shortcuts never swallow products of `x` and `y`.** MathLive's
defaults minus `xx` (became `\times`), `xin` (became `x \in`), `!=`, and
the units `mm`, `cm`, `km`, `kg`, `ft`, `mi`, `inch`
(`DROPPED_SHORTCUTS` in `engine/mathFieldOptions.ts`).

**P4. Rules never rewrite the LaTeX while typing.** They are pure planners
over MathLive's atom model (offset, depth, LaTeX of each atom, from
`getElementInfo`), run from capture-phase key handlers, and applied through
MathLive's API (selection, `insert`, `executeCommand`), so the caret and
undo history stay intact. `mf.value` is assigned only when a value comes
from outside (load, sample, template) and once at commit (blur, Enter) for
`materializeGhostFences` and the vector-to-`bmatrix` conversion.

**P5. Every rule has a planner test and a browser check**, since MathLive
does not run under Vitest. Section 5 lists the cases.

---

## 2. Why the earlier patches existed

Recovered from git history (2026-11-29). Each problem below is still a case
the current design must handle; section 5 says where it is tested.

| When | Patch | Problem it answered | What answers it now |
| :--- | :--- | :--- | :--- |
| 2026-07-20 | (known issue in the first commit) | "Faults when editing complex expressions, particularly around grouping syntax with integral signs and their limits." | P3 for every block, tested per block kind. |
| 2026-07-22 | `normalizeLatexPlaceholders`, `injectShadowBoundsStyles` | Empty bounds and scripts were invisible (zero width), hard to click on dark themes. The fix put `\placeholder{}` back into every empty `^{}`, `_{}` and fraction numerator after each edit, by regex on the LaTeX and reassigning `mf.value`. The CSS selectors (`.ML__sup:empty`) never matched. | P1: CSS box on the real empty-branch markup. |
| 2026-07-22 | Backspace handler on shadow-DOM classes and an `\int`-only regex | "Caret trapping" in an empty integral limit; Backspace edited the LaTeX text directly, so brackets and bounds could break into invalid pieces. | P3 rule 2 (an empty bound is removed on its own); P4 (no text edits). |
| 2026-07-24 | `materializeGhostFences` | MathLive's faint auto-closing "ghost" brackets on unfinished input such as `[[1, 2, [3, 4]]`. It deleted `\left.` / `\right.`, which left a lone `\left(`: invalid LaTeX. | Commit-time repair to plain bracket characters, always balanced; P3 rule 1 for brackets, so Backspace no longer creates ghosts. |
| 2026-11-27 | `planBigOperatorBackspace` | Backspace right of `\int_a^b` moved into the bounds; replaced the regex handler with a planner over the model (the method kept here). | D3: integrals follow the same rule as other blocks. |
| 2026-11-28 | Two-step Backspace (select, then delete) for big operators; `planShiftLeft` | See the block before deleting it; select a block as a unit. | D3 dropped the select step; Shift+Left kept and mirrored by Shift+Right. |
| 2026-11-29 | (none: MathLive default) | Backspace after a base left `^2` with no base; Delete before it removed `x^2` whole. | D6, an empty base box (2026-11-30). |
| 2026-11-29 | (none: MathLive default) | Forward Delete removed `x^2` or a bounded integral whole and broke bracket pairs into ghosts. | D5, the mirror of the Backspace rules (2026-11-30). |
| 2026-11-30 | (none: D4 itself) | Backspace after the `)` of `sin(x)` stepped inside and deleted nothing, so it read as skipping the bracket, typed or ghost. | D7: the bracket opens; a ghost one is passed through. |
| 2026-11-29 | Smart mode off, `fillCompletedCommand` | `sqrt` became `\text{sqrt}`; `\sqrt` completed to an empty, selected root. | Smart mode stays off; P2 replaces `fillCompletedCommand`. |

### MathLive's own behaviour (measured, MathLive 0.110, smart mode off)

Backspace from the right, `@n` is the caret offset after each press:

```
x^2:             x^2 @3 → x^{} @2 → x @1                (consistent; our regex broke step 3)
\sqrt{x}:        \sqrt{x} @2 → \sqrt{} @1 → (empty)
\frac{1}{x}:     → \frac{1}{} → 1 → (empty)
\int_{}^{}:      → removes the subscript while the caret is in the superscript,
                   then leaves the caret left of \int
\left(x+1\right) → \left(x+1\right.   (first press breaks the pair: a ghost fence)
caret after "(": → \left.x+1\right)   (breaks the other side)
caret at the start of an exponent, Backspace twice → deletes the base, leaving ^2
```

Forward Delete, MathLive's default:

```
caret between x and ^2:    x^2 → x               (the exponent goes whole)
caret before x of x^2:     x^2 → (empty)         (base and exponent together)
caret before \int_0^1 x:   → x                   (operator and bounds in one press)
caret before (x+1):        → \left.x+1\right)    (breaks the pair)
caret at the end of (x+1): → \left(x+1\right.    (breaks the pair)
caret before \sqrt{x}:     → x                   (unwraps)
```

So MathLive's rule is mostly the one in P3; Croissant overrides it for
brackets (D4, D7: opened as a ghost, never a `\right.` half pair), bounds, the base-deleting second press at a script's start
(rule 3 moves out instead) and the caret after a bound is removed.

Other measured facts the design relies on:

- An empty branch renders as a plain `<span>` whose only child is its empty
  "first" atom `<span data-atom-id>` (plus `.ML__caret` when the caret is
  there). The slot CSS selects exactly that. It is tied to MathLive 0.110's
  markup.
- In a selection MathLive wraps every slot's first atom in its own
  `span.ML__selected`, empty slot or not. The slot CSS therefore treats a
  wrapped first atom as an empty slot only when its wrapper is alone in the
  slot; without that, selecting `x/x` drew boxes beside and above/below the
  filled parts (fixed 2026-11-29).
- A root's bar sits about 0.57em above the baseline when the root is empty,
  so the slot box is 0.5em tall.
- Scripts on an ordinary atom are a separate atom after the base (`x`, then
  `_{a}^{b}`, slots: subscript then superscript). Big operators carry their
  bounds inside (slots: superscript then subscript).
- Event order for a typed key (measured with listeners on the host and the
  hidden keyboard sink): MathLive applies an inline shortcut (`sqrt`) or
  makes a fraction (`/`) while handling `keydown`, so a bubbling `keydown`
  listener on the host already sees the new block, *selected*
  (`[block - 1, block]`). A plain character is inserted later, in the sink's
  `input` event. The host's `input` events arrive later still, in a batch,
  after following keys (a fast Right may already have left the block).
  So the caret is placed from the bubbling `keydown`, and only when that key
  changed the value (otherwise the caret was merely right of an empty block,
  and the key about to be inserted belongs there); host `input` events whose
  value was already handled are ignored. Only an insertion with no key
  behind it (the virtual keyboard) is placed from the host `input` event.
- `/` leaves `\frac{1}{\placeholder{}}` with the placeholder selected.
  Deleting it makes MathLive unwrap the fraction, so the fraction is
  re-inserted with empty slots (`planLoneSelectedPlaceholder`).
- Completing `\frac` after a backslash inserts
  `\frac{\placeholder{}}{\placeholder{}}`; it is re-inserted with empty slots
  (`planEmptySlotsInNewBlock`).

---

## 3. Known gaps

- **An empty base looks a little different from an empty slot.** It is
  MathLive's placeholder square (solid outline) rather than the dashed slot
  box. Restyle `math-field::part(placeholder)` in `src/index.css` if they
  should match.
- **A base deleted through a selection can still orphan its scripts.**
  Selecting `x` alone and pressing Backspace is MathLive's default delete,
  which leaves `^2` with no base (no box). D6 covers the caret, not
  selections.
- **Other inline shortcuts still fire inside words** (`and`, `or`, `not`,
  `of`, `th`, `sh`, `ch`, Greek names). Harmless while cells hold only `x`
  and `y`; prune them when named variables arrive (TODO.md).
- **Deleting a bounded integral takes many presses** (into each bound, clear
  it, remove it, then the operator). Each step is visible; revisit if it
  feels slow.
- **The caret sits just right of an empty slot's box, not inside it**
  (noted 2026-11-29). In MathLive's model the caret in an empty slot is
  right of the slot's first atom, and the box is drawn on that atom, so the
  caret appears after the box. Workable, and it may just take getting used
  to, but it reads as "beside" rather than "in". Possible fix: when the
  caret is in an empty slot (the `:has(+ .ML__caret)` case), draw the caret
  over the box, for example by pulling the caret span left by the box width,
  or hide the box and show only the caret. Check it against the root's bar
  and the fraction bar before changing it.
- **Slot boxes inside fractions and scripts are small** (they scale with the
  script size). Fine on a desktop, worth checking on touch.
- **The slot CSS depends on MathLive's internal markup.** Recheck the empty
  slot rendering on every MathLive upgrade (`injectShadowStyles` in
  `MathInput.tsx`).

---

## 4. Decisions

All agreed 2026-11-29, with the recommended options.

- **D1. Empty slot = empty branch + CSS box** (not placeholder atoms
  restyled). Matches MathLive's deletion semantics, makes "caret inside an
  empty box" the natural state, and Tab already visits empty branches.
- **D2. `x^2` Backspace from the right takes three presses**: step into the
  exponent, delete `2`, remove the visible empty box. Chosen over Desmos's
  two presses for consistency with every other block.
- **D3. Big operators follow the common rule.** The select-then-delete step
  for bounded `\int` / `\sum` / `\prod` is gone.
- **D4. Backspace right of a bracket pair steps inside it**, and at the start
  of its content unwraps it, instead of breaking the pair into a ghost
  fence. The first half is replaced by D7; unwrapping stays.
- **D7. Backspace right of a bracket pair opens it** (2026-11-30, option A
  of three: open the closing bracket as Desmos does, remove both brackets,
  or keep D4 and only draw a passed ghost solid). The opened bracket is
  MathLive's own ghost (`\right?`, the state its smart fences use), so
  typing the bracket closes it at the caret; a half pair (`\right.`) is
  never made. A ghost is read from the rendered field, since MathLive
  serialises it as the real bracket: the pair whose right edge is a
  `.ML__smart-fence__close` element's right edge (`readAtoms` in
  `MathInput.tsx`). `closeGhostFences` (`engine/latexUtils.ts`) closes
  `\right?` before an edit is evaluated or committed.
- **D6. Deleting a base keeps its scripts on an empty base** (2026-11-30,
  option (c) of three: leave as MathLive does, select base and scripts
  first, or keep the scripts on an empty box). Chosen so `^2` always has a
  visible, clickable base and typing restores one.
- **D5. Forward Delete mirrors D2 to D4** (2026-11-30, the same approach
  applied to the other key; asked for as "fix in a similar fashion").

---

## 5. Cases and where they are tested

Planner tests: `tests/croissant/mathEditing.test.ts`. Commit-time repair:
`tests/croissant/latexUtils.test.ts`, `tests/croissant/evaluator.test.ts`.
Shortcut set: `tests/croissant/mathFieldOptions.test.ts`. Browser-checked
on 2026-11-29 with real keys and with synthetic Backspace on a live field;
repeat these after changing a rule or upgrading MathLive.

| Case | Expected | Unit test | Browser |
| :--- | :--- | :--- | :--- |
| `x^2`, caret right, Backspace ×3 | into exponent → `x^{}` (box visible) → `x` | yes | yes |
| `x_{1}^{2}` from the right | exponent cleared and removed, caret after `_1`, then the subscript; base never orphaned | yes | yes |
| Caret at the start of a filled exponent | caret moves out next to the base, nothing deleted | yes | yes |
| Type `sqrt`, `abs`, `cbrt`, `int` | caret inside the first slot, nothing selected, even typing fast | yes | yes |
| `\sqrt` / `\frac` + Enter | caret in the first slot; no new cell | yes (planner) | yes |
| `1/` | empty denominator box with the caret in it | yes | yes |
| Fast typing: `sqrt`, Right, `+`... | Right leaves the new block; later keys never land back inside | no (event timing) | yes |
| Keyboard-style `insert` of `\sqrt{}` | caret inside | yes (planner) | yes |
| Empty root, fraction parts, scripts, bounds | dashed box, bar over the root's box | no (CSS) | yes |
| Select all of `y=x/x+\sqrt{}+x^2` | no boxes on filled slots; the empty root keeps its box | no (CSS) | yes |
| `\int_{0}^{1}x` from the right, repeatedly | integrand, into lower bound, clear, remove, into upper, clear, remove, `\int`, empty: never stuck | yes | yes |
| `\int_{}^{}` (old "trapped in an empty limit") | each empty bound removed on its own, caret right of `\int` | yes | yes |
| `\sin\left(x\right)` from the right | `)` becomes a ghost, caret after `x`; `x`; empty pair; `\sin` | yes | yes |
| Typed ghost (`sin(x`, Right), Backspace | `x` deleted, not a step inside | yes | yes |
| `sin(x+1` (opened), caret after `x`, type `)` | `\sin(x)+1` | MathLive | yes |
| Opened pair while editing, then blur | curve plots; committed as `\right)` | yes (`closeGhostFences`) | yes |
| Undo after opening | the solid bracket is back | no | yes |
| Caret after `(`, Backspace | pair unwrapped to `x+1` | yes | yes |
| `\frac{1}{x}` / `\frac{x}{}` | into denominator; empty part → the other part | yes | yes |
| `\sqrt[3]{x}` | radicand cleared → into index → empty index → `\sqrt{}` → gone | yes | yes |
| Matrix | cells cleared in turn; empty matrix removed | yes | yes |
| Half pair `\left(x+1\right.` on blur | `(x+1`, shown as unbalanced; never a lone `\left` | yes | yes |
| Shift+Left / Shift+Right onto a block | whole block selected | yes | yes |
| Delete before `(x+1)`, repeatedly | `(` goes (`\left.`), caret before `x`; contents deleted; empty pair removed | yes | yes |
| Delete between `x` and `^2`; before `\int_0^1` | into the exponent / upper bound, nothing deleted | yes | yes |
| Type `y=xx` | stays `xx` (x times x), not `x ×` | yes | yes |
| Backspace between `x` and `^2`; Delete before `x` | `x` becomes a selected empty base box; typing `z` gives `z^2` | yes | yes |
| Backspace / Delete with the empty base selected | caret moves past it, nothing deleted | yes | yes |
| Clear `^2` on an empty base from inside | the script and the empty base go together | yes | yes |
| Empty slot in a cell (`y=\sqrt{}`) | "Missing required argument", no crash | parse path | yes |
| Backspace in an empty cell | deletes the cell (unchanged) | existing | yes |
