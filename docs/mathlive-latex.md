# MathLive & LaTeX Integration Architecture

This document explains the technical design choices behind using [MathLive](../src/apps/croissant/components/MathInput.tsx) for interactive mathematical input, as well as the custom Web Component shadow DOM styling and keyboard event interception logic built into Croissant.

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

```typescript
import '../engine/mathliveSetup';
import type { MathfieldElement } from 'mathlive';

mf.inlineShortcuts = {
  ...(mf.inlineShortcuts || {}),
  'in': { value: '\\in', after: 'space' },
  'int': '\\int^{\\placeholder{}}_{\\placeholder{}}',
  'iint': '\\int',
  'indint': '\\int',
  'sum': '\\sum^{\\placeholder{}}_{\\placeholder{}}',
  'prod': '\\prod^{\\placeholder{}}_{\\placeholder{}}',
  'lim': '\\operatorname{lim}',
  'log': '\\extoperator{log}',
  'ln': '\\extoperator{ln}'
};
mf.smartFence = true;
mf.smartMode = true;
```

### Edit delivery
`input` events are debounced by 300 ms (`createFlushableDebounce` in `src/apps/croissant/hooks/flushableDebounce.ts`). A pending edit is flushed, never dropped, on Enter, blur and unmount. Each delivered edit carries the LaTeX and its MathJSON (`parseLatexToMathJSON`); the parse is skipped while brackets are unbalanced.

---

## 3. Shadow DOM Styling Injection

By default, when a subscript or superscript bound in MathLive is empty, the shadow DOM element renders with 0-pixel height or width, making it invisible or difficult to click on dark themes.

To solve this, `injectShadowBoundsStyles` dynamically injects CSS directly into the Web Component's `shadowRoot`:

```typescript
function injectShadowBoundsStyles(mf: MathfieldElement) {
  if (mf && mf.shadowRoot && !mf.shadowRoot.querySelector('style[data-empty-bounds-style]')) {
    const style = document.createElement('style');
    style.setAttribute('data-empty-bounds-style', 'true');
    style.textContent = `
      .ML__sub:empty,
      .ML__sup:empty,
      .ML__sub:not(:has(*)),
      .ML__sup:not(:has(*)),
      .ML__placeholder {
        display: inline-block !important;
        min-width: 10px !important;
        min-height: 14px !important;
        border: 1px dashed rgba(167, 139, 250, 0.7) !important;
        border-radius: 2px !important;
        vertical-align: middle !important;
        box-sizing: border-box !important;
      }
      /* ...plus rules that hide MathLive's menu toggle and render all
         fences and delimiters in solid, full-opacity text colour */
    `;
    mf.shadowRoot.appendChild(style);
  }
}
```

This guarantees that empty bounds display dashed placeholder boxes in the theme's primary colour, ensuring visible affordance for user cursor placement.

---

## 4. Placeholder Normalization

When MathLive emits LaTeX strings during live editing, empty braces like `_{}` or `^{}` can lose their interactive visual boxes. `normalizeLatexPlaceholders` automatically restores placeholder commands:

```typescript
function normalizeLatexPlaceholders(latex: string): string {
  return latex
    .replace(/_\{(\s*)\}/g, '_{\\placeholder{}}')
    .replace(/\^\{(\s*)\}/g, '^{\\placeholder{}}')
    .replace(/\\frac\{(\s*)\}/g, '\\frac{\\placeholder{}}');
}
```

---

## 5. Custom Backspace Event & Caret Navigation

A major usability flaw in default MathLive editing is that pressing `Backspace` inside an empty limit of an integral (e.g., $\int_{\square}^{\square}$) can get stuck or accidentally delete the entire integral block.

Croissant intercepts the `keydown` event to handle empty bound backspace navigation gracefully:

```
User focused inside empty limit: \int^{\placeholder{}}_{\placeholder{}}
                          │
                          ▼
            [User presses Backspace]
                          │
                          ▼
 [Intercept Event: Inspect Shadow DOM Caret Position]
  Detects caret is inside `.ML__sup` or `.ML__sub`
                          │
                          ▼
 [Cleanly strip empty limit while preserving integral body]
```

### Implementation Highlights (`MathInput.tsx`):
1. **Caret Inspection**: Queries `mf.shadowRoot` for `.ML__caret` or `.ML__contains-caret`.
2. **Container Match**: Checks if the caret is inside `.ML__sup` or `.ML__sub`.
3. **Regex Extraction**: Matches integral signatures `\int_{sub}^{sup}` in the LaTeX string.
4. **Selective Stripping**: Replaces the empty bound with a clean fallback, preventing structural breakdown of the math field.

The handler only acts when the caret is already inside an *empty* bound, and its regex only matches `\int` with both bounds in braces. Backspace just after a bounded integral, unbraced bounds, and `\sum` / `\prod` are not handled yet (tracked in `TODO.md`).

---

## 6. Ghost Fence Materialization (`latexUtils.ts`)

When typing unfinished bracket structures (e.g. nested matrices or vectors like `[[1, 2, [3, 4]]`), MathLive inserts null ghost delimiters (`\right.`, `\left.`) into emitted LaTeX.

To prevent MathLive from force-autocompleting or rendering synthetic trailing faint brackets, `materializeGhostFences` in [`src/apps/croissant/engine/latexUtils.ts`](../src/apps/croissant/engine/latexUtils.ts) strips null delimiters:

```typescript
export function materializeGhostFences(latex: string): string {
  if (!latex) return latex;

  return latex
    .replace(/\\right\./g, '')
    .replace(/\\left\./g, '');
}
```

This keeps all brackets 100% visible and consistent in solid text color without breaking the live evaluation pipeline.

---

## 7. LaTeX Autocomplete, Cortex-JS Validation & Live Math Preview (`TextCellInput.tsx`)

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

## 8. Related Documentation

- **[architecture.md](./architecture.md)**: Overall application component hierarchy.
- **[parser.md](./parser.md)**: How LaTeX is converted to MathJSON and parsed by CortexJS.
- **[react-vite.md](./react-vite.md)**: Web application foundation and Web Component integration.

