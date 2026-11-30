/**
 * Editing rules for a math cell, as pure planners over MathLive's model.
 * The design, the decisions behind it and the cases it must handle are in
 * docs/math-editing.md; read that before changing a rule here.
 *
 * MathLive handles keys itself. A capture-phase key handler in
 * components/MathInput.tsx asks a planner here what to do instead, and
 * applies the plan through MathLive's public API (selection, insert,
 * executeCommand), never by rewriting the LaTeX, so the caret and undo
 * history stay intact. Planners are pure so they can be unit tested without
 * a real math field (MathLive does not run under Vitest).
 *
 * Model shape this relies on (MathLive 0.110, confirmed in mathlive.mjs and
 * by getElementInfo in a browser): every offset `0..lastOffset` names one
 * atom, in depth-first order where an atom's descendants come *before* the
 * atom itself. Each branch (a slot: a numerator, a bound, a script, a matrix
 * cell...) starts with an invisible "first" atom whose LaTeX is the empty
 * string. A caret at offset `p` sits just right of the atom at `p`, so a
 * caret on a branch's first atom is at the start of that slot. Selecting the
 * range `[a, b]` selects the atoms at offsets `a+1..b`.
 *
 * Scripts on an ordinary atom are an atom of their own after the base:
 * `x^{2}` is `x` then `^{2}` (branches: subscript, then superscript). Big
 * operators carry their bounds inside: `\int_{a}^{b}` is one atom whose
 * branches are the superscript, then the subscript.
 */

/** What MathLive's `getElementInfo(offset)` tells us about one atom. */
export interface AtomFact {
  /** Tree depth; 0 for top-level atoms. */
  depth: number;
  /** LaTeX of the atom (including its bounds). `''` for a branch's "first" atom. */
  latex: string | undefined;
  /**
   * A bracket pair whose closing bracket is a ghost: drawn faint, not typed.
   * MathLive serialises it as the real bracket, so the caller reads it from
   * the rendered field.
   */
  ghostClose?: boolean;
}

export interface BigOperatorAtom {
  /** Command name without the backslash, e.g. `int`. */
  command: string;
  /** Lower bound content, `null` when there is no subscript. */
  sub: string | null;
  /** Upper bound content, `null` when there is no superscript. */
  sup: string | null;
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

/**
 * Shift+Right, the mirror of `planShiftLeft`: when the selection grows
 * rightwards and the next atom is a block, select the whole block instead of
 * entering it. Returns the new `[anchor, focus]`, or null for MathLive.
 */
export function planShiftRight(
  atoms: readonly AtomFact[],
  anchor: number,
  focus: number,
): [number, number] | null {
  if (focus < 0 || focus >= atoms.length - 1 || anchor < 0 || anchor >= atoms.length) return null;
  if (focus < anchor) return null;
  const next = nextSibling(atoms, focus);
  if (next === null || !hasDescendants(atoms, next)) return null;
  return [anchor, next];
}

/** The atom just right of a caret at `p` in the same slot, or null at the slot's end. */
function nextSibling(atoms: readonly AtomFact[], p: number): number | null {
  const depth = atoms[p].depth;
  for (let q = p + 1; q < atoms.length; q++) {
    if (atoms[q].depth < depth) return null;
    if (atoms[q].depth === depth) return isFirstAtom(atoms[q]) ? null : q;
  }
  return null;
}

// ---------------------------------------------------------------------------
// Blocks and slots

/** The blocks Croissant has editing rules for; anything else is left to MathLive. */
export type BlockKind = 'scripts' | 'bigop' | 'frac' | 'sqrt' | 'nthroot' | 'fence' | 'matrix';

/** What kind of block an atom is, from its LaTeX (as getElementInfo reports it). */
export function blockKind(latex: string | undefined): BlockKind | null {
  if (!latex) return null;
  const s = latex.trim();
  if (s.startsWith('^') || s.startsWith('_')) return 'scripts';
  if (/^\\[dt]?frac\b/.test(s)) return 'frac';
  if (s.startsWith('\\sqrt[')) return 'nthroot';
  if (/^\\sqrt\b/.test(s)) return 'sqrt';
  if (s.startsWith('\\left')) return 'fence';
  if (s.startsWith('\\begin{')) return 'matrix';
  if (parseBigOperatorAtom(s)) return 'bigop';
  return null;
}

/** First-atom offsets of the slots of the block at `block`, in model order. */
export function slotStarts(atoms: readonly AtomFact[], block: number): number[] {
  const depth = atoms[block].depth + 1;
  const starts: number[] = [];
  for (let q = offsetBefore(atoms, block) + 1; q < block; q++) {
    if (atoms[q].depth === depth && isFirstAtom(atoms[q])) starts.push(q);
  }
  return starts;
}

/** Last offset of the slot starting at `start`. */
function slotEnd(atoms: readonly AtomFact[], start: number): number {
  const depth = atoms[start].depth;
  let q = start + 1;
  while (q < atoms.length && atoms[q].depth >= depth && !(atoms[q].depth === depth && isFirstAtom(atoms[q]))) q++;
  return q - 1;
}

/** The slot's content as LaTeX: its top-level atoms (nested blocks carry their own). */
function slotLatex(atoms: readonly AtomFact[], start: number): string {
  const depth = atoms[start].depth;
  let out = '';
  for (let q = start + 1; q <= slotEnd(atoms, start); q++) {
    if (atoms[q].depth === depth) out += atoms[q].latex ?? '';
  }
  return out;
}

/** The slot holds nothing, or only placeholders. */
function slotIsEmpty(atoms: readonly AtomFact[], start: number): boolean {
  return isEmptyBound(slotLatex(atoms, start));
}

/** The block a slot belongs to: the first atom after it one level up. */
function blockOfSlot(atoms: readonly AtomFact[], start: number): number {
  const depth = atoms[start].depth;
  for (let q = start + 1; q < atoms.length; q++) {
    if (atoms[q].depth < depth) return atoms[q].depth === depth - 1 ? q : -1;
  }
  return -1;
}

// ---------------------------------------------------------------------------
// Backspace

/**
 * What Backspace does instead of MathLive's default:
 * - `move`: put the caret at `caret`, delete nothing.
 * - `replace`: replace the block at model range `range` (atoms
 *   `range[0]+1 .. range[1]`) with `latex` (empty: delete it); the caret
 *   goes `before` or `after` what is inserted, or `placeholder` selects the
 *   placeholder in it (an empty base, D6).
 */
export type BackspacePlan =
  /** Move the caret; `then` runs MathLive's own deletion from there. */
  | { kind: 'move'; caret: number; then?: 'deleteBackward' | 'deleteForward' }
  /**
   * Replace the atoms in `range` with `latex`, leaving the caret before or
   * after it (or selecting the empty base it inserts), or at `caretAt` when
   * given (an offset in the result).
   */
  | {
      kind: 'replace';
      range: [number, number];
      latex: string;
      caret: 'before' | 'after' | 'placeholder';
      caretAt?: number;
    };

/** Opening and closing delimiters of a `\left...\right` atom, as written. */
const FENCE_OPEN_RE = /^\\left\s*(\\[a-zA-Z]+|\\[{}|]|[^\s\\])/;
const FENCE_CLOSE_RE = /\\right\s*(\\[a-zA-Z]+|\\[{}|]|[^\s\\])\s*$/;

/** `\left` and a delimiter, spaced so a command (`\lfloor`) does not run into the content. */
function leftDelimiter(delim: string, content: string): string {
  return /^\\[a-zA-Z]+$/.test(delim) && /^[a-zA-Z]/.test(content) ? `\\left${delim} ` : `\\left${delim}`;
}

/** LaTeX of an opened closing bracket: MathLive draws `\right?` as a ghost. */
export const GHOST_CLOSE = '\\right?';

/**
 * D7. Backspace just right of a bracket pair opens it: the closing bracket
 * becomes a ghost and the caret goes inside, after the content. Typing the
 * bracket again closes it there. A closing bracket that is already a ghost
 * (or invisible) is not there to delete, so Backspace acts on the content
 * instead, as if the caret were inside.
 */
function planOpenFenceRight(atoms: readonly AtomFact[], fence: number): BackspacePlan {
  const latex = atoms[fence].latex ?? '';
  const open = FENCE_OPEN_RE.exec(latex)?.[1];
  const close = FENCE_CLOSE_RE.exec(latex)?.[1];
  const end = fence - 1;
  if (!open || !close || atoms[fence].ghostClose || close === '.' || close === '?') {
    return planBackspace(atoms, [end, end]) ?? { kind: 'move', caret: end, then: 'deleteBackward' };
  }
  const start = offsetBefore(atoms, fence) + 1;
  const content = slotIsEmpty(atoms, start) ? '' : slotLatex(atoms, start);
  return {
    kind: 'replace',
    range: [offsetBefore(atoms, fence), fence],
    latex: `${leftDelimiter(open, content)}${content}${GHOST_CLOSE}`,
    caret: 'after',
    // Same atoms as before, so the content still ends at `end`.
    caretAt: end,
  };
}

/**
 * D7, mirrored for Delete just left of a bracket pair: the opening bracket
 * goes (`\left.`, which MathLive draws as nothing) and the caret goes inside,
 * before the content. An opening bracket that is already invisible: Delete
 * acts on the content.
 */
function planOpenFenceLeft(atoms: readonly AtomFact[], fence: number): BackspacePlan {
  const latex = atoms[fence].latex ?? '';
  const open = FENCE_OPEN_RE.exec(latex)?.[1];
  const close = FENCE_CLOSE_RE.exec(latex)?.[1];
  const start = offsetBefore(atoms, fence) + 1;
  if (!open || !close || open === '.' || open === '?') {
    return planDelete(atoms, [start, start]) ?? { kind: 'move', caret: start, then: 'deleteForward' };
  }
  const content = slotIsEmpty(atoms, start) ? '' : slotLatex(atoms, start);
  const closing = atoms[fence].ghostClose ? GHOST_CLOSE : `\\right${close}`;
  return {
    kind: 'replace',
    range: [offsetBefore(atoms, fence), fence],
    latex: `\\left.${content}${closing}`,
    caret: 'after',
    caretAt: start,
  };
}

/** LaTeX of a lone placeholder atom, the empty base of D6. */
export const EMPTY_BASE = '\\placeholder{}';

function isPlaceholderAtom(atom: AtomFact | undefined): boolean {
  const latex = atom?.latex ?? '';
  return latex.includes('\\placeholder') && latex.replace(PLACEHOLDER_RE, '').trim() === '';
}

/** The atom at `q` is followed, in its slot, by a scripts block (it is a base). */
function hasScripts(atoms: readonly AtomFact[], q: number): boolean {
  const next = nextSibling(atoms, q);
  return next !== null && blockKind(atoms[next].latex) === 'scripts';
}

/** A plain atom (no slots, not a placeholder) that carries scripts. */
function isPlainBase(atoms: readonly AtomFact[], q: number): boolean {
  return q > 0 && !isFirstAtom(atoms[q]) && !hasDescendants(atoms, q) && !isPlaceholderAtom(atoms[q]) && hasScripts(atoms, q);
}

/**
 * Deleting a base keeps its scripts (D6). The base at `q` becomes an empty
 * base, a placeholder drawn as a box, and it is selected, so the next
 * character typed becomes the new base (`x^2` → `▢^2` → `z^2`).
 */
function replaceBase(atoms: readonly AtomFact[], q: number): BackspacePlan {
  return { kind: 'replace', range: [offsetBefore(atoms, q), q], latex: EMPTY_BASE, caret: 'placeholder' };
}

/** The selection is exactly an empty base (a placeholder carrying scripts): its offset, or null. */
function selectedEmptyBase(atoms: readonly AtomFact[], selection: readonly [number, number]): number | null {
  const lo = Math.min(selection[0], selection[1]);
  const hi = Math.max(selection[0], selection[1]);
  if (hi !== lo + 1 || hi >= atoms.length) return null;
  return isPlaceholderAtom(atoms[hi]) && hasScripts(atoms, hi) ? hi : null;
}

/**
 * Backspace with a collapsed caret at `selection`. One rule for every block
 * (docs/math-editing.md, decisions D2 to D4):
 *
 * 1. Caret just right of a block: step into its last slot, delete nothing.
 *    (Brackets too: MathLive would break the pair instead.)
 * 2. Caret at the start of an empty slot: remove the slot. A script or a
 *    bound goes on its own; a fraction, root or bracket pair is unwrapped,
 *    keeping whatever its other slot holds; a block with nothing left goes.
 * 3. Caret at the start of a slot that has content: a root or a bracket
 *    pair is unwrapped (its content stays); in any other block the caret
 *    moves to the end of the previous slot, or out to the left of the block
 *    from its first slot. Nothing is deleted, and no script is left without
 *    its base.
 *
 * Anything else (deleting ordinary characters, a selection, blocks with no
 * rule such as `\operatorname`) returns null: MathLive's default.
 */
export function planBackspace(
  atoms: readonly AtomFact[],
  selection: readonly [number, number],
): BackspacePlan | null {
  // An empty base that is selected (just made by D6): Backspace moves on to
  // the left of it, deleting nothing, so the scripts stay on their box.
  const emptyBase = selectedEmptyBase(atoms, selection);
  if (emptyBase !== null) return { kind: 'move', caret: emptyBase - 1 };
  if (selection[0] !== selection[1]) return null;
  const p = selection[0];
  if (p < 0 || p >= atoms.length) return null;

  // D6. Right of a base with scripts (between `x` and `^2`): the base becomes
  // an empty box, selected; the scripts stay.
  if (isPlainBase(atoms, p)) return replaceBase(atoms, p);

  // 1. Right of a block: step into its last slot. A bracket pair opens (D7).
  if (!isFirstAtom(atoms[p]) && hasDescendants(atoms, p) && blockKind(atoms[p].latex)) {
    if (blockKind(atoms[p].latex) === 'fence') return planOpenFenceRight(atoms, p);
    return { kind: 'move', caret: p - 1 };
  }

  // 2 and 3. At the start of a slot.
  if (!isFirstAtom(atoms[p]) || atoms[p].depth < 1) return null;
  const block = blockOfSlot(atoms, p);
  if (block < 0) return null;
  const slots = slotStarts(atoms, block);
  let kind = blockKind(atoms[block].latex);
  if (!kind) return null;
  // MathLive keeps `\sqrt[]{x}` as a root with one slot: a square root.
  if (kind === 'nthroot' && slots.length === 1) kind = 'sqrt';
  const index = slots.indexOf(p);
  if (index < 0) return null;
  const range: [number, number] = [offsetBefore(atoms, block), block];
  const contents = slots.map((s) => (slotIsEmpty(atoms, s) ? '' : slotLatex(atoms, s)));
  const empty = contents[index] === '';
  const previousSlotEnd = index > 0 ? slots[index] - 1 : null;
  const stepOutLeft: BackspacePlan = { kind: 'move', caret: range[0] };
  const toPrevious: BackspacePlan | null =
    previousSlotEnd !== null ? { kind: 'move', caret: previousSlotEnd } : null;

  switch (kind) {
    case 'scripts': {
      if (!empty) return toPrevious ?? stepOutLeft;
      // Slot order: subscript, then superscript. A single script is the one
      // its LaTeX starts with.
      const marks = slots.length === 2 ? ['_', '^'] : [atoms[block].latex!.trim()[0]];
      const kept = slots
        .map((_, i) => (i === index ? '' : `${marks[i]}{${slotLatex(atoms, slots[i])}}`))
        .join('');
      // Caret after the script that stays (so the next Backspace steps into
      // it), or right of the base when none does.
      // The last script going takes an empty base (D6) with it.
      if (!kept && isPlaceholderAtom(atoms[range[0]]) && !isFirstAtom(atoms[range[0]])) {
        return { kind: 'replace', range: [offsetBefore(atoms, range[0]), block], latex: '', caret: 'before' };
      }
      return { kind: 'replace', range, latex: kept, caret: kept ? 'after' : 'before' };
    }
    case 'bigop': {
      if (!empty) return toPrevious ?? stepOutLeft;
      const op = parseBigOperatorAtom(atoms[block].latex)!;
      // Slot order: superscript, then subscript.
      const marks = op.sup !== null && op.sub !== null ? ['^', '_'] : [op.sup !== null ? '^' : '_'];
      const kept = slots
        .map((_, i) => (i === index ? '' : `${marks[i]}{${slotLatex(atoms, slots[i])}}`))
        .join('');
      return { kind: 'replace', range, latex: `\\${op.command}${kept}`, caret: 'after' };
    }
    case 'sqrt':
    case 'fence':
      // Unwrap; an empty one simply goes.
      return { kind: 'replace', range, latex: contents[index], caret: 'before' };
    case 'frac': {
      const other = contents[1 - index] ?? '';
      if (!empty) return toPrevious ?? stepOutLeft;
      // Empty denominator: keep the numerator, caret after it. Empty
      // numerator: keep the denominator, caret before it.
      return { kind: 'replace', range, latex: other, caret: index === 1 ? 'after' : 'before' };
    }
    case 'nthroot': {
      // Slot order: index, then radicand.
      if (index === 0 && empty) {
        return { kind: 'replace', range, latex: `\\sqrt{${contents[1]}}`, caret: 'before' };
      }
      if (index === 1 && empty && contents[0] === '') {
        return { kind: 'replace', range, latex: '', caret: 'before' };
      }
      return toPrevious ?? stepOutLeft;
    }
    case 'matrix':
      if (contents.every((c) => c === '')) return { kind: 'replace', range, latex: '', caret: 'before' };
      return toPrevious ?? stepOutLeft;
  }
}

// ---------------------------------------------------------------------------
// Forward Delete

/**
 * Forward Delete with a collapsed caret: the mirror of `planBackspace`
 * (docs/math-editing.md, D5). MathLive's default deletes a whole `x^2` or a
 * bounded integral in one press, and breaks a bracket pair into a ghost.
 *
 * 1. Caret just left of a block: step into its first slot; delete nothing.
 * 2. Caret in an empty slot: remove the slot, as Backspace does.
 * 3. Caret at the end of a slot with content: a root or a bracket pair is
 *    unwrapped (content kept); in any other block the caret moves to the
 *    start of the next slot, or out to the right of the block from its last
 *    slot. Nothing is deleted.
 *
 * Anything else returns null: MathLive's default.
 */
export function planDelete(
  atoms: readonly AtomFact[],
  selection: readonly [number, number],
): BackspacePlan | null {
  // A selected empty base: Delete moves on to the right of it (then into its
  // scripts), deleting nothing.
  const emptyBase = selectedEmptyBase(atoms, selection);
  if (emptyBase !== null) return { kind: 'move', caret: emptyBase };
  if (selection[0] !== selection[1]) return null;
  const p = selection[0];
  if (p < 0 || p >= atoms.length) return null;

  // 1. Left of a block: step into its first slot.
  const next = nextSibling(atoms, p);
  // D6. Left of a base with scripts: the base becomes an empty box, selected.
  if (next !== null && isPlainBase(atoms, next)) return replaceBase(atoms, next);
  if (next !== null) {
    if (!hasDescendants(atoms, next) || !blockKind(atoms[next].latex)) return null;
    if (blockKind(atoms[next].latex) === 'fence') return planOpenFenceLeft(atoms, next);
    return { kind: 'move', caret: offsetBefore(atoms, next) + 1 };
  }

  // 2 and 3. At the end of a slot.
  const depth = atoms[p].depth;
  if (depth < 1) return null;
  let start = p;
  while (start >= 0 && !(atoms[start].depth === depth && isFirstAtom(atoms[start]))) start--;
  if (start < 0) return null;
  // 2. An empty slot: the caret is at its start too, so Backspace's rule applies.
  if (start === p) return planBackspace(atoms, [p, p]);

  const block = blockOfSlot(atoms, start);
  if (block < 0) return null;
  const slots = slotStarts(atoms, block);
  let kind = blockKind(atoms[block].latex);
  if (!kind) return null;
  if (kind === 'nthroot' && slots.length === 1) kind = 'sqrt';
  const index = slots.indexOf(start);
  if (index < 0) return null;

  if (kind === 'sqrt' || kind === 'fence') {
    return { kind: 'replace', range: [offsetBefore(atoms, block), block], latex: slotLatex(atoms, start), caret: 'after' };
  }
  // 3. Next slot, or out to the right.
  return { kind: 'move', caret: index + 1 < slots.length ? slots[index + 1] : block };
}



/**
 * After a block is inserted (a shortcut such as `sqrt`, a command completed
 * after a backslash, a keyboard key), the caret belongs in its first empty
 * slot, not after the block or on a selected placeholder. `selection` is the
 * selection after the insertion: a caret just right of the block, or the
 * block itself selected (MathLive selects a completed command). Returns the
 * caret offset to move to, or null to leave the selection alone.
 */
export function planCaretIntoNewBlock(
  atoms: readonly AtomFact[],
  selection: readonly [number, number],
): number | null {
  const block = newBlockAt(atoms, selection);
  if (block === null) return null;
  for (let q = offsetBefore(atoms, block) + 1; q < block; q++) {
    if (isFirstAtom(atoms[q]) && slotEnd(atoms, q) === q) return q;
  }
  return null;
}

/**
 * The block a selection names after an insertion: a caret just right of it,
 * or the block selected (MathLive selects an inserted shortcut or completed
 * command as `[block - 1, block]` or `[before, block]`). Null otherwise.
 */
function newBlockAt(atoms: readonly AtomFact[], selection: readonly [number, number]): number | null {
  const lo = Math.min(selection[0], selection[1]);
  const hi = Math.max(selection[0], selection[1]);
  if (hi <= 0 || hi >= atoms.length || isFirstAtom(atoms[hi])) return null;
  if (!hasDescendants(atoms, hi) || !blockKind(atoms[hi].latex)) return null;
  if (lo !== hi && (lo < offsetBefore(atoms, hi) || lo >= hi)) return null;
  return hi;
}

/**
 * A block just inserted with placeholder atoms in its slots (MathLive's own
 * command definitions, such as `\frac` completed after a backslash, insert
 * `\frac{\placeholder{}}{\placeholder{}}`). Returns the model range of the
 * block and its LaTeX with empty slots instead, to insert in its place; then
 * `planCaretIntoNewBlock` puts the caret in the first slot. Null when there
 * is nothing to change.
 */
export function planEmptySlotsInNewBlock(
  atoms: readonly AtomFact[],
  selection: readonly [number, number],
): { range: [number, number]; latex: string } | null {
  const block = newBlockAt(atoms, selection);
  if (block === null) return null;
  const latex = atoms[block].latex ?? '';
  const emptied = emptySlotArguments(latex);
  return emptied === latex ? null : { range: [offsetBefore(atoms, block), block], latex: emptied };
}

/**
 * Slot arguments as empty branches: `\sqrt{#?}` becomes `\sqrt{}`. Croissant
 * represents an empty slot as an empty branch (drawn as a box by CSS), not
 * as a placeholder atom (docs/math-editing.md, D1). A placeholder outside
 * braces, such as an integrand in `\int #? \, dx`, has no branch to become
 * and is kept.
 */
export function emptySlotArguments(latex: string): string {
  return latex.replace(/\{\s*(?:#\?|\\placeholder(?:\[[^\]]*\])?\{\s*\})\s*\}/g, '{}');
}

/**
 * A slot holding only a selected placeholder, as MathLive leaves the
 * denominator after `/` (`\frac{1}{\placeholder{}}`). Deleting the
 * placeholder would make MathLive unwrap the fraction, so the block is
 * re-inserted with empty slots instead, and the caret goes into the slot
 * the placeholder was in (P1, P2). Returns the block's model range, its new
 * LaTeX and that slot's index, or null.
 */
export function planLoneSelectedPlaceholder(
  atoms: readonly AtomFact[],
  selection: readonly [number, number],
): { range: [number, number]; latex: string; slot: number } | null {
  const lo = Math.min(selection[0], selection[1]);
  const hi = Math.max(selection[0], selection[1]);
  if (hi !== lo + 1 || hi >= atoms.length) return null;
  const latex = atoms[hi].latex ?? '';
  if (!latex.includes('\\placeholder') || latex.replace(PLACEHOLDER_RE, '').trim() !== '') return null;
  // The slot is exactly [first atom, placeholder].
  if (!isFirstAtom(atoms[lo]) || atoms[lo].depth !== atoms[hi].depth || slotEnd(atoms, lo) !== hi) return null;
  const block = blockOfSlot(atoms, lo);
  if (block < 0 || !blockKind(atoms[block].latex)) return null;
  const emptied = emptySlotArguments(atoms[block].latex ?? '');
  if (emptied === atoms[block].latex) return null;
  return { range: [offsetBefore(atoms, block), block], latex: emptied, slot: slotStarts(atoms, block).indexOf(lo) };
}

