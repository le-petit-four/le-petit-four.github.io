import React, { useEffect, useImperativeHandle, useLayoutEffect, useRef, type Ref } from 'react';
import '../engine/mathliveSetup';
import type { MathfieldElement } from 'mathlive';
import { hasUnbalancedLatexBrackets, parseLatexToMathJSON } from '../engine/evaluator';
import { materializeGhostFences, closeGhostFences, convertVectorOrMatrixToBmatrix } from '../engine/latexUtils';
import { createFlushableDebounce } from '../hooks/flushableDebounce';
import {
  emptySlotArguments,
  planBackspace,
  planDelete,
  planCaretIntoNewBlock,
  planEmptySlotsInNewBlock,
  planShiftLeft,
  planShiftRight,
  planLoneSelectedPlaceholder,
  slotStarts,
  type AtomFact,
} from '../engine/mathEditing';
import { buildInlineShortcuts, opensKeyboardWithCell, SMART_MODE, SMART_SUPERSCRIPT } from '../engine/mathFieldOptions';
import type { CellInputHandle } from './cellInputHandle';
import { isImeKey } from '../../../shared/ime';

interface MathInputProps {
  value: string;
  onChange: (latex: string, mathJSON: any) => void;
  onEnter?: () => void;
  /** Backspace in the empty field; returns true if the cell was deleted. */
  onBackspaceEmpty?: () => boolean;
  autoFocus?: boolean;
  ref?: Ref<CellInputHandle>;
}

/** Keyboard keys insert empty slots, not placeholders, as shortcuts do (D1). */
function withEmptySlots(layouts: unknown[]): unknown[] {
  return layouts.map((layout) => {
    if (typeof layout !== 'object' || layout === null || !('rows' in layout)) return layout;
    const { rows } = layout as { rows: Array<Array<{ insert?: string }>> };
    return {
      ...layout,
      rows: rows.map((row) => row.map((key) => (key.insert ? { ...key, insert: emptySlotArguments(key.insert) } : key))),
    };
  });
}

/**
 * CSS that MathLive's parts API cannot reach, injected into the field's
 * shadow root: the empty-slot box (docs/math-editing.md, D1), a hidden menu
 * toggle, and brackets in solid text color.
 */
function injectShadowStyles(mf: MathfieldElement) {
  if (mf && mf.shadowRoot && !mf.shadowRoot.querySelector('style[data-croissant-style]')) {
    const style = document.createElement('style');
    style.setAttribute('data-croissant-style', 'true');
    style.textContent = `
      /* Empty slots (docs/math-editing.md, D1). MathLive draws an empty
         branch with zero width, so an empty root, fraction part, script or
         bound was invisible. In its DOM an empty branch is a span whose only
         child is the branch's empty "first" atom (plus the caret span when
         the caret is in it); draw that atom as a dashed box. In a
         selection MathLive wraps each first atom in its own .ML__selected
         span, filled slot or not, so a wrapped one counts only when the
         wrapper is alone in its slot. Tied to MathLive 0.110's markup:
         check it when MathLive is upgraded (docs/math-editing.md). */
      span:not(.ML__base):not(.ML__selected) > span[data-atom-id]:empty:only-child,
      span:not(.ML__base) > span.ML__selected:only-child > span[data-atom-id]:empty:only-child,
      span:not(.ML__base) > span[data-atom-id]:empty:first-child:has(+ .ML__caret:last-child) {
        display: inline-block;
        /* Below a root's bar (about 0.57em up for an empty root). */
        width: 0.5em;
        height: 0.5em;
        vertical-align: 0;
        border: 1px dashed color-mix(in srgb, var(--color-primary) 70%, transparent);
        border-radius: 2px;
        box-sizing: border-box;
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
  // debounced edit). autoFocus is honored once, on mount.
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
      if (opensKeyboardWithCell()) (window as any).mathVirtualKeyboard?.show({ animate: true });
    }


    mf.macros = {
      ...(mf.macros || {})
    };

    mf.inlineShortcuts = buildInlineShortcuts(mf.inlineShortcuts || {});

    mf.smartFence = true;
    // Smart mode guesses when a run of letters is prose and switches the
    // field to text mode: "sqrt" became \text{sqrt} in an upright font before
    // its shortcut could fire, and everything typed after it (x/x, x^0.5)
    // stayed text, which Cortex rejects as "incompatible type". A math cell
    // is always math; notes have their own cell types.
    mf.smartMode = SMART_MODE;
    // Smart superscript leaves an exponent after one digit, so "x^0.5" came
    // out as x^0 times .5. Leave the exponent with Right, as in Desmos.
    mf.smartSuperscript = SMART_SUPERSCRIPT;
    (mf as any).menuToggle = 'hidden';
    // No MathLive context menu: it offers text mode, colors and other
    // things a cell does not support.
    (mf as any).menuItems = [];

    injectShadowStyles(mf);
    const styleTimer = window.setTimeout(() => injectShadowStyles(mf), 100);

    // Custom virtual keyboard layouts (Linear Algebra & Calculus)
    if (typeof window !== 'undefined' && (window as any).mathVirtualKeyboard) {
      const kv = (window as any).mathVirtualKeyboard;
      try {
        kv.layouts = withEmptySlots([
          'numeric',
          'symbols',
          {
            id: 'linear-algebra',
            label: 'Lin alg',
            tooltip: 'Linear algebra & matrices',
            rows: [
              [
                {
                  latex: '\\begin{bmatrix} a & b \\\\ c & d \\end{bmatrix}',
                  insert: '\\begin{bmatrix} 0 & -1 \\\\ 1 & 0 \\end{bmatrix}',
                  tooltip: '2×2 transformation matrix',
                  aside: '2×2 Matrix',
                  width: 1.5,
                  class: 'matrix-keycap small'
                },
                {
                  latex: '\\begin{bmatrix} 1 & 0 \\\\ 0 & 1 \\end{bmatrix}',
                  insert: '\\begin{bmatrix} 1 & 0 \\\\ 0 & 1 \\end{bmatrix}',
                  tooltip: '2×2 identity matrix',
                  aside: 'Identity',
                  width: 1.5,
                  class: 'matrix-keycap small'
                },
                {
                  latex: '\\begin{bmatrix} v_x \\\\ v_y \\end{bmatrix}',
                  insert: '\\begin{bmatrix} -y \\\\ x \\end{bmatrix}',
                  tooltip: '2D vector field',
                  aside: 'Vector field',
                  width: 1.5,
                  class: 'matrix-keycap small'
                },
                {
                  latex: '\\begin{vmatrix} a & b \\\\ c & d \\end{vmatrix}',
                  insert: '\\begin{vmatrix} a & b \\\\ c & d \\end{vmatrix}',
                  tooltip: 'Matrix determinant',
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
                  tooltip: 'Dot product (·)',
                  aside: 'Dot product',
                  width: 1.5,
                  class: 'small'
                },
                {
                  latex: '\\vec{a} \\times \\vec{b}',
                  insert: '\\times',
                  tooltip: 'Cross product (×)',
                  aside: 'Cross product',
                  width: 1.5,
                  class: 'small'
                },
              ]
            ]
          },
          {
            id: 'calculus',
            label: 'Calculus',
            tooltip: 'Calculus & analysis',
            rows: [
              [
                {
                  latex: '\\int_{a}^{b}',
                  insert: '\\int_{#?}^{#?} #? \\, d#?',
                  tooltip: 'Definite integral (with limits)',
                  aside: 'Definite integral',
                  width: 1.5,
                  class: 'small'
                },
                {
                  latex: '\\int',
                  insert: '\\int #? \\, d#?',
                  tooltip: 'Indefinite integral',
                  aside: 'Indefinite integral',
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
                  tooltip: 'Partial derivative (∂/∂x)',
                  aside: 'Partial derivative',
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
                  tooltip: 'Summation series (∑)',
                  aside: 'Summation',
                  width: 1.5,
                  class: 'small'
                },
                {
                  latex: '\\prod_{i=1}^{n}',
                  insert: '\\prod_{#?=#?}^{#?} #?',
                  tooltip: 'Product series (∏)',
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
        ]);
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
    const deliverEdit = ({ latex: fieldLatex, latexExpanded }: { latex: string; latexExpanded: string }) => {
      // An opened bracket (D7) counts as closed until the field commits it.
      const latex = closeGhostFences(fieldLatex);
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

    const deliverLater = () => {
      const latex = mf.value;
      pendingEdit.schedule({ latex, latexExpanded: mf.getValue('latex-expanded') || latex });
    };

    // Depth and LaTeX of every atom, by model offset (engine/mathEditing.ts).
    // A ghost closing bracket (faint, typed by MathLive, not by the user)
    // serializes as the real one, so it is read from the rendered field: the
    // pair whose right edge is a ghost's right edge.
    const readAtoms = (): AtomFact[] => {
      const atoms: AtomFact[] = [];
      const ghosts = [...(mf.shadowRoot?.querySelectorAll('.ML__smart-fence__close') ?? [])].map((el) =>
        el.getBoundingClientRect(),
      );
      for (let offset = 0; offset <= mf.lastOffset; offset++) {
        const info = mf.getElementInfo(offset);
        const atom: AtomFact = { depth: info?.depth ?? -1, latex: info?.latex };
        const b = info?.bounds;
        if (b && ghosts.length > 0 && info?.latex?.startsWith('\\left')) {
          atom.ghostClose = ghosts.some((g) => Math.abs(g.right - b.right) < 1 && g.top < b.bottom && g.bottom > b.top);
        }
        atoms.push(atom);
      }
      return atoms;
    };

    // MathLive sends input events late and in a batch, after later keys may
    // have moved the caret (Right out of a new root). An input event whose
    // value was already handled, by a key (keydown below) or by a planned
    // edit, must not place the caret again; only an insertion with no key
    // behind it (the virtual keyboard) does.
    let applyingPlan = false;
    let handledValue: string | null = null;

    // A block just inserted (a shortcut such as "sqrt", a keyboard key)
    // gets the caret in its first empty slot (docs/math-editing.md, P2).
    const placeCaretInNewBlock = () => {
      if (mf.selection.ranges.length !== 1) return;
      const cleanup = planEmptySlotsInNewBlock(readAtoms(), mf.selection.ranges[0]);
      if (cleanup) {
        applyingPlan = true;
        mf.selection = { ranges: [cleanup.range], direction: 'forward' };
        mf.insert(cleanup.latex, { format: 'latex', selectionMode: 'after' });
        applyingPlan = false;
      }
      const caret = planCaretIntoNewBlock(readAtoms(), mf.selection.ranges[0]);
      if (caret !== null) {
        mf.position = caret;
        return;
      }
      // "/" leaves a selected placeholder in the denominator.
      const lone = planLoneSelectedPlaceholder(readAtoms(), mf.selection.ranges[0]);
      if (lone) {
        applyingPlan = true;
        mf.selection = { ranges: [lone.range], direction: 'forward' };
        mf.insert(lone.latex, { format: 'latex', selectionMode: 'after' });
        applyingPlan = false;
        const slot = slotStarts(readAtoms(), mf.position)[lone.slot];
        if (slot !== undefined) mf.position = slot;
      }
    };

    const handleInput = (ev: Event) => {
      const inputType = (ev as InputEvent).inputType ?? '';
      const alreadyHandled = applyingPlan || mf.value === handledValue;
      if (!alreadyHandled && !inputType.startsWith('delete') && !inputType.startsWith('history')) {
        placeCaretInNewBlock();
      }
      deliverLater();
    };

    // Noted in the capture phase, before MathLive handles the key:
    // - the mode: typing a LaTeX command after a backslash ("\sqrt") puts the
    //   field in LaTeX mode until Enter, Tab or Space completes it, and
    //   MathLive is back in math mode by the time handleKeydown runs;
    // - the value, to tell whether the key changed it.
    let keyStartedInLatexMode = false;
    let valueBeforeKey = '';
    const handleKeyCapture = () => {
      keyStartedInLatexMode = mf.mode === 'latex';
      valueBeforeKey = mf.value;
    };

    const handleKeydown = (ev: Event) => {
      const e = ev as KeyboardEvent;
      const completedCommand = keyStartedInLatexMode && mf.mode !== 'latex';
      keyStartedInLatexMode = false;
      if (completedCommand) {
        // MathLive leaves the completed command selected (\sqrt{}); the
        // caret belongs in its first slot. The Enter that completes a
        // command does not also make a new cell.
        placeCaretInNewBlock();
        handledValue = mf.value;
        deliverLater();
        return;
      }
      // MathLive applies an inline shortcut ("sqrt") or makes a fraction
      // ("/") while handling the key, before this bubbling listener runs, and
      // leaves the new block selected; put the caret in it now, before the
      // next key. (MathLive's own input events for it come later, in a
      // batch, after a fast Right may already have left the block: they are
      // ignored through handledValue.) Only when this key changed the value:
      // a plain character is inserted after keydown (handleSinkInput), and a
      // caret that was simply right of an empty block must stay there.
      if (e.key.length === 1 && !e.ctrlKey && !e.metaKey && !e.altKey && mf.value !== valueBeforeKey) {
        placeCaretInNewBlock();
      }
      handledValue = mf.value;
      // Mid-composition, Enter only commits the typed letters to this field.
      if (e.key === 'Enter' && !isImeKey(e)) {
        flushPendingEdit();
        materializeCurrentValue();
        onEnterRef.current?.();
      }
    };

    // Shift+Left or Shift+Right onto a fraction, root, matrix, bracket pair
    // or bounded operator selects the whole block instead of entering it.
    // Capture phase for the same reason as the Backspace handler below.
    const handleShiftArrowCapture = (ev: Event) => {
      const e = ev as KeyboardEvent;
      if ((e.key !== 'ArrowLeft' && e.key !== 'ArrowRight') || !e.shiftKey) return;
      if (isImeKey(e) || e.altKey || e.ctrlKey || e.metaKey) return;
      const { ranges, direction } = mf.selection;
      if (ranges.length !== 1) return;
      const [start, end] = ranges[0];
      const [anchor, focus] = direction === 'backward' ? [end, start] : [start, end];
      const atoms = readAtoms();
      const next = e.key === 'ArrowLeft' ? planShiftLeft(atoms, anchor, focus) : planShiftRight(atoms, anchor, focus);
      if (!next) return;
      e.preventDefault();
      e.stopPropagation();
      mf.selection = e.key === 'ArrowLeft'
        ? { ranges: [[next[1], next[0]]], direction: 'backward' }
        : { ranges: [[next[0], next[1]]], direction: 'forward' };
    };

    // Backspace and forward Delete around blocks (engine/mathEditing.ts,
    // planBackspace and planDelete).
    // Registered in the capture phase: MathLive handles keys on an element
    // inside its shadow root, so a bubbling listener on the host would run
    // after MathLive had already acted.
    const handleDeleteKeyCapture = (ev: Event) => {
      const e = ev as KeyboardEvent;
      if (e.key !== 'Backspace' && e.key !== 'Delete') return;
      if (isImeKey(e) || e.altKey || e.ctrlKey || e.metaKey || e.shiftKey) return;

      // Empty field (no placeholders either): delete the cell. Ignored on
      // auto-repeat so holding Backspace to clear a cell stops at that cell.
      if (mf.value === '') {
        if (e.key === 'Backspace' && !e.repeat && onBackspaceEmptyRef.current?.()) {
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
      const plan = e.key === 'Delete' ? planDelete(readAtoms(), ranges[0]) : planBackspace(readAtoms(), ranges[0]);
      if (!plan) return;

      e.preventDefault();
      e.stopPropagation();

      if (plan.kind === 'move') {
        mf.position = plan.caret;
        if (!plan.then) return;
        // MathLive's own deletion from the new caret (D7: through a ghost bracket).
        mf.executeCommand(plan.then);
        handledValue = mf.value;
        pendingEdit.cancel();
        deliverEdit({ latex: mf.value, latexExpanded: mf.getValue('latex-expanded') || mf.value });
        return;
      }
      // plan.caret 'placeholder' selects the empty base it inserts (D6).
      // Replace the block through the model, so undo and the caret stay
      // right: select it, then delete it or insert what it becomes.
      applyingPlan = true;
      mf.selection = { ranges: [plan.range], direction: 'forward' };
      if (plan.latex) {
        mf.insert(plan.latex, { format: 'latex', selectionMode: plan.caret });
        if (plan.caretAt !== undefined) mf.position = plan.caretAt;
      } else {
        mf.executeCommand('deleteBackward');
      }
      applyingPlan = false;
      handledValue = mf.value;
      pendingEdit.cancel();
      const latex = mf.value;
      deliverEdit({ latex, latexExpanded: mf.getValue('latex-expanded') || latex });
    };

    const handleBlur = () => {
      flushPendingEdit();
      materializeCurrentValue();
    };

    // Plain typed characters reach MathLive through its hidden keyboard
    // sink's input event, after keydown (shortcuts do not; see
    // handleKeydown). Mark the result handled, so the host's late input
    // events for it do not move the caret.
    const sink = mf.shadowRoot?.querySelector<HTMLElement>('.ML__keyboard-sink') ?? null;
    const handleSinkInput = () => {
      handledValue = mf.value;
    };

    // A click focuses the field through MathLive, which moves DOM focus to
    // its hidden keyboard sink only 60 ms later (as in the autofocus note
    // above); keys typed in between went to the page. Focus the sink now.
    const handlePointerDown = () => {
      if (mf.hasFocus()) sink?.focus({ preventScroll: true });
    };

    // On a touch screen the math keyboard comes with the cell and leaves when
    // focus moves out of the math cells. The delay lets focus settle: MathLive
    // blurs and refocuses the field by itself, and Enter moves to a new cell.
    const handleTap = () => {
      if (opensKeyboardWithCell()) (window as any).mathVirtualKeyboard?.show({ animate: true });
    };
    const handleFocusLeft = () => {
      if (!opensKeyboardWithCell()) return;
      window.setTimeout(() => {
        // The formulas in a note are read-only math fields that can take focus.
        if (document.activeElement?.matches('math-field:not([read-only])')) return;
        (window as any).mathVirtualKeyboard?.hide({ animate: true });
      }, 300);
    };

    mf.addEventListener('click', handleTap);
    mf.addEventListener('focusout', handleFocusLeft);
    mf.addEventListener('input', handleInput);
    mf.addEventListener('keydown', handleKeyCapture, { capture: true });
    mf.addEventListener('keydown', handleKeydown);
    mf.addEventListener('keydown', handleDeleteKeyCapture, { capture: true });
    mf.addEventListener('keydown', handleShiftArrowCapture, { capture: true });
    mf.addEventListener('pointerdown', handlePointerDown);
    sink?.addEventListener('input', handleSinkInput);
    mf.addEventListener('blur', handleBlur);
    mf.addEventListener('focusout', handleBlur);
    mf.addEventListener('change', handleBlur);

    return () => {
      flushPendingEdit();
      mf.removeEventListener('click', handleTap);
      mf.removeEventListener('focusout', handleFocusLeft);
      mf.removeEventListener('input', handleInput);
      mf.removeEventListener('keydown', handleKeyCapture, { capture: true });
      mf.removeEventListener('keydown', handleKeydown);
      mf.removeEventListener('keydown', handleDeleteKeyCapture, { capture: true });
      mf.removeEventListener('keydown', handleShiftArrowCapture, { capture: true });
      mf.removeEventListener('pointerdown', handlePointerDown);
      sink?.removeEventListener('input', handleSinkInput);
      mf.removeEventListener('blur', handleBlur);
      mf.removeEventListener('focusout', handleBlur);
      mf.removeEventListener('change', handleBlur);
    };
  }, []);

  return React.createElement('math-field', {
    ref: mfRef,
    'math-mode-space': '\\ ',
    'math-virtual-keyboard-policy': 'manual', // see opensKeyboardWithCell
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
