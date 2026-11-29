import React, { useEffect, useImperativeHandle, useLayoutEffect, useRef, type Ref } from 'react';
import '../engine/mathliveSetup';
import type { MathfieldElement } from 'mathlive';
import { hasUnbalancedLatexBrackets, parseLatexToMathJSON } from '../engine/evaluator';
import { materializeGhostFences, convertVectorOrMatrixToBmatrix } from '../engine/latexUtils';
import { createFlushableDebounce } from '../hooks/flushableDebounce';
import { planBigOperatorBackspace, planShiftLeft, type AtomFact } from '../engine/bigOperatorBackspace';
import type { CellInputHandle } from './cellInputHandle';

interface MathInputProps {
  value: string;
  onChange: (latex: string, mathJSON: any) => void;
  onEnter?: () => void;
  /** Backspace in the empty field; returns true if the cell was deleted. */
  onBackspaceEmpty?: () => boolean;
  autoFocus?: boolean;
  ref?: Ref<CellInputHandle>;
}

/**
 * Restores \placeholder{} in empty subscript/superscript or fraction braces
 * so MathLive's native placeholder boxes remain visible when a block is empty.
 */
function normalizeLatexPlaceholders(latex: string): string {
  return latex
    .replace(/_\{(\s*)\}/g, '_{\\placeholder{}}')
    .replace(/\^\{(\s*)\}/g, '^{\\placeholder{}}')
    .replace(/\\frac\{(\s*)\}/g, '\\frac{\\placeholder{}}');
}

/**
 * Injects CSS fallbacks into MathLive shadowRoot for empty subscript/superscript bounds
 * and forces ALL brackets/fences to render in solid, 100% opacity text color.
 */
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
        border: 1px dashed color-mix(in srgb, var(--color-primary) 70%, transparent) !important;
        border-radius: 2px !important;
        vertical-align: middle !important;
        box-sizing: border-box !important;
      }
      .ML__menu-toggle,
      .ML__menu-toggle-button,
      button[aria-label*="menu" i],
      button[title*="menu" i] {
        display: none !important;
        visibility: hidden !important;
        opacity: 0 !important;
        pointer-events: none !important;
      }

      /* Force ALL brackets, delimiters, and smart fences to match regular text color with 100% opacity */
      .ML__fence,
      .ML__smart-fence,
      .ML__open,
      .ML__close,
      .ML__delim,
      .ML__left,
      .ML__right,
      [data-atom-type="fence"],
      [data-atom-type="leftright"] {
        color: inherit !important;
        opacity: 1 !important;
        filter: none !important;
      }

      .ML__smart-fence {
        --smart-fence-color: inherit !important;
        color: inherit !important;
        opacity: 1 !important;
      }

      svg.ML__delim-svg path {
        fill: currentColor !important;
        stroke: currentColor !important;
        opacity: 1 !important;
      }
    `;
    mf.shadowRoot.appendChild(style);
  }
}



export default function MathInput({ value, onChange, onEnter, onBackspaceEmpty, autoFocus, ref }: MathInputProps) {
  const mfRef = useRef<MathfieldElement>(null);

  useImperativeHandle(ref, () => ({
    focusAt(caret) {
      const mf = mfRef.current;
      if (!mf) return;
      mf.focus();
      mf.position = caret === 'end' ? mf.lastOffset : 0;
    },
  }), []);

  // Parents pass inline callbacks; keep the latest in refs so the listener
  // effect below never re-runs (re-running it used to cancel a pending
  // debounced edit). autoFocus is honoured once, on mount.
  const onChangeRef = useRef(onChange);
  const onEnterRef = useRef(onEnter);
  const onBackspaceEmptyRef = useRef(onBackspaceEmpty);
  const autoFocusOnMountRef = useRef(autoFocus);
  useEffect(() => {
    onChangeRef.current = onChange;
    onEnterRef.current = onEnter;
    onBackspaceEmptyRef.current = onBackspaceEmpty;
  });

  // Sync value from props when Mathfield is not focused
  useEffect(() => {
    const mf = mfRef.current;
    if (mf && mf.value !== value) {
      if (document.activeElement !== mf) {
        mf.value = value;
      }
    }
  }, [value]);

  // Initial Mathfield configuration. A layout effect, so a new cell is
  // configured and focused in the same task as the click or Enter that made
  // it: keys typed straight afterwards land in the field instead of being
  // lost while a timer waited (it used to focus 50 ms after mount).
  useLayoutEffect(() => {
    const mf = mfRef.current;
    if (!mf) return;

    let focusFrame: number | null = null;
    if (autoFocusOnMountRef.current) {
      // mf.focus() marks the field focused at once but moves DOM focus to its
      // hidden keyboard sink only in a later setTimeout (MathLive 0.110,
      // _Mathfield.onFocus), and keys pressed before then are dropped. So
      // focus the sink here too. Retry for a few frames if MathLive is not
      // set up yet.
      let tries = 0;
      const focusNow = () => {
        focusFrame = null;
        mf.focus();
        mf.shadowRoot?.querySelector<HTMLElement>('.ML__keyboard-sink')?.focus({ preventScroll: true });
        const sinkFocused = !!mf.shadowRoot?.activeElement;
        if (!sinkFocused && ++tries < 10) focusFrame = requestAnimationFrame(focusNow);
      };
      focusNow();
    }


    mf.macros = {
      ...(mf.macros || {})
    };

    // MathLive turns "!=" into \ne as you type, which makes "x!=y" (x
    // factorial equals y) an inequality. Croissant draws no inequalities, so
    // drop that shortcut; \ne stays available from the keyboard.
    const { '!=': _notEqual, ...defaultShortcuts } = mf.inlineShortcuts || {};
    mf.inlineShortcuts = {
      ...defaultShortcuts,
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
    (mf as any).menuToggle = 'hidden';

    injectShadowBoundsStyles(mf);
    const styleTimer = window.setTimeout(() => injectShadowBoundsStyles(mf), 100);

    // Custom virtual keyboard layouts (Linear Algebra & Calculus)
    if (typeof window !== 'undefined' && (window as any).mathVirtualKeyboard) {
      const kv = (window as any).mathVirtualKeyboard;
      try {
        kv.layouts = [
          'numeric',
          'symbols',
          {
            id: 'linear-algebra',
            label: 'Lin Alg',
            tooltip: 'Linear Algebra & Matrices',
            rows: [
              [
                {
                  latex: '\\begin{bmatrix} a & b \\\\ c & d \\end{bmatrix}',
                  insert: '\\begin{bmatrix} 0 & -1 \\\\ 1 & 0 \\end{bmatrix}',
                  tooltip: '2×2 Transformation Matrix',
                  aside: '2×2 Matrix',
                  width: 1.5,
                  class: 'matrix-keycap small'
                },
                {
                  latex: '\\begin{bmatrix} 1 & 0 \\\\ 0 & 1 \\end{bmatrix}',
                  insert: '\\begin{bmatrix} 1 & 0 \\\\ 0 & 1 \\end{bmatrix}',
                  tooltip: '2×2 Identity Matrix',
                  aside: 'Identity',
                  width: 1.5,
                  class: 'matrix-keycap small'
                },
                {
                  latex: '\\begin{bmatrix} v_x \\\\ v_y \\end{bmatrix}',
                  insert: '\\begin{bmatrix} -y \\\\ x \\end{bmatrix}',
                  tooltip: '2D Vector Field',
                  aside: 'Vector Field',
                  width: 1.5,
                  class: 'matrix-keycap small'
                },
                {
                  latex: '\\begin{vmatrix} a & b \\\\ c & d \\end{vmatrix}',
                  insert: '\\begin{vmatrix} a & b \\\\ c & d \\end{vmatrix}',
                  tooltip: 'Matrix Determinant',
                  aside: 'Determinant',
                  width: 1.5,
                  class: 'matrix-keycap small'
                },
              ],
              [
                {
                  latex: '\\begin{bmatrix} a & b & c \\\\ d & e & f \\\\ g & h & i \\end{bmatrix}',
                  insert: '\\begin{bmatrix} 1 & 0 & 0 \\\\ 0 & 1 & 0 \\\\ 0 & 0 & 1 \\end{bmatrix}',
                  tooltip: '3×3 Matrix',
                  aside: '3×3 Matrix',
                  width: 2.0,
                  class: 'matrix-keycap small'
                },
                {
                  latex: '\\begin{bmatrix} x \\\\ y \\\\ z \\end{bmatrix}',
                  insert: '\\begin{bmatrix} x \\\\ y \\\\ z \\end{bmatrix}',
                  tooltip: '3D Vector',
                  aside: '3D Vector',
                  width: 1.75,
                  class: 'matrix-keycap small'
                },
                {
                  latex: '\\vec{a} \\cdot \\vec{b}',
                  insert: '\\cdot',
                  tooltip: 'Dot Product (·)',
                  aside: 'Dot Product',
                  width: 1.5,
                  class: 'small'
                },
                {
                  latex: '\\vec{a} \\times \\vec{b}',
                  insert: '\\times',
                  tooltip: 'Cross Product (×)',
                  aside: 'Cross Product',
                  width: 1.5,
                  class: 'small'
                },
              ]
            ]
          },
          {
            id: 'calculus',
            label: 'Calculus',
            tooltip: 'Calculus & Analysis',
            rows: [
              [
                {
                  latex: '\\int_{a}^{b}',
                  insert: '\\int_{#?}^{#?} #? \\, d#?',
                  tooltip: 'Definite Integral (with limits)',
                  aside: 'Definite Integral',
                  width: 1.5,
                  class: 'small'
                },
                {
                  latex: '\\int',
                  insert: '\\int #? \\, d#?',
                  tooltip: 'Indefinite Integral',
                  aside: 'Indefinite Integral',
                  width: 1.5,
                  class: 'small'
                },
                {
                  latex: '\\frac{d}{dx}',
                  insert: '\\frac{d}{d#?} #?',
                  tooltip: 'Derivative (d/dx)',
                  aside: 'Derivative',
                  width: 1.5,
                  class: 'small'
                },
                {
                  latex: '\\frac{\\partial}{\\partial x}',
                  insert: '\\frac{\\partial}{\\partial #?} #?',
                  tooltip: 'Partial Derivative (∂/∂x)',
                  aside: 'Partial Derivative',
                  width: 1.5,
                  class: 'small'
                },
              ],
              [
                {
                  latex: '\\lim_{x \\to x_0}',
                  insert: '\\lim_{#? \\to #?} #?',
                  tooltip: 'Limit (lim x→x₀)',
                  aside: 'Limit',
                  width: 1.5,
                  class: 'small'
                },
                {
                  latex: '\\sum_{i=1}^{n}',
                  insert: '\\sum_{#?=#?}^{#?} #?',
                  tooltip: 'Summation Series (∑)',
                  aside: 'Summation',
                  width: 1.5,
                  class: 'small'
                },
                {
                  latex: '\\prod_{i=1}^{n}',
                  insert: '\\prod_{#?=#?}^{#?} #?',
                  tooltip: 'Product Series (∏)',
                  aside: 'Product',
                  width: 1.5,
                  class: 'small'
                },
                {
                  latex: '\\infty',
                  insert: '\\infty',
                  tooltip: 'Infinity (∞)',
                  aside: 'Infinity',
                  width: 1.5,
                  class: 'small'
                },
              ]
            ]
          },
          'alphabetic',
          'greek'
        ];
      } catch {}
    }


    return () => {
      if (focusFrame !== null) cancelAnimationFrame(focusFrame);
      clearTimeout(styleTimer);
    };
  }, []);

  // Handle Input and Keydown Events
  useEffect(() => {
    const mf = mfRef.current;
    if (!mf) return;

    // Debounced edit delivery. Flushed (not dropped) on Enter, blur and
    // cleanup, so a pending edit always reaches the parent.
    const deliverEdit = ({ latex, latexExpanded }: { latex: string; latexExpanded: string }) => {
      const isUnbalanced = hasUnbalancedLatexBrackets(latex);
      const mathJSON = isUnbalanced ? null : parseLatexToMathJSON(latexExpanded);
      onChangeRef.current(latex, mathJSON);
    };
    const pendingEdit = createFlushableDebounce<{ latex: string; latexExpanded: string }>(
      300,
      deliverEdit
    );
    const flushPendingEdit = pendingEdit.flush;

    const materializeCurrentValue = () => {
      const latex = mf.value;
      let materialized = materializeGhostFences(latex);
      materialized = convertVectorOrMatrixToBmatrix(materialized);
      if (materialized !== latex) {
        mf.value = materialized;
        const latexExpanded = mf.getValue('latex-expanded') || materialized;
        const mathJSON = parseLatexToMathJSON(latexExpanded);
        pendingEdit.cancel();
        onChangeRef.current(materialized, mathJSON);
      }
    };

    const handleInput = () => {
      let latex = mf.value;
      const normalized = normalizeLatexPlaceholders(latex);

      if (normalized !== latex) {
        const selection = mf.selection;
        mf.value = normalized;
        try {
          mf.selection = selection;
        } catch {}
        latex = normalized;
      }

      const latexExpanded = mf.getValue('latex-expanded') || latex;

      pendingEdit.schedule({ latex, latexExpanded });
    };

    const handleKeydown = (ev: Event) => {
      const e = ev as KeyboardEvent;
      if (e.key === 'Enter') {
        flushPendingEdit();
        materializeCurrentValue();
        onEnterRef.current?.();
      }
    };

    // Depth and LaTeX of every atom, by model offset (bigOperatorBackspace.ts).
    const readAtoms = (): AtomFact[] => {
      const atoms: AtomFact[] = [];
      for (let offset = 0; offset <= mf.lastOffset; offset++) {
        const info = mf.getElementInfo(offset);
        atoms.push({ depth: info?.depth ?? -1, latex: info?.latex });
      }
      return atoms;
    };

    // Shift+Left from just right of a fraction, root, matrix, bracket pair or
    // bounded operator selects the whole block, instead of entering it.
    // Capture phase for the same reason as the Backspace handler below.
    const handleShiftLeftCapture = (ev: Event) => {
      const e = ev as KeyboardEvent;
      if (e.key !== 'ArrowLeft' || !e.shiftKey || e.isComposing || e.altKey || e.ctrlKey || e.metaKey) return;
      const { ranges, direction } = mf.selection;
      if (ranges.length !== 1) return;
      const [start, end] = ranges[0];
      const [anchor, focus] = direction === 'backward' ? [end, start] : [start, end];
      const next = planShiftLeft(readAtoms(), anchor, focus);
      if (!next) return;
      e.preventDefault();
      e.stopPropagation();
      mf.selection = { ranges: [[next[1], next[0]]], direction: 'backward' };
    };

    // Backspace around \int, \sum, \prod... with bounds. Registered in the
    // capture phase: MathLive handles keys on a textarea inside its shadow
    // root, so a bubbling listener on the host would run after MathLive has
    // already moved the caret into the bounds.
    const handleBackspaceCapture = (ev: Event) => {
      const e = ev as KeyboardEvent;
      if (e.key !== 'Backspace' || e.isComposing || e.altKey || e.ctrlKey || e.metaKey || e.shiftKey) return;

      // Empty field (no placeholders either): delete the cell. Ignored on
      // auto-repeat so holding Backspace to clear a cell stops at that cell.
      if (mf.value === '') {
        if (!e.repeat && onBackspaceEmptyRef.current?.()) {
          e.preventDefault();
          e.stopPropagation();
          // The cell is going away: drop any pending edit rather than let the
          // unmount flush deliver it for a deleted id.
          pendingEdit.cancel();
        }
        return;
      }

      const { ranges } = mf.selection;
      if (ranges.length !== 1) return;
      const plan = planBigOperatorBackspace(readAtoms(), ranges[0]);
      if (!plan) return;

      e.preventDefault();
      e.stopPropagation();

      // Select the operator atom (bounds included). On the first press that
      // is all; otherwise delete it, and the caret lands where it was.
      mf.selection = { ranges: [plan.range], direction: 'forward' };
      if (plan.selectOnly) return;
      mf.executeCommand('deleteBackward');
      if (plan.replacement) {
        mf.insert(plan.replacement, { format: 'latex', selectionMode: 'after' });
      }

      pendingEdit.cancel();
      const latex = mf.value;
      deliverEdit({ latex, latexExpanded: mf.getValue('latex-expanded') || latex });
    };

    const handleBlur = () => {
      flushPendingEdit();
      materializeCurrentValue();
    };

    mf.addEventListener('input', handleInput);
    mf.addEventListener('keydown', handleKeydown);
    mf.addEventListener('keydown', handleBackspaceCapture, { capture: true });
    mf.addEventListener('keydown', handleShiftLeftCapture, { capture: true });
    mf.addEventListener('blur', handleBlur);
    mf.addEventListener('focusout', handleBlur);
    mf.addEventListener('change', handleBlur);

    return () => {
      flushPendingEdit();
      mf.removeEventListener('input', handleInput);
      mf.removeEventListener('keydown', handleKeydown);
      mf.removeEventListener('keydown', handleBackspaceCapture, { capture: true });
      mf.removeEventListener('keydown', handleShiftLeftCapture, { capture: true });
      mf.removeEventListener('blur', handleBlur);
      mf.removeEventListener('focusout', handleBlur);
      mf.removeEventListener('change', handleBlur);
    };
  }, []);

  return React.createElement('math-field', {
    ref: mfRef,
    'math-mode-space': '\\ ',
    'math-virtual-keyboard-policy': 'manual',
    style: {
      width: '100%',
      backgroundColor: 'transparent',
      border: 'none',
      outline: 'none',
      color: 'inherit',
      fontSize: '18px',
      padding: '0px'
    }
  });
}
