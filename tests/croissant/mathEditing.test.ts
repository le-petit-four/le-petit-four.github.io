import { describe, it, expect } from 'vitest';
import {
  parseBigOperatorAtom,
  isEmptyBound,
  planShiftLeft,
  planShiftRight,
  planBackspace,
  planDelete,
  planCaretIntoNewBlock,
  planEmptySlotsInNewBlock,
  emptySlotArguments,
  blockKind,
  planLoneSelectedPlaceholder,
  type AtomFact,
} from '../../src/apps/croissant/engine/mathEditing';

/**
 * A node of a fake MathLive model: an atom's own LaTeX (as getElementInfo
 * would report it, bounds included) and its branches in model order.
 */
interface Node {
  latex: string;
  branches?: Node[][];
  /** Name to find this atom's offset by in a test. */
  id?: string;
  /** A bracket pair with a ghost (faint) closing bracket. */
  ghostClose?: boolean;
}

/**
 * Flattens nodes the way MathLive 0.110 orders `model.atoms`: each branch
 * starts with a "first" atom (latex ''), and an atom's descendants come
 * before the atom itself.
 */
function build(nodes: Node[]) {
  const atoms: AtomFact[] = [];
  const ids: Record<string, number> = {};
  const firsts: number[] = [];
  const walk = (branch: Node[], depth: number) => {
    firsts.push(atoms.length);
    atoms.push({ depth, latex: '' });
    for (const n of branch) {
      for (const b of n.branches ?? []) walk(b, depth + 1);
      if (n.id) ids[n.id] = atoms.length;
      atoms.push(n.ghostClose ? { depth, latex: n.latex, ghostClose: true } : { depth, latex: n.latex });
    }
  };
  walk(nodes, 0);
  return { atoms, ids };
}

const sym = (latex: string, id?: string): Node => ({ latex, id });
const PH = '\\placeholder{}';
const ph = (id?: string): Node => ({ latex: PH, id });

/** `\int_{sub}^{sup}` with MathLive's generic order (superscript, then subscript). */
function op(latex: string, sup: Node[] | null, sub: Node[] | null, id?: string): Node {
  const branches: Node[][] = [];
  if (sup) branches.push(sup);
  if (sub) branches.push(sub);
  return { latex, branches, id };
}

describe('parseBigOperatorAtom', () => {
  it('parses braced bounds in either order', () => {
    expect(parseBigOperatorAtom('\\int_{a}^{b}')).toEqual({ command: 'int', sub: 'a', sup: 'b' });
    expect(parseBigOperatorAtom('\\sum^{n}_{i=1}')).toEqual({ command: 'sum', sub: 'i=1', sup: 'n' });
  });

  it('parses unbraced bounds', () => {
    expect(parseBigOperatorAtom('\\int_0^1')).toEqual({ command: 'int', sub: '0', sup: '1' });
    expect(parseBigOperatorAtom('\\prod_k')).toEqual({ command: 'prod', sub: 'k', sup: null });
    expect(parseBigOperatorAtom('\\int_\\alpha^\\beta')).toEqual({ command: 'int', sub: '\\alpha', sup: '\\beta' });
    expect(parseBigOperatorAtom('\\int^\\prime ')).toEqual({ command: 'int', sub: null, sup: '\\prime' });
  });

  it('parses nested braces in a bound', () => {
    expect(parseBigOperatorAtom('\\int_{\\frac{1}{2}}^{{b}^{2}}')).toEqual({
      command: 'int',
      sub: '\\frac{1}{2}',
      sup: '{b}^{2}',
    });
    expect(parseBigOperatorAtom('\\sum_{\\{i\\}}^{n}')).toEqual({ command: 'sum', sub: '\\{i\\}', sup: 'n' });
  });

  it('accepts \\displaystyle, \\limits and an enclosing group', () => {
    expect(parseBigOperatorAtom('\\displaystyle\\int_{a}^{b}')?.command).toBe('int');
    expect(parseBigOperatorAtom('\\displaystyle \\sum_{i}^{n}')?.command).toBe('sum');
    expect(parseBigOperatorAtom('\\int\\limits_a^b')?.sub).toBe('a');
    expect(parseBigOperatorAtom('{\\displaystyle\\prod_{i=1}^{n}}')?.sup).toBe('n');
  });

  it('covers the sibling integrals', () => {
    for (const c of ['oint', 'iint', 'iiint', 'coprod']) {
      expect(parseBigOperatorAtom(`\\${c}_{a}^{b}`)?.command).toBe(c);
    }
  });

  it('parses placeholder bounds', () => {
    expect(parseBigOperatorAtom(`\\int_{${PH}}^{${PH}}`)).toEqual({ command: 'int', sub: PH, sup: PH });
    expect(parseBigOperatorAtom('\\int_{}^{}')).toEqual({ command: 'int', sub: '', sup: '' });
  });

  it('rejects anything that is not a single operator with bounds', () => {
    for (const latex of [
      undefined,
      '',
      '\\int',
      '\\sum',
      'x^2',
      'a_1',
      'x_{\\placeholder{}}',
      '\\sin^2',
      '\\integral_a^b',
      '\\int_a^b x',
      '\\int_a_b',
      '\\int_{a',
      '{\\int_a^b} x',
    ]) {
      expect(parseBigOperatorAtom(latex)).toBeNull();
    }
  });
});

describe('isEmptyBound', () => {
  it('treats missing, empty and placeholder-only bounds as empty', () => {
    expect(isEmptyBound(null)).toBe(true);
    expect(isEmptyBound('')).toBe(true);
    expect(isEmptyBound(' ')).toBe(true);
    expect(isEmptyBound(PH)).toBe(true);
    expect(isEmptyBound('\\placeholder[id]{}')).toBe(true);
    expect(isEmptyBound('#?')).toBe(true);
  });

  it('treats real content as non-empty', () => {
    expect(isEmptyBound('0')).toBe(false);
    expect(isEmptyBound('i=1')).toBe(false);
    expect(isEmptyBound('\\frac{1}{2}')).toBe(false);
  });
});

describe('planShiftLeft: select a block as one unit', () => {
  // y + \frac{1}{2}
  const frac: Node = { latex: '\\frac{1}{2}', branches: [[sym('1')], [sym('2')]], id: 'frac' };

  it('selects a whole fraction from a caret just right of it', () => {
    const { atoms, ids } = build([sym('y', 'y'), sym('+', 'plus'), frac]);
    expect(planShiftLeft(atoms, ids.frac, ids.frac)).toEqual([ids.frac, ids.plus]);
  });

  it('selects a bounded integral with its bounds', () => {
    const { atoms, ids } = build([sym('y', 'y'), op('\\int_a^b', [sym('b')], [sym('a')], 'int')]);
    expect(planShiftLeft(atoms, ids.int, ids.int)).toEqual([ids.int, ids.y]);
  });

  it('extends a leftward selection past the next block', () => {
    const { atoms, ids } = build([sym('y', 'y'), frac, sym('x', 'x')]);
    // x already selected (anchor right of x, focus right of the fraction).
    expect(planShiftLeft(atoms, ids.x, ids.frac)).toEqual([ids.x, ids.y]);
  });

  it('leaves plain atoms, the start and rightward selections to MathLive', () => {
    const { atoms, ids } = build([sym('y', 'y'), frac, sym('x', 'x')]);
    expect(planShiftLeft(atoms, ids.x, ids.x)).toBeNull();
    expect(planShiftLeft(atoms, 0, 0)).toBeNull();
    expect(planShiftLeft(atoms, ids.y, ids.frac)).toBeNull();
  });
});

// Blocks as MathLive 0.110 models them (checked with getElementInfo).
const sup = (content: Node[], id?: string): Node => ({ latex: `^{${content.map((n) => n.latex).join('')}}`, branches: [content], id });
const subsup = (sub: Node[], sp: Node[], id?: string): Node => ({
  latex: `_{${sub.map((n) => n.latex).join('')}}^{${sp.map((n) => n.latex).join('')}}`,
  branches: [sub, sp],
  id,
});
const latexOf = (nodes: Node[]) => nodes.map((n) => n.latex).join('');
const frac = (num: Node[], den: Node[], id?: string): Node => ({ latex: `\\frac{${latexOf(num)}}{${latexOf(den)}}`, branches: [num, den], id });
const sqrt = (body: Node[], id?: string): Node => ({ latex: `\\sqrt{${latexOf(body)}}`, branches: [body], id });
const nthroot = (index: Node[], body: Node[], id?: string): Node => ({ latex: `\\sqrt[${latexOf(index)}]{${latexOf(body)}}`, branches: [index, body], id });
const fence = (body: Node[], id?: string): Node => ({ latex: `\\left(${latexOf(body)}\\right)`, branches: [body], id });
const integral = (lower: Node[], upper: Node[], id?: string): Node =>
  op(`\\int_{${latexOf(lower)}}^{${latexOf(upper)}}`, upper, lower, id);

/** Offset of the first atom (slot start) of the `n`-th slot of the block `id`. */
function slotStart(atoms: AtomFact[], block: number, n: number): number {
  const depth = atoms[block].depth + 1;
  const starts: number[] = [];
  for (let q = block - 1; q >= 0 && atoms[q].depth >= depth; q--) {
    if (atoms[q].depth === depth && atoms[q].latex === '') starts.unshift(q);
  }
  return starts[n];
}

describe('blockKind', () => {
  it('recognises the blocks with editing rules, and nothing else', () => {
    expect(blockKind('^{2}')).toBe('scripts');
    expect(blockKind('_{1}^{2}')).toBe('scripts');
    expect(blockKind('\\frac{1}{x}')).toBe('frac');
    expect(blockKind('\\sqrt{x}')).toBe('sqrt');
    expect(blockKind('\\sqrt[3]{x}')).toBe('nthroot');
    expect(blockKind('\\left(x\\right)')).toBe('fence');
    expect(blockKind('\\begin{bmatrix}1\\\\2\\end{bmatrix}')).toBe('matrix');
    expect(blockKind('\\int_{0}^{1}')).toBe('bigop');
    expect(blockKind('\\operatorname{sin}^2')).toBeNull();
    expect(blockKind('x')).toBeNull();
    expect(blockKind('\\int')).toBeNull();
  });
});

describe('planBackspace: right of a block, step into its last slot (D2, D3, D4)', () => {
  it('x^2: into the exponent, deleting nothing (the old patch left an empty box here)', () => {
    const { atoms, ids } = build([sym('x'), sup([sym('2', 'two')], 'sup')]);
    expect(planBackspace(atoms, [ids.sup, ids.sup])).toEqual({ kind: 'move', caret: ids.two });
  });

  it('a bounded integral: into its last slot, not selected or deleted as a unit (D3)', () => {
    const { atoms, ids } = build([integral([sym('0', 'zero')], [sym('1')], 'int')]);
    expect(planBackspace(atoms, [ids.int, ids.int])).toEqual({ kind: 'move', caret: ids.zero });
  });

  it('a bracket pair: opens it, the closing bracket a ghost and the caret after the content (D7)', () => {
    const { atoms, ids } = build([fence([sym('x'), sym('+'), sym('1', 'one')], 'paren')]);
    expect(planBackspace(atoms, [ids.paren, ids.paren])).toEqual({
      kind: 'replace',
      range: [0, ids.paren],
      latex: '\\left(x+1\\right?',
      caret: 'after',
      caretAt: ids.one,
    });
  });

  it('fractions, roots and matrices too; plain atoms and unknown blocks are left to MathLive', () => {
    const { atoms, ids } = build([frac([sym('1')], [sym('x', 'x')], 'f'), sym('y', 'y'), { latex: '\\operatorname{sin}', branches: [[sym('s')]], id: 'op' }]);
    expect(planBackspace(atoms, [ids.f, ids.f])).toEqual({ kind: 'move', caret: ids.x });
    expect(planBackspace(atoms, [ids.y, ids.y])).toBeNull();
    expect(planBackspace(atoms, [ids.op, ids.op])).toBeNull();
  });

  it('leaves a selection to MathLive', () => {
    const { atoms, ids } = build([sym('x', 'x'), sup([sym('2')], 'sup')]);
    expect(planBackspace(atoms, [ids.x, ids.sup])).toBeNull();
  });
});

describe('planBackspace: at the start of an empty slot, remove the slot', () => {
  it('x^{}: removes the empty exponent, caret right of x (third press of x^2)', () => {
    const { atoms, ids } = build([sym('x', 'x'), sup([], 'sup')]);
    const start = slotStart(atoms, ids.sup, 0);
    expect(planBackspace(atoms, [start, start])).toEqual({ kind: 'replace', range: [ids.x, ids.sup], latex: '', caret: 'before' });
  });

  it('x_1^{}: keeps the subscript, caret after it so the base is not deleted next', () => {
    const { atoms, ids } = build([sym('x', 'x'), subsup([sym('1')], [], 'ss')]);
    const start = slotStart(atoms, ids.ss, 1);
    expect(planBackspace(atoms, [start, start])).toEqual({ kind: 'replace', range: [ids.x, ids.ss], latex: '_{1}', caret: 'after' });
  });

  it('an empty bound goes on its own; the operator stays (no caret trapped in a limit)', () => {
    const { atoms, ids } = build([integral([], [sym('1')], 'int')]);
    const lower = slotStart(atoms, ids.int, 1);
    expect(planBackspace(atoms, [lower, lower])).toEqual({ kind: 'replace', range: [0, ids.int], latex: '\\int^{1}', caret: 'after' });
    const both = build([integral([], [], 'int')]);
    const upper = slotStart(both.atoms, both.ids.int, 0);
    expect(planBackspace(both.atoms, [upper, upper])).toEqual({ kind: 'replace', range: [0, both.ids.int], latex: '\\int_{}', caret: 'after' });
  });

  it('a fraction with one empty part becomes the other part', () => {
    const { atoms, ids } = build([frac([sym('1')], [], 'f')]);
    const den = slotStart(atoms, ids.f, 1);
    expect(planBackspace(atoms, [den, den])).toEqual({ kind: 'replace', range: [0, ids.f], latex: '1', caret: 'after' });
    const numEmpty = build([frac([], [sym('x')], 'f')]);
    const num = slotStart(numEmpty.atoms, numEmpty.ids.f, 0);
    expect(planBackspace(numEmpty.atoms, [num, num])).toEqual({ kind: 'replace', range: [0, numEmpty.ids.f], latex: 'x', caret: 'before' });
  });

  it('an empty root, bracket pair or matrix goes entirely', () => {
    for (const block of [sqrt([], 'b'), fence([], 'b'), { latex: '\\begin{bmatrix}\\\\\\end{bmatrix}', branches: [[], []], id: 'b' }]) {
      const { atoms, ids } = build([sym('y', 'y'), block]);
      const start = slotStart(atoms, ids.b, (block.branches?.length ?? 1) - 1);
      expect(planBackspace(atoms, [start, start])).toMatchObject({ kind: 'replace', range: [ids.y, ids.b], latex: '' });
    }
  });

  it('an nth root with an empty index becomes a square root', () => {
    const { atoms, ids } = build([nthroot([], [sym('x')], 'r')]);
    const index = slotStart(atoms, ids.r, 0);
    expect(planBackspace(atoms, [index, index])).toEqual({ kind: 'replace', range: [0, ids.r], latex: '\\sqrt{x}', caret: 'before' });
  });

  it('a root MathLive stored with one slot (\\sqrt[]{x}) is treated as a square root', () => {
    const { atoms, ids } = build([{ latex: '\\sqrt[]{}', branches: [[]], id: 'r' }]);
    const body = slotStart(atoms, ids.r, 0);
    expect(planBackspace(atoms, [body, body])).toEqual({ kind: 'replace', range: [0, ids.r], latex: '', caret: 'before' });
  });
});

describe('planBackspace: at the start of a slot with content', () => {
  it('unwraps a root or a bracket pair, keeping the content (never a lone \\left)', () => {
    for (const block of [sqrt([sym('x'), sym('+'), sym('1')], 'b'), fence([sym('x'), sym('+'), sym('1')], 'b')]) {
      const { atoms, ids } = build([block]);
      const start = slotStart(atoms, ids.b, 0);
      expect(planBackspace(atoms, [start, start])).toEqual({ kind: 'replace', range: [0, ids.b], latex: 'x+1', caret: 'before' });
    }
  });

  it('moves to the end of the previous slot (denominator to numerator, lower to upper bound)', () => {
    const { atoms, ids } = build([frac([sym('1', 'one')], [sym('x')], 'f')]);
    const den = slotStart(atoms, ids.f, 1);
    expect(planBackspace(atoms, [den, den])).toEqual({ kind: 'move', caret: ids.one });
  });

  it('steps out to the left from the first slot, deleting nothing', () => {
    const { atoms, ids } = build([sym('y', 'y'), frac([sym('1')], [sym('x')], 'f')]);
    const num = slotStart(atoms, ids.f, 0);
    expect(planBackspace(atoms, [num, num])).toEqual({ kind: 'move', caret: ids.y });
    const scripts = build([sym('x', 'x'), sup([sym('2')], 'sup')]);
    const exp = slotStart(scripts.atoms, scripts.ids.sup, 0);
    expect(planBackspace(scripts.atoms, [exp, exp])).toEqual({ kind: 'move', caret: scripts.ids.x });
  });

  it('leaves the top level and unknown blocks to MathLive', () => {
    const { atoms } = build([sym('x')]);
    expect(planBackspace(atoms, [0, 0])).toBeNull();
  });
});

describe('a new block gets the caret in its first empty slot', () => {
  it('after "sqrt" (caret right of it, or the block selected as MathLive leaves it)', () => {
    const { atoms, ids } = build([sym('y', 'y'), sym('=', 'eq'), sqrt([], 'r')]);
    const body = slotStart(atoms, ids.r, 0);
    expect(planCaretIntoNewBlock(atoms, [ids.r, ids.r])).toBe(body);
    expect(planCaretIntoNewBlock(atoms, [ids.r - 1, ids.r])).toBe(body);
    expect(planCaretIntoNewBlock(atoms, [ids.eq, ids.r])).toBe(body);
  });

  it('skips filled slots: \\frac{1}{} puts the caret in the denominator', () => {
    const { atoms, ids } = build([frac([sym('1')], [], 'f')]);
    expect(planCaretIntoNewBlock(atoms, [ids.f, ids.f])).toBe(slotStart(atoms, ids.f, 1));
  });

  it('does nothing for full blocks, plain atoms or other selections', () => {
    const { atoms, ids } = build([sym('a', 'a'), fence([sym('x')], 'p'), sym('b', 'b')]);
    expect(planCaretIntoNewBlock(atoms, [ids.p, ids.p])).toBeNull();
    expect(planCaretIntoNewBlock(atoms, [ids.b, ids.b])).toBeNull();
    expect(planCaretIntoNewBlock(atoms, [0, ids.b])).toBeNull();
  });

  it('a block MathLive filled with placeholders is re-inserted with empty slots', () => {
    const { atoms, ids } = build([frac([ph()], [ph()], 'f')]);
    expect(planEmptySlotsInNewBlock(atoms, [ids.f - 1, ids.f])).toEqual({
      range: [0, ids.f],
      latex: '\\frac{}{}',
    });
    const plain = build([sqrt([], 'r')]);
    expect(planEmptySlotsInNewBlock(plain.atoms, [plain.ids.r, plain.ids.r])).toBeNull();
  });

  it('emptySlotArguments turns slot placeholders into empty branches and keeps the rest', () => {
    expect(emptySlotArguments('\\sqrt{#?}')).toBe('\\sqrt{}');
    expect(emptySlotArguments('\\frac{\\placeholder{}}{#?}')).toBe('\\frac{}{}');
    expect(emptySlotArguments('\\int_{#?}^{#?} #? \\, d#?')).toBe('\\int_{}^{} #? \\, d#?');
    expect(emptySlotArguments('\\frac{d}{d#?}')).toBe('\\frac{d}{d#?}');
  });
});

describe('planShiftRight mirrors planShiftLeft', () => {
  const f = (): Node => frac([sym('1')], [sym('2')], 'f');

  it('selects a whole block from a caret just left of it', () => {
    const { atoms, ids } = build([sym('y', 'y'), f(), sym('x', 'x')]);
    expect(planShiftRight(atoms, ids.y, ids.y)).toEqual([ids.y, ids.f]);
  });

  it('leaves plain atoms, the end and leftward selections to MathLive', () => {
    const { atoms, ids } = build([sym('y', 'y'), f(), sym('x', 'x')]);
    expect(planShiftRight(atoms, ids.f, ids.f)).toBeNull();
    expect(planShiftRight(atoms, ids.x, ids.x)).toBeNull();
    expect(planShiftRight(atoms, ids.x, ids.y)).toBeNull();
  });
});

describe('a lone selected placeholder becomes a caret in an empty slot', () => {
  it('after "/": the fraction is re-inserted with empty slots, caret in the denominator', () => {
    const { atoms, ids } = build([frac([sym('1')], [ph('p')], 'f')]);
    expect(planLoneSelectedPlaceholder(atoms, [ids.p - 1, ids.p])).toEqual({
      range: [0, ids.f],
      latex: '\\frac{1}{}',
      slot: 1,
    });
  });

  it('not a placeholder next to other content, nor a plain atom', () => {
    const mixed = build([frac([sym('1')], [sym('x'), ph('p')], 'f')]);
    expect(planLoneSelectedPlaceholder(mixed.atoms, [mixed.ids.p - 1, mixed.ids.p])).toBeNull();
    const plain = build([frac([sym('1')], [sym('x', 'x')], 'f')]);
    expect(planLoneSelectedPlaceholder(plain.atoms, [plain.ids.x - 1, plain.ids.x])).toBeNull();
  });
});

describe('planDelete: forward Delete mirrors Backspace (D5)', () => {
  it('left of a block: into its first slot (MathLive deleted x^2 or an integral whole)', () => {
    const scripts = build([sym('x', 'x'), sup([sym('2')], 'sup')]);
    expect(planDelete(scripts.atoms, [scripts.ids.x, scripts.ids.x])).toEqual({ kind: 'move', caret: slotStart(scripts.atoms, scripts.ids.sup, 0) });
    const int = build([integral([sym('0')], [sym('1')], 'int'), sym('x')]);
    expect(planDelete(int.atoms, [0, 0])).toEqual({ kind: 'move', caret: slotStart(int.atoms, int.ids.int, 0) });
  });

  it('left of a bracket pair: opens it from the left, the caret before the content (D7)', () => {
    const { atoms, ids } = build([fence([sym('x'), sym('+'), sym('1')], 'paren')]);
    expect(planDelete(atoms, [0, 0])).toEqual({
      kind: 'replace',
      range: [0, ids.paren],
      latex: '\\left.x+1\\right)',
      caret: 'after',
      caretAt: slotStart(atoms, ids.paren, 0),
    });
  });

  it('at the end of a bracket body or root: unwraps it', () => {
    for (const block of [fence([sym('x'), sym('+'), sym('1', 'one')], 'b'), sqrt([sym('x'), sym('+'), sym('1', 'one')], 'b')]) {
      const { atoms, ids } = build([block]);
      expect(planDelete(atoms, [ids.one, ids.one])).toEqual({ kind: 'replace', range: [0, ids.b], latex: 'x+1', caret: 'after' });
    }
  });

  it('at the end of a filled slot: to the next slot, or out to the right from the last', () => {
    const { atoms, ids } = build([frac([sym('1', 'one')], [sym('x', 'x')], 'f'), sym('y')]);
    expect(planDelete(atoms, [ids.one, ids.one])).toEqual({ kind: 'move', caret: slotStart(atoms, ids.f, 1) });
    expect(planDelete(atoms, [ids.x, ids.x])).toEqual({ kind: 'move', caret: ids.f });
  });

  it('in an empty slot: removes it as Backspace does', () => {
    const { atoms, ids } = build([sym('x', 'x'), sup([], 'sup')]);
    const start = slotStart(atoms, ids.sup, 0);
    expect(planDelete(atoms, [start, start])).toEqual(planBackspace(atoms, [start, start]));
  });

  it('leaves plain characters, the end of the field and selections to MathLive', () => {
    const { atoms, ids } = build([sym('x', 'x'), sym('y', 'y')]);
    expect(planDelete(atoms, [0, 0])).toBeNull();
    expect(planDelete(atoms, [ids.y, ids.y])).toBeNull();
    expect(planDelete(atoms, [0, ids.y])).toBeNull();
  });
});

describe('deleting a base keeps its scripts on an empty base (D6)', () => {
  it('Backspace between x and ^2: x becomes a selected empty base', () => {
    const { atoms, ids } = build([sym('y'), sym('=', 'eq'), sym('x', 'x'), sup([sym('2')], 'sup')]);
    expect(planBackspace(atoms, [ids.x, ids.x])).toEqual({
      kind: 'replace',
      range: [ids.eq, ids.x],
      latex: '\\placeholder{}',
      caret: 'placeholder',
    });
  });

  it('Delete before x of x^2: the same, instead of removing x^2 whole', () => {
    const { atoms, ids } = build([sym('y'), sym('=', 'eq'), sym('x', 'x'), sup([sym('2')], 'sup')]);
    expect(planDelete(atoms, [ids.eq, ids.eq])).toEqual({
      kind: 'replace',
      range: [ids.eq, ids.x],
      latex: '\\placeholder{}',
      caret: 'placeholder',
    });
  });

  it('with the empty base selected, Backspace and Delete move past it and delete nothing', () => {
    const { atoms, ids } = build([sym('='), ph('base'), sup([sym('2')], 'sup')]);
    expect(planBackspace(atoms, [ids.base - 1, ids.base])).toEqual({ kind: 'move', caret: ids.base - 1 });
    expect(planDelete(atoms, [ids.base - 1, ids.base])).toEqual({ kind: 'move', caret: ids.base });
  });

  it('removing the last script takes the empty base with it', () => {
    const { atoms, ids } = build([sym('=', 'eq'), ph('base'), sup([], 'sup')]);
    const start = slotStart(atoms, ids.sup, 0);
    expect(planBackspace(atoms, [start, start])).toEqual({ kind: 'replace', range: [ids.eq, ids.sup], latex: '', caret: 'before' });
  });

  it('a base without scripts, a block base and an empty base are not replaced', () => {
    const plain = build([sym('x', 'x'), sym('y')]);
    expect(planBackspace(plain.atoms, [plain.ids.x, plain.ids.x])).toBeNull();
    const fenced = build([fence([sym('x')], 'p'), sup([sym('2')])]);
    expect(planBackspace(fenced.atoms, [fenced.ids.p, fenced.ids.p])).toMatchObject({ kind: 'replace', latex: '\\left(x\\right?' });
    const empty = build([ph('base'), sup([sym('2')])]);
    expect(planBackspace(empty.atoms, [empty.ids.base, empty.ids.base])).toBeNull();
  });
});

// D7: `sin(x)` Backspace from the right used to step inside the brackets and
// delete nothing, which read as skipping the `)` (reported 2026-11-30).
describe('opening a bracket pair (D7)', () => {
  const sinOf = (body: Node[], extra: Partial<Node> = {}): Node[] => [sym('\\sin'), { ...fence(body, 'p'), ...extra }];

  it('a ghost closing bracket is not content: Backspace deletes inside instead', () => {
    const { atoms, ids } = build(sinOf([sym('x', 'x')], { ghostClose: true }));
    expect(planBackspace(atoms, [ids.p, ids.p])).toEqual({ kind: 'move', caret: ids.x, then: 'deleteBackward' });
  });

  it('a ghost pair with nothing inside goes, as an empty pair does', () => {
    const { atoms, ids } = build(sinOf([], { ghostClose: true }));
    expect(planBackspace(atoms, [ids.p, ids.p])).toEqual({ kind: 'replace', range: [ids.p - 2, ids.p], latex: '', caret: 'before' });
  });

  it('an invisible closing bracket (\\right.) is treated like a ghost', () => {
    const { atoms, ids } = build([{ latex: '\\left(x\\right.', branches: [[sym('x', 'x')]], id: 'p' }]);
    expect(planBackspace(atoms, [ids.p, ids.p])).toEqual({ kind: 'move', caret: ids.x, then: 'deleteBackward' });
  });

  it('a block at the end of a ghost pair: steps into it', () => {
    const { atoms, ids } = build(sinOf([sym('x'), sup([sym('2', 'two')], 's')], { ghostClose: true }));
    expect(planBackspace(atoms, [ids.p, ids.p])).toEqual({ kind: 'move', caret: ids.two });
  });

  it('an empty solid pair opens to an empty ghost pair', () => {
    const { atoms, ids } = build(sinOf([]));
    expect(planBackspace(atoms, [ids.p, ids.p])).toMatchObject({ latex: '\\left(\\right?', caretAt: ids.p - 1 });
  });

  it('keeps the delimiters: brackets, braces and bars', () => {
    for (const [latex, opened] of [
      ['\\left[x\\right]', '\\left[x\\right?'],
      ['\\left\\{x\\right\\}', '\\left\\{x\\right?'],
      ['\\left|x\\right|', '\\left|x\\right?'],
      ['\\left\\lfloor x\\right\\rfloor', '\\left\\lfloor x\\right?'],
    ]) {
      const { atoms, ids } = build([{ latex, branches: [[sym('x')]], id: 'p' }]);
      expect(planBackspace(atoms, [ids.p, ids.p])).toMatchObject({ latex: opened });
    }
  });

  it('Delete: an invisible opening bracket is not content, so Delete acts inside', () => {
    const { atoms, ids } = build([{ latex: '\\left.x\\right)', branches: [[sym('x', 'x')]], id: 'p' }]);
    const start = slotStart(atoms, ids.p, 0);
    expect(planDelete(atoms, [0, 0])).toEqual({ kind: 'move', caret: start, then: 'deleteForward' });
  });

  it('Delete keeps a ghost closing bracket a ghost', () => {
    const { atoms } = build(sinOf([sym('x')], { ghostClose: true }));
    expect(planDelete(atoms, [1, 1])).toMatchObject({ latex: '\\left.x\\right?' });
  });
});
