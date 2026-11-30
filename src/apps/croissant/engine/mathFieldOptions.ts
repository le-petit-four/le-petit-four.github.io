/**
 * Editing options for a math cell's MathLive field. Kept free of MathLive
 * and React so the choices can be unit tested (MathLive does not define its
 * element under test).
 */

/** A MathLive inline shortcut: replacement LaTeX, or one with a condition. */
export type InlineShortcut = string | { value: string; after?: string };

/**
 * Off. Smart mode switches the field to text mode when typed letters look
 * like a word, so "sqrt" became `\text{sqrt}` (upright, not math) and whatever
 * followed stayed text.
 */
export const SMART_MODE = false;

/**
 * Off. Smart superscript leaves an exponent after a single digit, so typing
 * `x^0.5` produced `x^0 .5`.
 */
export const SMART_SUPERSCRIPT = false;

import { emptySlotArguments } from './mathEditing';

/** MathLive default shortcuts that a grapher's input would trip over. */
export const DROPPED_SHORTCUTS = ['xx', 'xin', 'mm', 'cm', 'km', 'kg', 'ft', 'mi', 'inch'] as const;

/**
 * The shortcuts that fire as you type, without a backslash: MathLive's
 * defaults (`sqrt`, `cbrt`, `pi`, `theta`, `floor`...) with Croissant's
 * changes.
 */
export function buildInlineShortcuts(
  defaults: Record<string, InlineShortcut>
): Record<string, InlineShortcut> {
  // MathLive turns "!=" into \ne as you type, which makes "x!=y" (x
  // factorial equals y) an inequality. Croissant draws no inequalities, so
  // drop that shortcut; \ne stays available from the keyboard.
  //
  // Shortcuts that swallow ordinary products of x and y also go: "xx" (x
  // times x) became \times and "xin" became x \in. So do units (mm, cm,
  // km, kg, ft, mi, inch): Croissant has none, and "cm" would otherwise be
  // c times m.
  const { '!=': _notEqual, ...kept } = defaults;
  for (const name of DROPPED_SHORTCUTS) delete kept[name];
  const shortcuts: Record<string, InlineShortcut> = {
    ...kept,
    in: { value: '\\in', after: 'space' },
    int: '\\int_{}^{}',
    iint: '\\int',
    indint: '\\int',
    sum: '\\sum_{}^{}',
    prod: '\\prod_{}^{}',
    lim: '\\operatorname{lim}',
    log: '\\extoperator{log}',
    ln: '\\extoperator{ln}',
    abs: '\\left|\\right|',
  };
  // Empty slots are empty branches, not placeholders (docs/math-editing.md,
  // D1): `sqrt` inserts \sqrt{} and the caret is then put inside.
  for (const [name, value] of Object.entries(shortcuts)) {
    shortcuts[name] = typeof value === 'string'
      ? emptySlotArguments(value)
      : { ...value, value: emptySlotArguments(value.value) };
  }
  return shortcuts;
}

