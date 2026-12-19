import React, { useRef, useEffect, useImperativeHandle, type Ref } from 'react';
import type { CellInputHandle } from './cellInputHandle';
import { isImeKey } from '../../../shared/ime';

interface PlainCellInputProps {
  value: string;
  onChange: (value: string) => void;
  onEnter?: () => void;
  /** Backspace in the empty cell; returns true if the cell was deleted. */
  onBackspaceEmpty?: () => boolean;
  autoFocus?: boolean;
  ref?: Ref<CellInputHandle>;
}

/**
 * Lightweight Plain Text cell for unformatted notes, descriptions, and logs.
 * Bypasses Markdown compilation and MathLive parsing for maximum performance and zero clutter.
 *
 * Enter = create new cell below. Shift+Enter = newline. Backspace in the
 * empty cell deletes it.
 */
export default function PlainCellInput({ value, onChange, onEnter, onBackspaceEmpty, autoFocus, ref }: PlainCellInputProps) {
  const textareaRef = useRef<HTMLTextAreaElement>(null);

  useImperativeHandle(ref, () => ({
    focusAt(caret) {
      const textarea = textareaRef.current;
      if (!textarea) return;
      textarea.focus();
      const offset = caret === 'end' ? textarea.value.length : 0;
      textarea.setSelectionRange(offset, offset);
    },
  }), []);

  const resizeTextarea = () => {
    requestAnimationFrame(() => {
      if (textareaRef.current) {
        textareaRef.current.style.height = 'auto';
        textareaRef.current.style.height = `${Math.max(48, textareaRef.current.scrollHeight)}px`;
      }
    });
  };

  // autoFocus is a one-shot request honored on mount only (new cells).
  const autoFocusOnMountRef = useRef(autoFocus);
  useEffect(() => {
    if (textareaRef.current) {
      if (autoFocusOnMountRef.current) textareaRef.current.focus();
      resizeTextarea();
    }
  }, []);

  const handleKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    // An input method owns Enter, Escape and the arrows while it is composing.
    if (isImeKey(e)) return;
    // Enter (no Shift) = create new cell below and move focus
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      if (onEnter) onEnter();
      return;
    }
    // Backspace in an empty cell deletes it (not on auto-repeat, so holding
    // Backspace to clear a cell does not go on to delete the cells above).
    if (
      e.key === 'Backspace' && !e.repeat &&
      !e.shiftKey && !e.altKey && !e.ctrlKey && !e.metaKey &&
      e.currentTarget.value === '' && onBackspaceEmpty?.()
    ) {
      e.preventDefault();
    }
    // Shift+Enter = natural newline (default textarea behavior, no interception)
  };

  return (
    <div className="w-full py-0.5">
      <textarea
        ref={textareaRef}
        aria-label="Plain text note editor"
        value={value}
        onChange={(e) => {
          onChange(e.target.value);
          resizeTextarea();
        }}
        onKeyDown={handleKeyDown}
        placeholder="Type plain text notes or logs… (Shift+Enter for newline)"
        className="w-full bg-transparent border-none outline-none focus:outline-none focus:ring-0 text-text-primary font-sans text-xs sm:text-sm p-1 leading-relaxed min-h-[48px] resize-none select-text placeholder:text-text-secondary/50"
      />
    </div>
  );
}
