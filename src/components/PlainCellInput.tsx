import React, { useRef, useEffect } from 'react';

interface PlainCellInputProps {
  value: string;
  onChange: (value: string) => void;
  onEnter?: () => void;
  autoFocus?: boolean;
}

/**
 * Lightweight Plain Text cell for unformatted notes, descriptions, and logs.
 * Bypasses Markdown compilation and MathLive parsing for maximum performance and zero clutter.
 *
 * Enter = create new cell below. Shift+Enter = newline.
 */
export default function PlainCellInput({ value, onChange, onEnter, autoFocus }: PlainCellInputProps) {
  const textareaRef = useRef<HTMLTextAreaElement>(null);

  const resizeTextarea = () => {
    requestAnimationFrame(() => {
      if (textareaRef.current) {
        textareaRef.current.style.height = 'auto';
        textareaRef.current.style.height = `${Math.max(48, textareaRef.current.scrollHeight)}px`;
      }
    });
  };

  // autoFocus is a one-shot request honoured on mount only (new cells).
  const autoFocusOnMountRef = useRef(autoFocus);
  useEffect(() => {
    if (textareaRef.current) {
      if (autoFocusOnMountRef.current) textareaRef.current.focus();
      resizeTextarea();
    }
  }, []);

  const handleKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    // Enter (no Shift) = create new cell below and move focus
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      if (onEnter) onEnter();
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
        placeholder="Type plain text notes or logs... (Shift+Enter for newline)"
        className="w-full bg-transparent border-none outline-none focus:outline-none focus:ring-0 text-text-primary font-sans text-xs sm:text-sm p-1 leading-relaxed min-h-[48px] resize-none select-text placeholder:text-text-secondary/50"
      />
    </div>
  );
}
