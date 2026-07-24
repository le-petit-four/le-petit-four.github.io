import React, { useEffect, useRef } from 'react';
import 'mathlive';
import type { MathfieldElement } from 'mathlive';
import { hasUnbalancedLatexBrackets } from '../engine/evaluator';
import { materializeGhostFences } from '../engine/latexUtils';

interface MathInputProps {
  value: string;
  onChange: (latex: string, mathJSON: any) => void;
  onEnter?: () => void;
  autoFocus?: boolean;
}

/**
 * Pure helper to parse LaTeX into MathJSON using Cortex ComputeEngine if available.
 */
function parseLatexToMathJSON(latex: string): any {
  try {
    if (typeof window !== 'undefined' && (window as any).MathfieldElement && (window as any).MathfieldElement.computeEngine) {
      const ce = (window as any).MathfieldElement.computeEngine;
      return ce.parse(latex).json;
    }
  } catch {
    // Ignore parse errors or invalid math
  }
  return null;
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
        border: 1px dashed rgba(167, 139, 250, 0.7) !important;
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



export default function MathInput({ value, onChange, onEnter, autoFocus }: MathInputProps) {
  const mfRef = useRef<MathfieldElement>(null);

  // Sync value from props when Mathfield is not focused
  useEffect(() => {
    const mf = mfRef.current;
    if (mf && mf.value !== value) {
      if (document.activeElement !== mf) {
        mf.value = value;
      }
    }
  }, [value]);

  // Initial Mathfield configuration & font directory setup
  useEffect(() => {
    const mf = mfRef.current;
    if (!mf) return;

    let focusTimer: number | null = null;
    if (autoFocus) {
      focusTimer = window.setTimeout(() => mf.focus(), 50);
    }

    const baseUrl = import.meta.env.BASE_URL || '/';
    (window as any).MathfieldElement.fontsDirectory = `${baseUrl.endsWith('/') ? baseUrl : baseUrl + '/'}fonts`;
    (window as any).MathfieldElement.soundsDirectory = null;

    mf.macros = {
      ...(mf.macros || {})
    };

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
                  latex: '\\begin{pmatrix} a & b \\\\ c & d \\end{pmatrix}',
                  insert: '\\begin{pmatrix} 0 & -1 \\\\ 1 & 0 \\end{pmatrix}',
                  tooltip: '2×2 Transformation Matrix',
                  aside: '2×2 Matrix',
                  width: 1.5,
                  class: 'matrix-keycap small'
                },
                {
                  latex: '\\begin{pmatrix} 1 & 0 \\\\ 0 & 1 \\end{pmatrix}',
                  insert: '\\begin{pmatrix} 1 & 0 \\\\ 0 & 1 \\end{pmatrix}',
                  tooltip: '2×2 Identity Matrix',
                  aside: 'Identity',
                  width: 1.5,
                  class: 'matrix-keycap small'
                },
                {
                  latex: '\\begin{pmatrix} v_x \\\\ v_y \\end{pmatrix}',
                  insert: '\\begin{pmatrix} -y \\\\ x \\end{pmatrix}',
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
                  latex: '\\begin{pmatrix} a & b & c \\\\ d & e & f \\\\ g & h & i \\end{pmatrix}',
                  insert: '\\begin{pmatrix} 1 & 0 & 0 \\\\ 0 & 1 & 0 \\\\ 0 & 0 & 1 \\end{pmatrix}',
                  tooltip: '3×3 Matrix',
                  aside: '3×3 Matrix',
                  width: 2.0,
                  class: 'matrix-keycap small'
                },
                {
                  latex: '\\begin{pmatrix} x \\\\ y \\\\ z \\end{pmatrix}',
                  insert: '\\begin{pmatrix} x \\\\ y \\\\ z \\end{pmatrix}',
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

    if (typeof window !== 'undefined' && (window as any).MathfieldElement && !(window as any).MathfieldElement.computeEngine) {
      import('@cortex-js/compute-engine').then(({ ComputeEngine }) => {
        const ce = new ComputeEngine();
        (window as any).MathfieldElement.computeEngine = ce;
      });
    }

    return () => {
      if (focusTimer !== null) clearTimeout(focusTimer);
      clearTimeout(styleTimer);
    };
  }, [autoFocus]);

  // Handle Input and Keydown Events
  useEffect(() => {
    const mf = mfRef.current;
    if (!mf) return;

    let debounceTimer: number | null = null;

    const materializeCurrentValue = () => {
      const latex = mf.value;
      const materialized = materializeGhostFences(latex);
      if (materialized !== latex) {
        mf.value = materialized;
        const latexExpanded = mf.getValue('latex-expanded') || materialized;
        const mathJSON = parseLatexToMathJSON(latexExpanded);
        onChange(materialized, mathJSON);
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

      if (debounceTimer !== null) {
        window.clearTimeout(debounceTimer);
      }

      debounceTimer = window.setTimeout(() => {
        const isUnbalanced = hasUnbalancedLatexBrackets(latex);
        const mathJSON = isUnbalanced ? null : parseLatexToMathJSON(latexExpanded);
        onChange(latex, mathJSON);
      }, 300);
    };

    const handleKeydown = (ev: Event) => {
      const e = ev as KeyboardEvent;
      if (e.key === 'Enter') {
        materializeCurrentValue();
        if (onEnter) onEnter();
      } else if (e.key === 'Backspace') {
        if (mf && mf.shadowRoot) {
          const caretNode = mf.shadowRoot.querySelector(
            '.ML__caret, .ML__contains-caret, .ML__selected, .ML__focused'
          ) || mf.shadowRoot.activeElement;

          if (caretNode) {
            const supContainer = caretNode.closest('.ML__sup');
            const subContainer = caretNode.closest('.ML__sub');
            const isSup = !!supContainer;
            const isSub = !!subContainer;

            // --- CASE 1: Focused inside a subscript or superscript bound ---
            if (isSup || isSub) {
              const text = (caretNode.textContent || '').trim();
              const isPlaceholder = caretNode.classList?.contains('ML__placeholder') || !!caretNode.closest('.ML__placeholder');
              const isEmptyBound = isPlaceholder || text === '' || text === '?' || text === '\\placeholder{}' || text === '​';

              if (isEmptyBound) {
                const latex = mf.value;

                // Identify position of current integral among all integrals in expression
                const allSubsups = Array.from(mf.shadowRoot.querySelectorAll('.ML__subsup'));
                const focusedSubsup = caretNode.closest('.ML__subsup');
                const intIndex = focusedSubsup ? allSubsups.indexOf(focusedSubsup) : 0;

                const matches = Array.from(
                  latex.matchAll(/(\\displaystyle)?\\int(_\{([^{}]*)\}\^\{([^{}]*)\}|\^\{([^{}]*)\}_\{([^{}]*)\})/g)
                );

                if (matches.length > 0) {
                  const match = matches[intIndex >= 0 && intIndex < matches.length ? intIndex : 0];
                  let subVal = '';
                  let supVal = '';
                  if (match[2].startsWith('_')) {
                    subVal = (match[3] || '').trim();
                    supVal = (match[4] || '').trim();
                  } else {
                    supVal = (match[5] || '').trim();
                    subVal = (match[6] || '').trim();
                  }

                  const isSupEmpty = !supVal || supVal === '\\placeholder{}' || supVal === '#?';
                  const isSubEmpty = !subVal || subVal === '\\placeholder{}' || subVal === '#?';

                  if ((isSup && isSupEmpty) || (isSub && isSubEmpty)) {
                    let survivor = '';
                    if (isSup && isSupEmpty) {
                      survivor = isSubEmpty ? '' : subVal;
                    } else if (isSub && isSubEmpty) {
                      survivor = isSupEmpty ? '' : supVal;
                    }

                    e.preventDefault();
                    e.stopPropagation();

                    const newLatex = latex.replace(match[0], survivor);
                    mf.value = newLatex;

                    const latexExpanded = mf.getValue('latex-expanded') || newLatex;
                    const mathJSON = parseLatexToMathJSON(latexExpanded);
                    onChange(newLatex, mathJSON);
                    return;
                  }
                }
              }
            }
          }
        }
      }
    };

    const handleBlur = () => {
      materializeCurrentValue();
    };

    mf.addEventListener('input', handleInput);
    mf.addEventListener('keydown', handleKeydown);
    mf.addEventListener('blur', handleBlur);
    mf.addEventListener('focusout', handleBlur);

    return () => {
      if (debounceTimer !== null) {
        window.clearTimeout(debounceTimer);
      }
      mf.removeEventListener('input', handleInput);
      mf.removeEventListener('keydown', handleKeydown);
      mf.removeEventListener('blur', handleBlur);
      mf.removeEventListener('focusout', handleBlur);
    };
  }, [onChange, onEnter, autoFocus]);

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
