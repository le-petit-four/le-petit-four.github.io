import React, { useState, useRef, useEffect, useLayoutEffect, useImperativeHandle, type Ref } from 'react';
import { AlertCircle } from 'lucide-react';
import type { CellInputHandle } from './cellInputHandle';
import type { CaretPlacement } from '../hooks/emptyCellBackspace';
import '../engine/mathliveSetup';
import { ce } from '../engine/computeEngine';
import { applyPairKey, applyPairBackspace, type TextEdit } from '../engine/autoPair';
import { isImeKey } from '../../../shared/ime';

declare global {
  namespace JSX {
    interface IntrinsicElements {
      'math-field': any;
    }
  }
  namespace React.JSX {
    interface IntrinsicElements {
      'math-field': any;
    }
  }
}

interface TextCellInputProps {
  value: string;
  onChange: (value: string, mode?: 'raw' | 'preview') => void;
  mode?: 'raw' | 'preview';
  onEnter?: () => void;
  /** Backspace in the empty editor; returns true if the cell was deleted. */
  onBackspaceEmpty?: () => boolean;
  autoFocus?: boolean;
  ref?: Ref<CellInputHandle>;
}

/**
 * Read-only MathLive math-field with theme shadow DOM style injection.
 */
function ReadOnlyMathField({ latex, style, className }: { latex: string; style?: React.CSSProperties; className?: string }) {
  const mfRef = useRef<any>(null);

  useEffect(() => {
    const mf = mfRef.current;
    if (mf) {
      mf.value = latex;
      mf.readOnly = true;
      if (mf.shadowRoot && !mf.shadowRoot.querySelector('style[data-readonly-theme-style]')) {
        const styleEl = document.createElement('style');
        styleEl.setAttribute('data-readonly-theme-style', 'true');
        styleEl.textContent = `
          :host, .ML__fieldcontainer, .ML__content, .ML__base, .ML__strut, .ML__text, .ML__mathlive, span {
            color: inherit !important;
            --color: currentColor !important;
          }
          svg.ML__delim-svg path {
            fill: currentColor !important;
            stroke: currentColor !important;
          }
          * {
            pointer-events: none !important;
            user-select: none !important;
          }
        `;
        mf.shadowRoot.appendChild(styleEl);
      }
    }
  }, [latex]);

  return (
    <math-field
      ref={mfRef}
      read-only
      tabIndex={-1}
      aria-hidden={true}
      className={className}
      style={{
        display: 'inline-block',
        backgroundColor: 'transparent',
        border: 'none',
        outline: 'none',
        color: 'inherit',
        userSelect: 'none',
        ...style,
      }}
    />
  );
}

/**
 * Parses Markdown with multi-line block math ($$ ... $$), fenced code blocks (``` ... ```),
 * HTML comments (<!-- ... -->), callouts, and inline math ($ ... $).
 */
function renderMarkdownWithMath(text: string) {
  if (!text) {
    return <span className="text-text-secondary/50 italic text-sm">Empty note cell (click to edit…)</span>;
  }

  // 1. Strip HTML/Markdown comments <!-- ... -->
  const cleanText = text.replace(/<!--[\s\S]*?-->/g, '');

  // 2. Tokenize by Fenced Code Blocks (```) or Multi-line Block Math ($$...$$)
  const blockRegex = /(```[\s\S]*?```|\$\$\n?[\s\S]*?\n?\$\$)/g;
  const blocks = cleanText.split(blockRegex);

  return (
    <div className="flex flex-col gap-1.5 text-text-primary text-sm leading-relaxed select-text">
      {blocks.map((block, blockIdx) => {
        if (!block) return null;

        // Multi-line or Single-line Block Math: $$ ... $$
        if (block.startsWith('$$') && block.endsWith('$$')) {
          const latex = block.slice(2, -2).trim();
          return (
            <div key={`block-math-${blockIdx}`} className="my-2 p-3 bg-surface/80 border border-primary/30 rounded-xl shadow-2xs text-center flex items-center justify-center overflow-x-auto text-primary">
              <ReadOnlyMathField latex={latex} style={{ fontSize: '16px' }} />
            </div>
          );
        }

        // Fenced Code Blocks: ```lang ... ```
        if (block.startsWith('```') && block.endsWith('```')) {
          const inner = block.slice(3, -3);
          const firstNewline = inner.indexOf('\n');
          let lang = '';
          let code = inner;
          if (firstNewline !== -1) {
            lang = inner.slice(0, firstNewline).trim().toLowerCase();
            code = inner.slice(firstNewline + 1);
          }

          if (lang === 'math' || lang === 'latex') {
            return (
              <div key={`code-math-${blockIdx}`} className="my-2 p-3 bg-surface/80 border border-primary/30 rounded-xl shadow-2xs text-center flex items-center justify-center overflow-x-auto text-primary">
                <ReadOnlyMathField latex={code.trim()} style={{ fontSize: '16px' }} />
              </div>
            );
          }

          return (
            <pre key={`code-block-${blockIdx}`} className="my-2 p-3 bg-background/90 border border-border/60 rounded-xl font-mono text-xs text-text-primary overflow-x-auto whitespace-pre-wrap">
              <code>{code}</code>
            </pre>
          );
        }

        // Regular Markdown lines
        const lines = block.split('\n');

        return (
          <React.Fragment key={`block-text-${blockIdx}`}>
            {lines.map((line, lineIdx) => {
              const trimmed = line.trim();

              // Headers
              if (trimmed.startsWith('# ')) {
                return (
                  <h1 key={lineIdx} className="text-lg font-serif font-semibold text-text-primary mt-1 mb-0.5">
                    {renderInlineContent(trimmed.slice(2))}
                  </h1>
                );
              }
              if (trimmed.startsWith('## ')) {
                return (
                  <h2 key={lineIdx} className="text-base font-bold text-primary mt-1 mb-0.5 border-b border-border/40 pb-0.5">
                    {renderInlineContent(trimmed.slice(3))}
                  </h2>
                );
              }
              if (trimmed.startsWith('### ')) {
                return (
                  <h3 key={lineIdx} className="text-sm font-semibold text-primary mt-0.5">
                    {renderInlineContent(trimmed.slice(4))}
                  </h3>
                );
              }

              // Callouts / Blockquotes
              if (trimmed.startsWith('> ')) {
                const content = trimmed.slice(2);
                const isNote = content.startsWith('[!NOTE]') || content.startsWith('[!IMPORTANT]');
                const cleanContent = isNote ? content.replace(/\[!(NOTE|IMPORTANT|WARNING)\]\s*/, '') : content;
                return (
                  <div key={lineIdx} className="pl-3 py-1.5 my-1 border-l-3 border-primary/70 bg-primary/10 rounded-r-lg text-text-primary text-xs font-medium">
                    {renderInlineContent(cleanContent)}
                  </div>
                );
              }

              // Bullet lists
              if (trimmed.startsWith('- ') || trimmed.startsWith('* ')) {
                return (
                  <div key={lineIdx} className="flex items-start gap-2 pl-2">
                    <span className="text-primary font-bold text-xs mt-0.5">•</span>
                    <span>{renderInlineContent(trimmed.slice(2))}</span>
                  </div>
                );
              }

              // Blank lines
              if (!trimmed) {
                return <div key={lineIdx} className="h-1" />;
              }

              // Standard paragraph
              return (
                <p key={lineIdx} className="m-0">
                  {renderInlineContent(line)}
                </p>
              );
            })}
          </React.Fragment>
        );
      })}
    </div>
  );
}

/**
 * Renders inline math ($...$) and bold/inline code markup.
 */
function renderInlineContent(text: string): React.ReactNode[] {
  const parts: React.ReactNode[] = [];
  // Regex splitting by math $...$ or $$...$$
  // Negative lookahead protects currency like $5, $10.50 from being parsed as math
  const mathRegex = /(\$\$.*?\$\$|\$(?!\d+(?:\.\d+)?(?:\s|$|[,;!?])).*?\$)/g;

  const tokens = text.split(mathRegex);

  tokens.forEach((token, idx) => {
    if (!token) return;

    if (token.startsWith('$$') && token.endsWith('$$')) {
      const latex = token.slice(2, -2);
      parts.push(
        <span key={idx} className="inline-block my-0.5 px-2 py-0.5 bg-surface-hover rounded-md border border-border/40 font-mono text-primary">
          <ReadOnlyMathField latex={latex} />
        </span>
      );
    } else if (token.startsWith('$') && token.endsWith('$')) {
      const latex = token.slice(1, -1);
      parts.push(
        <span key={idx} className="inline-block px-1 font-mono text-primary font-semibold">
          <ReadOnlyMathField latex={latex} />
        </span>
      );
    } else {
      // Process simple bold (**text**) and code (`text`)
      const boldParts = token.split(/(\*\*.*?\*\*|`.*?`)/g);
      boldParts.forEach((bToken, bIdx) => {
        if (bToken.startsWith('**') && bToken.endsWith('**')) {
          parts.push(
            <strong key={`${idx}-b-${bIdx}`} className="font-semibold text-text-primary">
              {bToken.slice(2, -2)}
            </strong>
          );
        } else if (bToken.startsWith('`') && bToken.endsWith('`')) {
          parts.push(
            <code key={`${idx}-c-${bIdx}`} className="px-1.5 py-0.5 bg-surface-hover rounded border border-border/40 font-mono text-xs text-primary">
              {bToken.slice(1, -1)}
            </code>
          );
        } else {
          parts.push(<span key={`${idx}-t-${bIdx}`}>{bToken}</span>);
        }
      });
    }
  });

  return parts;
}

interface LaTeXSuggestion {
  command: string;
  label: string;
  template: string;
  cursorOffset: number;
  description: string;
  category: 'calculus' | 'algebra' | 'matrix' | 'greek' | 'symbol';
}

const LATEX_AUTOCOMPLETE_DATABASE: LaTeXSuggestion[] = [
  { command: '\\frac', label: '\\frac{a}{b}', template: '\\frac{a}{b}', cursorOffset: 6, description: 'Fraction', category: 'algebra' },
  { command: '\\dfrac', label: '\\dfrac{a}{b}', template: '\\dfrac{a}{b}', cursorOffset: 7, description: 'Display fraction', category: 'algebra' },
  { command: '\\int', label: '\\int_{a}^{b}', template: '\\int_{a}^{b} ', cursorOffset: 6, description: 'Definite integral', category: 'calculus' },
  { command: '\\iint', label: '\\iint', template: '\\iint ', cursorOffset: 6, description: 'Double integral', category: 'calculus' },
  { command: '\\iiint', label: '\\iiint', template: '\\iiint ', cursorOffset: 7, description: 'Triple integral', category: 'calculus' },
  { command: '\\oint', label: '\\oint_{C}', template: '\\oint_{C} ', cursorOffset: 7, description: 'Contour integral', category: 'calculus' },
  { command: '\\sum', label: '\\sum_{i=1}^{n}', template: '\\sum_{i=1}^{n} ', cursorOffset: 7, description: 'Summation', category: 'calculus' },
  { command: '\\prod', label: '\\prod_{i=1}^{n}', template: '\\prod_{i=1}^{n} ', cursorOffset: 8, description: 'Product', category: 'calculus' },
  { command: '\\lim', label: '\\lim_{x \\to 0}', template: '\\lim_{x \\to 0} ', cursorOffset: 7, description: 'Limit', category: 'calculus' },
  { command: '\\sqrt', label: '\\sqrt{x}', template: '\\sqrt{x}', cursorOffset: 6, description: 'Square root', category: 'algebra' },
  { command: '\\partial', label: '\\partial', template: '\\partial ', cursorOffset: 9, description: 'Partial derivative', category: 'calculus' },
  { command: '\\nabla', label: '\\nabla', template: '\\nabla ', cursorOffset: 7, description: 'Nabla / del', category: 'calculus' },
  { command: '\\sin', label: '\\sin(x)', template: '\\sin(x)', cursorOffset: 5, description: 'Sine', category: 'algebra' },
  { command: '\\cos', label: '\\cos(x)', template: '\\cos(x)', cursorOffset: 5, description: 'Cosine', category: 'algebra' },
  { command: '\\tan', label: '\\tan(x)', template: '\\tan(x)', cursorOffset: 5, description: 'Tangent', category: 'algebra' },
  { command: '\\begin{bmatrix}', label: '\\begin{bmatrix}', template: '\\begin{bmatrix} a & b \\\\ c & d \\end{bmatrix}', cursorOffset: 17, description: 'Bracket matrix', category: 'matrix' },
  { command: '\\begin{pmatrix}', label: '\\begin{pmatrix}', template: '\\begin{pmatrix} a & b \\\\ c & d \\end{pmatrix}', cursorOffset: 17, description: 'Parentheses matrix', category: 'matrix' },
  { command: '\\begin{cases}', label: '\\begin{cases}', template: '\\begin{cases} x & \\text{if } x > 0 \\\\ -x & \\text{otherwise} \\end{cases}', cursorOffset: 14, description: 'Piecewise cases', category: 'algebra' },
  { command: '\\alpha', label: '\\alpha', template: '\\alpha ', cursorOffset: 7, description: 'Alpha', category: 'greek' },
  { command: '\\beta', label: '\\beta', template: '\\beta ', cursorOffset: 6, description: 'Beta', category: 'greek' },
  { command: '\\theta', label: '\\theta', template: '\\theta ', cursorOffset: 7, description: 'Theta', category: 'greek' },
  { command: '\\pi', label: '\\pi', template: '\\pi ', cursorOffset: 4, description: 'Pi', category: 'greek' },
  { command: '\\infty', label: '\\infty', template: '\\infty ', cursorOffset: 7, description: 'Infinity', category: 'symbol' },
  { command: '\\cdot', label: '\\cdot', template: '\\cdot ', cursorOffset: 6, description: 'Dot product', category: 'symbol' },
  { command: '\\vec', label: '\\vec{v}', template: '\\vec{v}', cursorOffset: 5, description: 'Vector arrow', category: 'algebra' },
];

/**
 * Validates Markdown syntax and systematically checks math blocks using Cortex-JS Compute Engine.
 */
function validateMarkdownSyntax(text: string): { status: 'valid' | 'warning'; message?: string } {
  if (!text.trim()) {
    return { status: 'valid' };
  }

  // Count occurrences of $$ vs $
  const blockMatches = text.match(/\$\$/g) || [];
  if (blockMatches.length % 2 !== 0) {
    return { status: 'warning', message: 'Unclosed block math ($$)' };
  }

  // Count single $ (excluding $$)
  const singleDollarText = text.replace(/\$\$/g, '');
  const inlineMatches = singleDollarText.match(/\$/g) || [];
  if (inlineMatches.length % 2 !== 0) {
    return { status: 'warning', message: 'Unclosed inline math ($)' };
  }

  // Count **
  const boldMatches = text.match(/\*\*/g) || [];
  if (boldMatches.length % 2 !== 0) {
    return { status: 'warning', message: 'Unclosed bold (**)' };
  }

  // Count HTML comments
  const openComments = (text.match(/<!--/g) || []).length;
  const closeComments = (text.match(/-->/g) || []).length;
  if (openComments !== closeComments) {
    return { status: 'warning', message: 'Unclosed comment (<!--)' };
  }

  // Systematic parsing using Cortex-JS Compute Engine
  const mathBlocks = text.match(/(\$\$[\s\S]*?\$\$|\$.*?\$)/g) || [];
  for (const mathBlock of mathBlocks) {
    const rawLatex = mathBlock.startsWith('$$') ? mathBlock.slice(2, -2).trim() : mathBlock.slice(1, -1).trim();
    if (!rawLatex) continue;
    try {
      const parsed = ce.parse(rawLatex);
      if (parsed.json && Array.isArray(parsed.json) && parsed.json[0] === 'Error') {
        return { status: 'warning', message: `Cortex-JS syntax error in math block` };
      }
    } catch {
      return { status: 'warning', message: 'Invalid LaTeX math syntax' };
    }
  }

  return { status: 'valid' };
}

export default function TextCellInput({ value, onChange, mode = 'raw', onEnter, onBackspaceEmpty, autoFocus, ref }: TextCellInputProps) {
  const [currentMode, setCurrentMode] = useState<'raw' | 'preview'>(mode);
  const [showLivePreview, setShowLivePreview] = useState<boolean>(false);
  const textareaRef = useRef<HTMLTextAreaElement>(null);

  // Caret to restore after a programmatic edit. Applied in a layout effect,
  // i.e. synchronously after React commits the new value and before the next
  // keystroke can be handled (requestAnimationFrame was too late).
  const pendingSelectionRef = useRef<[number, number] | null>(null);
  useLayoutEffect(() => {
    const pending = pendingSelectionRef.current;
    const textarea = textareaRef.current;
    if (pending && textarea) {
      pendingSelectionRef.current = null;
      textarea.setSelectionRange(pending[0], pending[1]);
    }
  });

  const applyEdit = (edit: TextEdit) => {
    const textarea = textareaRef.current;
    if (edit.value === value) {
      textarea?.setSelectionRange(edit.selectionStart, edit.selectionEnd);
      return;
    }
    pendingSelectionRef.current = [edit.selectionStart, edit.selectionEnd];
    onChange(edit.value, 'raw');
  };

  const resizeTextarea = () => {
    requestAnimationFrame(() => {
      if (textareaRef.current) {
        textareaRef.current.style.height = 'auto';
        textareaRef.current.style.height = `${Math.max(65, textareaRef.current.scrollHeight)}px`;
      }
    });
  };

  // Autocomplete state
  const [autocomplete, setAutocomplete] = useState<{
    isVisible: boolean;
    query: string;
    triggerStart: number;
    selectedIndex: number;
    suggestions: LaTeXSuggestion[];
  }>({
    isVisible: false,
    query: '',
    triggerStart: 0,
    selectedIndex: 0,
    suggestions: [],
  });

  // Sync mode prop if changed externally
  useEffect(() => {
    if (mode && mode !== currentMode) {
      setCurrentMode(mode);
    }
  }, [mode, currentMode]);

  // Focus is a one-shot request: on mount for a newly created cell, or when
  // the user switches from preview back to the editor. It is never a standing
  // prop, so leaving the cell (Done, Escape, clicking elsewhere) is not undone.
  // null: no pending request; 'mount': autofocus without moving the caret.
  const focusOnRawRef = useRef<CaretPlacement | 'mount' | null>(autoFocus ? 'mount' : null);

  const focusTextarea = (caret: CaretPlacement | 'mount') => {
    const textarea = textareaRef.current;
    if (!textarea) return;
    textarea.focus();
    if (caret !== 'mount') {
      const offset = caret === 'end' ? textarea.value.length : 0;
      textarea.setSelectionRange(offset, offset);
    }
  };

  useEffect(() => {
    if (currentMode === 'raw' && textareaRef.current) {
      const pending = focusOnRawRef.current;
      if (pending) {
        focusOnRawRef.current = null;
        focusTextarea(pending);
      }
      resizeTextarea();
    }
  }, [currentMode]);

  const enterEditMode = (caret: CaretPlacement | 'mount' = 'mount') => {
    focusOnRawRef.current = caret;
    setCurrentMode('raw');
    onChange(value, 'raw');
  };

  // A focus request from the row: focus the editor, switching a previewed
  // note back to raw mode first (the textarea only exists in raw mode).
  // No dependency list: the handle is rebuilt each render so it always sees
  // the current mode, value and onChange.
  useImperativeHandle(ref, () => ({
    focusAt(caret) {
      if (currentMode === 'raw') focusTextarea(caret);
      else enterEditMode(caret);
    },
  }));

  const leaveEditMode = () => {
    setCurrentMode('preview');
    setAutocomplete(prev => ({ ...prev, isVisible: false }));
    onChange(value, 'preview');
    textareaRef.current?.blur();
  };

  const updateAutocompleteState = (textVal: string, cursorIndex: number) => {
    const textBeforeCursor = textVal.slice(0, cursorIndex);
    const match = textBeforeCursor.match(/\\([a-zA-Z]*)$/);

    if (match) {
      const triggerQuery = match[0];
      const matches = LATEX_AUTOCOMPLETE_DATABASE.filter(s =>
        s.command.toLowerCase().startsWith(triggerQuery.toLowerCase()) ||
        s.label.toLowerCase().startsWith(triggerQuery.toLowerCase())
      );

      if (matches.length > 0) {
        setAutocomplete({
          isVisible: true,
          query: triggerQuery,
          triggerStart: cursorIndex - triggerQuery.length,
          selectedIndex: 0,
          suggestions: matches,
        });
        return;
      }
    }

    if (autocomplete.isVisible) {
      setAutocomplete(prev => ({ ...prev, isVisible: false }));
    }
  };

  const applySuggestion = (suggestion: LaTeXSuggestion) => {
    const textarea = textareaRef.current;
    if (!textarea) return;

    const { triggerStart } = autocomplete;
    const currentCursor = textarea.selectionStart;

    const newValue = value.slice(0, triggerStart) + suggestion.template + value.slice(currentCursor);
    const newCursorPos = triggerStart + suggestion.cursorOffset;

    textarea.focus();
    applyEdit({ value: newValue, selectionStart: newCursorPos, selectionEnd: newCursorPos });
    setAutocomplete(prev => ({ ...prev, isVisible: false }));
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    // An input method owns Enter, Escape and the arrows while it is composing.
    if (isImeKey(e)) return;
    const textarea = textareaRef.current;
    if (!textarea) return;

    const { selectionStart, selectionEnd } = textarea;
    const hasSelection = selectionStart !== selectionEnd;
    const key = e.key;

    // Handle active autocomplete popover keyboard navigation
    if (autocomplete.isVisible && autocomplete.suggestions.length > 0) {
      if (key === 'ArrowDown') {
        e.preventDefault();
        setAutocomplete(prev => ({
          ...prev,
          selectedIndex: (prev.selectedIndex + 1) % prev.suggestions.length,
        }));
        return;
      }
      if (key === 'ArrowUp') {
        e.preventDefault();
        setAutocomplete(prev => ({
          ...prev,
          selectedIndex: (prev.selectedIndex - 1 + prev.suggestions.length) % prev.suggestions.length,
        }));
        return;
      }
      if (key === 'Tab' || (key === 'Enter' && !e.metaKey && !e.ctrlKey && !e.shiftKey)) {
        e.preventDefault();
        applySuggestion(autocomplete.suggestions[autocomplete.selectedIndex]);
        return;
      }
      if (key === 'Escape') {
        e.preventDefault();
        setAutocomplete(prev => ({ ...prev, isVisible: false }));
        return;
      }
    }

    // Backspace in an empty note deletes the cell (not on auto-repeat, so
    // holding Backspace to clear a note does not delete the cells above).
    if (
      key === 'Backspace' && !e.repeat &&
      !e.shiftKey && !e.altKey && !e.ctrlKey && !e.metaKey &&
      textarea.value === '' && onBackspaceEmpty?.()
    ) {
      e.preventDefault();
      return;
    }

    // Enter (no modifiers or Ctrl/Cmd): create new cell below and move focus
    // Shift+Enter: natural newline (default textarea behavior, no interception)
    if (key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      setAutocomplete(prev => ({ ...prev, isVisible: false }));
      if (onEnter) onEnter();
      return;
    }

    if (key === 'Escape') {
      e.preventDefault();
      leaveEditMode();
      return;
    }

    // Auto-pairing, selection wrapping and type-through for $ ( [ { ` *
    if (!e.metaKey && !e.ctrlKey && !e.altKey) {
      const pairEdit = applyPairKey(value, selectionStart, selectionEnd, key);
      if (pairEdit) {
        e.preventDefault();
        applyEdit(pairEdit);
        return;
      }
    }

    // Backspace between an empty pair removes both characters
    if (key === 'Backspace' && !hasSelection) {
      const backspaceEdit = applyPairBackspace(value, selectionStart, selectionEnd);
      if (backspaceEdit) {
        e.preventDefault();
        applyEdit(backspaceEdit);
      }
    }
  };

  const lintResult = validateMarkdownSyntax(value);

  // Rendered Preview Mode: Distraction-free textbook rendering with double-click to edit
  if (currentMode === 'preview') {
    return (
      <div
        onDoubleClick={() => enterEditMode()}
        className="w-full min-h-[36px] py-1 px-1.5 cursor-default rounded-lg hover:bg-surface-hover/20 transition-colors"
        title="Double-click to edit"
      >
        {renderMarkdownWithMath(value)}
      </div>
    );
  }

  // Raw Editor Mode: Full-cell borderless JetBrains Mono editor with dedicated top action bar
  return (
    <div className="w-full relative flex flex-col group/text-cell">
      {/* Dedicated Top Action Toolbar */}
      <div className="w-full flex items-center justify-between gap-1.5 pb-1 opacity-75 hover:opacity-100 focus-within:opacity-100 transition-opacity border-b border-border/20 mb-1">
        <div className="flex items-center gap-1.5 min-w-0">
          {lintResult.status === 'warning' && lintResult.message && (
            <span title={lintResult.message} className="flex items-center gap-1 min-w-0 px-1.5 py-0.5 rounded font-mono text-[9px] font-semibold text-text-primary bg-citron/20 border border-citron/40">
              <AlertCircle size={10} className="shrink-0" aria-hidden="true" />
              <span className="truncate">{lintResult.message}</span>
            </span>
          )}
        </div>

        <div className="flex items-center gap-1.5 shrink-0">
          <button
            type="button"
            onClick={() => setShowLivePreview(prev => !prev)}
            className={`px-2 py-0.5 rounded text-[10px] font-mono font-semibold transition-all cursor-pointer shadow-2xs ${
              showLivePreview ? 'bg-primary/25 text-primary border border-primary/40' : 'text-text-secondary hover:text-text-primary bg-surface-hover/80 border border-border/40'
            }`}
          >
            {showLivePreview ? 'Hide live preview' : 'Live preview'}
          </button>
          <button
            type="button"
            onClick={leaveEditMode}
            className="px-2 py-0.5 rounded text-[10px] font-mono font-semibold text-text-secondary hover:text-text-primary bg-surface-hover/80 border border-border/40 transition-all cursor-pointer shadow-2xs"
          >
            Done
          </button>
        </div>
      </div>

      <textarea
        ref={textareaRef}
        aria-label="Markdown note editor"
        value={value}
        onChange={(e) => {
          const newValue = e.target.value;
          onChange(newValue, 'raw');
          updateAutocompleteState(newValue, e.target.selectionStart);
          resizeTextarea();
        }}
        onKeyUp={() => {
          if (textareaRef.current) {
            updateAutocompleteState(value, textareaRef.current.selectionStart);
          }
        }}
        onKeyDown={handleKeyDown}
        placeholder="Type Markdown notes or math (e.g. # Title, - Note, $y=\sin(x)$)… Shift+Enter for newline"
        className="w-full bg-transparent border-none outline-none focus:outline-none focus:ring-0 text-text-primary font-mono text-xs sm:text-sm p-1 leading-relaxed tracking-tight min-h-[60px] resize-none select-text"
      />

      {/* Real-Time Live Math & Markdown Preview Container */}
      {showLivePreview && (
        <div className="mt-2 p-2.5 border-t border-primary/30 text-xs text-text-primary bg-primary/5 rounded-xl overflow-x-auto">
          {renderMarkdownWithMath(value)}
        </div>
      )}

      {/* Floating LaTeX autocomplete Popover */}
      {autocomplete.isVisible && autocomplete.suggestions.length > 0 && (
        <div className="absolute top-10 left-1 z-50 bg-surface/95 backdrop-blur-md border border-primary/40 rounded-xl shadow-2xl p-1.5 flex flex-col gap-1 max-h-[190px] w-[260px] overflow-y-auto font-mono text-xs">
          <div className="px-2 py-0.5 text-[9px] uppercase tracking-wider text-primary font-semibold border-b border-border/30">
            LaTeX autocomplete (Tab / Enter)
          </div>
          {autocomplete.suggestions.map((s, idx) => (
            <button
              key={s.command + s.label}
              type="button"
              onMouseDown={(e) => {
                e.preventDefault();
                applySuggestion(s);
              }}
              className={`flex items-center justify-between px-2 py-1.5 rounded-lg text-left transition-all cursor-pointer ${
                idx === autocomplete.selectedIndex ? 'bg-primary/25 text-primary font-bold border border-primary/40' : 'text-text-primary hover:bg-surface-hover/70'
              }`}
            >
              <span className="font-mono text-primary font-medium">{s.label}</span>
              <span className="text-[10px] text-text-secondary/80 font-sans">{s.description}</span>
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
