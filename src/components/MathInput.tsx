import React, { useEffect, useRef } from 'react';
import 'mathlive';
import type { MathfieldElement } from 'mathlive';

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
 * Injects CSS fallbacks into MathLive shadowRoot for empty subscript/superscript bounds.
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
      'ln': '\\operatorname{ln}'
    };

    mf.smartFence = true;
    mf.smartMode = true;

    injectShadowBoundsStyles(mf);
    const styleTimer = window.setTimeout(() => injectShadowBoundsStyles(mf), 100);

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
        const mathJSON = parseLatexToMathJSON(latexExpanded);
        onChange(latex, mathJSON);
      }, 300);
    };

    const handleKeydown = (ev: Event) => {
      const e = ev as KeyboardEvent;
      if (e.key === 'Enter') {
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

    mf.addEventListener('input', handleInput);
    mf.addEventListener('keydown', handleKeydown);

    return () => {
      if (debounceTimer !== null) {
        window.clearTimeout(debounceTimer);
      }
      mf.removeEventListener('input', handleInput);
      mf.removeEventListener('keydown', handleKeydown);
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
