import React, { useEffect, useRef } from 'react';
import 'mathlive';
import type { MathfieldElement } from 'mathlive';

interface MathInputProps {
  value: string;
  onChange: (latex: string, mathJSON: any) => void;
  onEnter?: () => void;
  autoFocus?: boolean;
}

export default function MathInput({ value, onChange, onEnter, autoFocus }: MathInputProps) {
  const mfRef = useRef<MathfieldElement>(null);

  useEffect(() => {
    const mf = mfRef.current;
    if (mf && mf.value !== value) {
      if (document.activeElement !== mf) {
        mf.value = value;
      }
    }
  }, [value]);

  useEffect(() => {
    const mf = mfRef.current;
    if (mf) {
      if (autoFocus) {
        setTimeout(() => mf.focus(), 50);
      }

      // We no longer use custom macros for integrals/sums to avoid deletion bugs.
      // MathLive's native smart placeholders (#?) handle structural binding natively.

      mf.inlineShortcuts = {
        ...(mf.inlineShortcuts || {}),
        // Require space for 'in' to avoid premature conflict, but trigger 'int' instantly so smartMode doesn't hijack it.
        // Use native MathLive #? smart placeholders to bundle the limits structurally with the operator.
        'in': { value: '\\in', after: 'space' },
        'int': '\\int_{#?}^{#?}',
        'sum': '\\sum_{#?}^{#?}',
        'prod': '\\prod_{#?}^{#?}',

        // Use \operatorname for logs/limits so MathLive treats them as text identifiers
        // but spaces them like operators. This allows character-by-character backspacing
        // and prevents the engine from cascading deletions when a base is deleted.
        'lim': '\\operatorname{lim}',
        'log': '\\operatorname{log}',
        'ln': '\\operatorname{ln}'
      };

      mf.smartFence = true;
      mf.smartMode = true;

      if (typeof window !== 'undefined' && (window as any).MathfieldElement && !(window as any).MathfieldElement.computeEngine) {
        import('@cortex-js/compute-engine').then(({ ComputeEngine }) => {
          // No custom dictionary needed anymore!
          const ce = new ComputeEngine();
          (window as any).MathfieldElement.computeEngine = ce;
        });
      }
    }
  }, [autoFocus]);

  useEffect(() => {
    const mf = mfRef.current;
    if (!mf) return;

    let debounceTimer: number | null = null;

    const handleInput = () => {
      const latex = mf.value;

      if (debounceTimer !== null) {
        window.clearTimeout(debounceTimer);
      }

      debounceTimer = window.setTimeout(() => {
        let mathJSON = null;
        try {
          if ((window as any).MathfieldElement && (window as any).MathfieldElement.computeEngine) {
              const ce = (window as any).MathfieldElement.computeEngine;
              mathJSON = ce.parse(latex).json;
          }
        } catch (e) {
          // Fallback or handle invalid json
        }

        onChange(latex, mathJSON);
      }, 300);
    };

    const handleKeydown = (ev: Event) => {
      const e = ev as KeyboardEvent;
      if (e.key === 'Enter') {
        if (onEnter) onEnter();
      }
    };

    mf.addEventListener('input', handleInput);
    mf.addEventListener('keydown', handleKeydown);

    return () => {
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
