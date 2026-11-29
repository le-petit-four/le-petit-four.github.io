/**
 * Backspace handling for big operators with bounds (\int, \sum, \prod, ...).
 *
 * MathLive's default Backspace, with the caret just right of `\int_{a}^{b}`,
 * moves the caret into the bounds instead of deleting the operator. The
 * functions here decide, from facts read off MathLive's public model API,
 * which range of the model to replace instead. They are pure so they can be
 * unit tested without a real math field.
 *
 * Model shape this relies on (MathLive 0.110, confirmed in mathlive.mjs):
 * every offset `0..lastOffset` names one atom, in depth-first order where an
 * atom's descendants come *before* the atom itself. Each branch (a bound, a
 * numerator, ...) starts with an invisible "first" atom whose LaTeX is the
 * empty string. A caret at offset `p` sits just right of the atom at `p`.
 * Selecting the range `[a, b]` selects the atoms at offsets `a+1..b`.
 */

/** What MathLive's `getElementInfo(offset)` tells us about one atom. */
export interface AtomFact {
  /** Tree depth; 0 for top-level atoms. */
  depth: number;
  /** LaTeX of the atom (including its bounds). `''` for a branch's "first" atom. */
  latex: string | undefined;
}

export interface BigOperatorAtom {
  /** Command name without the backslash, e.g. `int`. */
  command: string;
  /** Lower bound content, `null` when there is no subscript. */
  sub: string | null;
  /** Upper bound content, `null` when there is no superscript. */
  sup: string | null;
}

export interface BackspacePlan {
  /** Model range to replace: atoms at offsets `range[0]+1 .. range[1]`. */
  range: [number, number];
  /** LaTeX to insert in place of the range (empty: just delete). */
  replacement: string;
  /**
   * Only select the range; do not delete it. The next Backspace then deletes
   * the selection (MathLive's default), so removing a whole operator with its
   * bounds takes two presses and the user sees what will go.
   */
  selectOnly?: boolean;
}

const BIG_OPERATORS = new Set([
  'int', 'iint', 'iiint', 'oint', 'oiint', 'oiiint',
  'sum', 'prod', 'coprod',
]);

const PLACEHOLDER_RE = /\\placeholder(?:\[[^\]]*\])*\{\s*\}/g;

function skipSpaces(s: string, i: number): number {
  while (i < s.length && /\s/.test(s[i])) i++;
  return i;
}

/** Index just past the `}` matching the `{` at `open`, or -1. */
function matchBrace(s: string, open: number): number {
  let depth = 0;
  for (let i = open; i < s.length; i++) {
    const c = s[i];
    if (c === '\\') {
      i++; // skip the escaped character (\{, \}, \\ ...)
    } else if (c === '{') {
      depth++;
    } else if (c === '}') {
      depth--;
      if (depth === 0) return i + 1;
    }
  }
  return -1;
}

/** Reads a TeX argument at `i`: a braced group, a control sequence or one character. */
function readArgument(s: string, i: number): { content: string; end: number } | null {
  i = skipSpaces(s, i);
  if (i >= s.length) return null;
  const c = s[i];
  if (c === '{') {
    const end = matchBrace(s, i);
    if (end < 0) return null;
    return { content: s.slice(i + 1, end - 1), end };
  }
  if (c === '}' || c === '^' || c === '_') return null;
  if (c === '\\') {
    let j = i + 1;
    if (j < s.length && /[a-zA-Z]/.test(s[j])) {
      while (j < s.length && /[a-zA-Z]/.test(s[j])) j++;
    } else {
      j++;
    }
    return { content: s.slice(i, j), end: j };
  }
  return { content: c, end: i + 1 };
}

/** Reads a control word (`\name`) at `i`; returns the name and the index after it. */
function readControlWord(s: string, i: number): { name: string; end: number } | null {
  if (s[i] !== '\\') return null;
  let j = i + 1;
  while (j < s.length && /[a-zA-Z]/.test(s[j])) j++;
  if (j === i + 1) return null;
  return { name: s.slice(i + 1, j), end: j };
}

/**
 * Parses the LaTeX of a single atom as a big operator with at least one
 * bound: `\int_{a}^{b}`, `\int_0^1`, `\sum^{n}_{i=1}`, `\displaystyle\prod_k`,
 * `\int\limits_a^b`, optionally wrapped in one pair of braces. Returns null for
 * anything else, including a bare `\int` and ordinary scripts like `x^2`.
 */
export function parseBigOperatorAtom(latex: string | undefined): BigOperatorAtom | null {
  if (!latex) return null;
  let s = latex.trim();
  // A group atom such as `{\displaystyle\int_a^b}`.
  while (s.startsWith('{') && matchBrace(s, 0) === s.length) s = s.slice(1, -1).trim();

  let i = 0;
  let word = readControlWord(s, i);
  if (word && (word.name === 'displaystyle' || word.name === 'textstyle')) {
    i = skipSpaces(s, word.end);
    word = readControlWord(s, i);
  }
  if (!word || !BIG_OPERATORS.has(word.name)) return null;
  const command = word.name;
  i = skipSpaces(s, word.end);

  const modifier = readControlWord(s, i);
  if (modifier && ['limits', 'nolimits', 'displaylimits'].includes(modifier.name)) {
    i = skipSpaces(s, modifier.end);
  }

  let sub: string | null = null;
  let sup: string | null = null;
  while (i < s.length) {
    const mark = s[i];
    if (mark !== '_' && mark !== '^') return null;
    if ((mark === '_' && sub !== null) || (mark === '^' && sup !== null)) return null;
    const arg = readArgument(s, i + 1);
    if (!arg) return null;
    if (mark === '_') sub = arg.content;
    else sup = arg.content;
    i = skipSpaces(s, arg.end);
  }
  if (sub === null && sup === null) return null;
  return { command, sub, sup };
}

/** True when a bound is missing or holds nothing but placeholders. */
export function isEmptyBound(content: string | null): boolean {
  if (content === null) return true;
  return content.replace(PLACEHOLDER_RE, '').replace(/#\?/g, '').replace(/[\s{}]/g, '') === '';
}

function isPlaceholderLatex(latex: string | undefined): boolean {
  return !!latex && latex.includes('\\placeholder') && latex.replace(PLACEHOLDER_RE, '').trim() === '';
}

function isFirstAtom(atom: AtomFact | undefined): boolean {
  return !!atom && atom.latex === '';
}

/**
 * The offset just before the atom at `opOffset` and all its descendants,
 * so that the range `[result, opOffset]` selects exactly that atom.
 */
function offsetBefore(atoms: readonly AtomFact[], opOffset: number): number {
  const depth = atoms[opOffset].depth;
  let q = opOffset - 1;
  while (q > 0 && atoms[q].depth > depth) q--;
  return Math.max(q, 0);
}

/**
 * Decides what Backspace should do around a big operator.
 *
 * - Caret (collapsed) just right of an operator with bounds: select the
 *   operator and its bounds (`selectOnly`); the next Backspace deletes them.
 * - Caret inside an empty bound (or with that bound's placeholder selected):
 *   delete the operator. If the other bound has content, that content is
 *   kept in the operator's place (as MathLive does when deleting an empty
 *   fraction denominator); otherwise everything goes.
 * - Anything else: null, meaning "let MathLive handle it".
 *
 * `atoms[i]` describes the atom at model offset `i`; `selection` is the
 * selection's single range `[anchor, focus]` (either order).
 */
export function planBigOperatorBackspace(
  atoms: readonly AtomFact[],
  selection: readonly [number, number],
): BackspacePlan | null {
  const lo = Math.min(selection[0], selection[1]);
  const hi = Math.max(selection[0], selection[1]);
  if (lo < 0 || hi >= atoms.length) return null;

  // Case 1: caret just right of the operator: select it first.
  if (lo === hi && lo > 0 && parseBigOperatorAtom(atoms[lo].latex)) {
    return { range: [offsetBefore(atoms, lo), lo], replacement: '', selectOnly: true };
  }

  // Case 2: caret in an empty bound, or that bound's placeholder selected.
  let p: number;
  if (lo === hi) p = lo;
  else if (hi === lo + 1 && isPlaceholderLatex(atoms[hi].latex)) p = hi;
  else return null;

  const depth = atoms[p].depth;
  if (depth < 1) return null;

  // The branch holding the caret runs from its "first" atom to just before
  // the next "first" atom at this depth (the next branch) or the parent.
  let start = p;
  while (start >= 0 && !(atoms[start].depth === depth && isFirstAtom(atoms[start]))) {
    if (atoms[start].depth < depth) return null;
    start--;
  }
  if (start < 0) return null;

  let parent = -1;
  let inBranch = true;
  for (let q = start + 1; q < atoms.length; q++) {
    const atom = atoms[q];
    if (atom.depth < depth) {
      parent = q;
      break;
    }
    if (atom.depth > depth) continue; // inside a nested atom; its parent carries its latex
    if (isFirstAtom(atom)) {
      inBranch = false; // the operator's other bound
      continue;
    }
    if (inBranch && !isPlaceholderLatex(atom.latex)) return null; // bound not empty
  }
  if (parent < 0 || atoms[parent].depth !== depth - 1) return null;

  const op = parseBigOperatorAtom(atoms[parent].latex);
  if (!op) return null;

  const subEmpty = isEmptyBound(op.sub);
  const supEmpty = isEmptyBound(op.sup);
  if (!subEmpty && !supEmpty) return null; // the model and the latex disagree; leave it alone

  const replacement = subEmpty && supEmpty ? '' : (subEmpty ? op.sup! : op.sub!).trim();
  return { range: [offsetBefore(atoms, parent), parent], replacement };
}

/** True when the atom at `offset` has children (a fraction, root, matrix, fence, scripts...). */
function hasDescendants(atoms: readonly AtomFact[], offset: number): boolean {
  return offset > 0 && atoms[offset - 1].depth > atoms[offset].depth;
}

/**
 * Decides what Shift+Left should do when the selection's focus is just right
 * of a block (a fraction, root, matrix, bracket pair, bounded \int, or an
 * atom with scripts). MathLive's default moves the focus into the block, so
 * the selection ends up inside it. Selecting the whole block as one unit is
 * what the user means.
 *
 * `anchor` and `focus` are model offsets (focus is the end that moves).
 * Returns the new `[anchor, focus]`, or null to let MathLive handle the key.
 */
export function planShiftLeft(
  atoms: readonly AtomFact[],
  anchor: number,
  focus: number,
): [number, number] | null {
  if (focus <= 0 || focus >= atoms.length || anchor < 0 || anchor >= atoms.length) return null;
  // Only when the focus is at or left of the anchor, i.e. the selection grows
  // leftwards. Shrinking a rightward selection keeps MathLive's behaviour.
  if (focus > anchor) return null;
  if (!hasDescendants(atoms, focus)) return null;
  return [anchor, offsetBefore(atoms, focus)];
}
