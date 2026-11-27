/**
 * Auto-pairing rules for the Markdown cell editor.
 *
 * - Typing an opener with a selection wraps the selection.
 * - Typing a closer right before the same closer steps over it instead of
 *   inserting another one ("type-through"), so `$x$` stays `$x$`.
 *   Typing `$$x$$` or `**b**` key by key therefore produces exactly that text.
 * - Backspace inside an empty pair deletes both characters.
 */
export interface TextEdit {
  value: string;
  selectionStart: number;
  selectionEnd: number;
}

export const PAIRS: Record<string, string> = {
  '$': '$',
  '(': ')',
  '[': ']',
  '{': '}',
  '`': '`',
  '*': '*',
};

const CLOSERS = new Set(Object.values(PAIRS));

export function applyPairKey(value: string, selStart: number, selEnd: number, key: string): TextEdit | null {
  const hasSelection = selStart !== selEnd;
  if (!hasSelection && CLOSERS.has(key) && value[selEnd] === key) {
    return { value, selectionStart: selStart + 1, selectionEnd: selStart + 1 };
  }

  const close = PAIRS[key];
  if (close === undefined) return null;

  if (hasSelection) {
    const selected = value.slice(selStart, selEnd);
    return {
      value: value.slice(0, selStart) + key + selected + close + value.slice(selEnd),
      selectionStart: selStart + 1,
      selectionEnd: selEnd + 1,
    };
  }

  return {
    value: value.slice(0, selStart) + key + close + value.slice(selEnd),
    selectionStart: selStart + 1,
    selectionEnd: selStart + 1,
  };
}

export function applyPairBackspace(value: string, selStart: number, selEnd: number): TextEdit | null {
  if (selStart !== selEnd || selStart === 0 || selStart >= value.length) return null;
  const open = value[selStart - 1];
  if (PAIRS[open] === undefined || value[selStart] !== PAIRS[open]) return null;
  return {
    value: value.slice(0, selStart - 1) + value.slice(selStart + 1),
    selectionStart: selStart - 1,
    selectionEnd: selStart - 1,
  };
}
