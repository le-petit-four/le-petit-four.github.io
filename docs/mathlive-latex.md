# MathLive & LaTeX Integration Architecture

Editing behaviour (caret, empty slots, Backspace rules) is designed in [math-editing.md](math-editing.md); this document covers the integration. It explains the technical design choices behind using [MathLive](../src/apps/croissant/components/MathInput.tsx) for interactive mathematical input, as well as the custom Web Component shadow DOM styling and keyboard event interception logic built into Croissant.

---

## 1. Why MathLive?

Building an interactive mathematical scratchpad requires a field where users can type mathematical formulas fluidly (e.g. fractions, exponents, integrals, matrices) without requiring them to write raw code strings.

| Option | Pros | Cons |
| :--- | :--- | :--- |
| **Plain Text Input** | Lightweight, simple | Clunky syntax (`x^2 / (sqrt(y + 1))`), error-prone |
| **KaTeX / MathJax** | Excellent static math rendering | Read-only rendering engines; no native editing cursor |
| **MathLive** | Native Web Component (`<math-field>`), WYSIWYG interactive cursor, virtual keyboard support, outputs clean LaTeX | Complex Shadow DOM internals, requires special event handling |

Croissant adopts **MathLive** because it provides a true WYSIWYG editing experience while outputting standard LaTeX for symbolic compute engines.

---

## 2. React Web Component Wrapper (`MathInput.tsx`)

MathLive is implemented as a Web Component (`<math-field>`). React 19 handles Web Components cleanly via `useRef` and event listeners.

### Global setup (`src/apps/croissant/engine/mathliveSetup.ts`)
Components import MathLive through this module, never `'mathlive'` directly. It runs once at module load, before any `<math-field>` exists, points MathLive at the fonts in `public/fonts`, disables sounds, and hands MathLive the app's single Cortex engine:

```typescript
import { MathfieldElement } from 'mathlive';
import { ce } from './computeEngine';

// MathLive only defines the element in a real browser (not in unit tests).
if (MathfieldElement) {
  const baseUrl = import.meta.env.BASE_URL || '/';
  MathfieldElement.fontsDirectory = `${baseUrl.endsWith('/') ? baseUrl : `${baseUrl}/`}fonts`;
  MathfieldElement.soundsDirectory = null;
  (MathfieldElement as unknown as { computeEngine: unknown }).computeEngine = ce;
}
```

### Per-field configuration (`MathInput.tsx`)
On mount, each field gets custom inline shortcuts, smart fences, a hidden menu toggle, and custom virtual keyboard layouts (Linear Algebra and Calculus pages):

The shortcut list and the mode options live in `src/apps/croissant/engine/mathFieldOptions.ts` (`buildInlineShortcuts`, `SMART_MODE`, `SMART_SUPERSCRIPT`). Smart mode and smart superscript are **off**: smart mode turned typed words such as `sqrt` into `\text{sqrt}`, and smart superscript left an exponent after one digit (`x^0.5` became `x^0 · .5`). See [math-editing.md](math-editing.md).

### Edit delivery
`input` events are debounced by 300 ms (`createFlushableDebounce` in `src/apps/croissant/hooks/flushableDebounce.ts`). A pending edit is flushed, never dropped, on Enter, blur and unmount. Each delivered edit carries the LaTeX and its MathJSON (`parseLatexToMathJSON`); the parse is skipped while brackets are unbalanced.

---

## 3. Shadow DOM styling

`injectShadowStyles` in `MathInput.tsx` adds a `<style>` to each field's shadow root for what MathLive's `::part()` API cannot reach:

- **Empty slots.** MathLive draws an empty branch (`\sqrt{}`, `x^{}`, an empty bound) with zero width. In its DOM an empty branch is a span whose only child is the branch's empty "first" atom (plus the caret span when the caret is in it); the rule draws that atom as a 0.5em dashed box, low enough to sit under a root's bar. In a selection, MathLive wraps each first atom in its own `.ML__selected` span, so a wrapped one counts as empty only when the wrapper is alone in its slot. This rule depends on MathLive 0.110's markup: recheck it on every MathLive upgrade. Design and history: [math-editing.md](math-editing.md).
- A hidden menu toggle, and brackets, fences and delimiters in solid, full-opacity text colour. The exception is a ghost closing bracket (`.ML__smart-fence__close`, MathLive's own `--smart-fence-opacity`), which stays faint on purpose: it marks a pair still open (D7 in [math-editing.md](math-editing.md)).

Placeholder atoms (`\placeholder{}`, `#?`) are styled from `src/index.css` through `math-field::part(placeholder)`. Croissant inserts them only where a slot has no branch to be empty in (an integrand after `\int`, an `\sqrt[#?]` index).

---

## 4. Editing rules

Caret placement, Backspace and Shift+Arrow rules are pure planners over MathLive's atom model in `src/apps/croissant/engine/mathEditing.ts`, run from capture-phase `keydown` handlers in `MathInput.tsx` and applied through MathLive's API (selection, `insert`, `executeCommand`), never by rewriting the LaTeX while typing. The rules, the decisions behind them and the cases they are tested against are in [math-editing.md](math-editing.md).

---

## 5. Commit-time rewrites (`latexUtils.ts`)

On blur and Enter, `materializeCurrentValue` in `MathInput.tsx` rewrites the value once:

- `materializeGhostFences` repairs half-open bracket pairs. MathLive writes a pair with a missing side as `\left( ... \right.` (a "ghost" fence, drawn faintly). Each half pair becomes a plain bracket character and the null side is dropped, so `\left(x+1\right.` becomes `(x+1`: still visible, still reported as unbalanced, and always valid LaTeX. (Until 2026-11-29 it only deleted `\left.` / `\right.`, which left a lone `\left(`.) An opened pair, `\left(x\right?` (Backspace on a closing bracket, D7), is not a half pair: `closeGhostFences` closes it first, and the same function runs on every delivered edit, so it plots as closed while it is being edited.
- `convertVectorOrMatrixToBmatrix` turns `[x, y]` and `[[a, b], [c, d]]` into `bmatrix`.

---

## 6. LaTeX Autocomplete, Cortex-JS Validation & Live Math Preview (`TextCellInput.tsx`)

In addition to WYSIWYG MathLive fields (`MathInput.tsx`), Croissant supports rich Markdown cells (`TextCellInput.tsx`) featuring inline `$math$` and block `$$math$$` formulas.

### Key Capabilities:
1. **Interactive LaTeX Command Autocomplete**:
   - Maintains `LATEX_AUTOCOMPLETE_DATABASE` mapping LaTeX commands (`\frac`, `\int`, `\sum`, `\lim`, `\begin{bmatrix}`, `\partial`, `\alpha`, `\beta`, etc.) to snippet templates and cursor offsets.
   - Detects `\` trigger keystrokes, rendering a floating autocompletion menu with `ArrowUp` / `ArrowDown` navigation and `Tab` / `Enter` snippet insertion.
2. **Cortex-JS Systematic Math Validation**:
   - Employs `@cortex-js/compute-engine` (`ce.parse(latex)`) to systematically parse math blocks.
   - Detects actual LaTeX syntax faults (e.g. `parsed.json[0] === 'Error'`) and displays compact warning badges in the top-right micro-toolbar.
3. **Real-Time Live Math Preview**:
   - Toggleable via the `[ Live Preview ]` button.
   - Renders a live preview panel directly below the raw editor, dynamically evaluating MathLive shadow DOM equations in real time as characters are typed.

---

## 7. Related Documentation

- **[math-editing.md](./math-editing.md)**: Editing rules (empty slots, caret, Backspace), their decisions and history.
- **[architecture.md](./architecture.md)**: Overall application component hierarchy.
- **[parser.md](./parser.md)**: How LaTeX is converted to MathJSON and parsed by CortexJS.
- **[react-vite.md](./react-vite.md)**: Web application foundation and Web Component integration.

