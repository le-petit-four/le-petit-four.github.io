import { describe, it, expect } from 'vitest';
import {
  parseBigOperatorAtom,
  isEmptyBound,
  planBigOperatorBackspace,
  planShiftLeft,
  type AtomFact,
} from '../../src/apps/croissant/engine/bigOperatorBackspace';

/**
 * A node of a fake MathLive model: an atom's own LaTeX (as getElementInfo
 * would report it, bounds included) and its branches in model order.
 */
interface Node {
  latex: string;
  branches?: Node[][];
  /** Name to find this atom's offset by in a test. */
  id?: string;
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
      atoms.push({ depth, latex: n.latex });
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

describe('planBigOperatorBackspace: caret right of the operator', () => {
  it('selects \\int_{a}^{b} with its bounds (the next Backspace deletes it)', () => {
    // \int_{a}^{b} x
    const { atoms, ids } = build([
      op('\\int_{a}^{b}', [sym('b')], [sym('a')], 'int'),
      sym('x'),
    ]);
    const p = ids.int;
    expect(planBigOperatorBackspace(atoms, [p, p])).toEqual({ range: [0, p], replacement: '', selectOnly: true });
  });

  it('keeps what precedes the operator', () => {
    // y + \int_0^1
    const { atoms, ids } = build([
      sym('y', 'y'),
      sym('+', 'plus'),
      op('\\int_0^1', [sym('1')], [sym('0')], 'int'),
    ]);
    expect(planBigOperatorBackspace(atoms, [ids.int, ids.int])).toEqual({
      range: [ids.plus, ids.int],
      replacement: '', selectOnly: true,
    });
  });

  it('handles \\sum, \\prod and \\oint', () => {
    for (const latex of ['\\sum_{i=1}^{n}', '\\prod_{k}^{m}', '\\oint_{C}^{}', '\\displaystyle\\sum_{i}^{n}']) {
      const { atoms, ids } = build([
        sym('2', 'two'),
        op(latex, [sym('n')], [sym('i'), sym('='), sym('1')], 'op'),
      ]);
      expect(planBigOperatorBackspace(atoms, [ids.op, ids.op])).toEqual({
        range: [ids.two, ids.op],
        replacement: '', selectOnly: true,
      });
    }
  });

  it('handles nested structures inside the bounds', () => {
    // \int_{\frac{1}{2}}^{b^2}: the range must start before the deepest descendant.
    const frac: Node = { latex: '\\frac{1}{2}', branches: [[sym('1')], [sym('2')]] };
    const bSquared: Node = { latex: 'b^2', branches: [[sym('2')]] };
    const { atoms, ids } = build([
      sym('z', 'z'),
      op('\\int_{\\frac{1}{2}}^{b^2}', [bSquared], [frac], 'int'),
    ]);
    expect(planBigOperatorBackspace(atoms, [ids.int, ids.int])).toEqual({
      range: [ids.z, ids.int],
      replacement: '', selectOnly: true,
    });
  });

  it('picks only the operator left of the caret when there are several', () => {
    // \int_a^b x^2 \sum_i^n a_1
    const { atoms, ids } = build([
      op('\\int_a^b', [sym('b')], [sym('a')], 'int'),
      { latex: 'x^2', branches: [[sym('2')]], id: 'x2' },
      op('\\sum_i^n', [sym('n')], [sym('i')], 'sum'),
      { latex: 'a_1', branches: [[sym('1')]], id: 'a1' },
    ]);
    expect(planBigOperatorBackspace(atoms, [ids.sum, ids.sum])).toEqual({
      range: [ids.x2, ids.sum],
      replacement: '', selectOnly: true,
    });
    expect(planBigOperatorBackspace(atoms, [ids.int, ids.int])).toEqual({
      range: [0, ids.int],
      replacement: '', selectOnly: true,
    });
  });

  it('works for an operator nested in another structure', () => {
    // \frac{\int_a^b}{c}: caret in the numerator, right of the integral.
    const intNode = op('\\int_a^b', [sym('b')], [sym('a')], 'int');
    const { atoms, ids } = build([
      { latex: '\\frac{\\int_a^b}{c}', branches: [[intNode], [sym('c')]] },
    ]);
    const plan = planBigOperatorBackspace(atoms, [ids.int, ids.int]);
    expect(plan?.range[1]).toBe(ids.int);
    // Range starts at the numerator's "first" atom.
    expect(atoms[plan!.range[0]]).toEqual({ depth: 1, latex: '' });
    expect(atoms[plan!.range[0] + 1].depth).toBe(2);
  });

  it('leaves ordinary scripts and a bare operator to MathLive', () => {
    const { atoms, ids } = build([
      { latex: 'x^2', branches: [[sym('2')]], id: 'x2' },
      { latex: 'a_1', branches: [[sym('1')]], id: 'a1' },
      sym('\\int', 'bare'),
    ]);
    for (const id of ['x2', 'a1', 'bare']) {
      expect(planBigOperatorBackspace(atoms, [ids[id], ids[id]])).toBeNull();
    }
  });

  it('does nothing for a non-collapsed selection ending after the operator', () => {
    const { atoms, ids } = build([sym('y', 'y'), op('\\int_a^b', [sym('b')], [sym('a')], 'int')]);
    expect(planBigOperatorBackspace(atoms, [ids.y, ids.int])).toBeNull();
  });

  it('leaves the second press, with the operator selected, to MathLive', () => {
    const { atoms, ids } = build([sym('y', 'y'), op('\\int_a^b', [sym('b')], [sym('a')], 'int')]);
    const first = planBigOperatorBackspace(atoms, [ids.int, ids.int]);
    expect(first?.selectOnly).toBe(true);
    expect(planBigOperatorBackspace(atoms, first!.range)).toBeNull();
  });

  it('does nothing at the start of a branch that follows an operator', () => {
    // \int_a^b \frac{|x}{y}: the caret is on the numerator's "first" atom.
    const { atoms, ids } = build([
      op('\\int_a^b', [sym('b')], [sym('a')], 'int'),
      { latex: '\\frac{x}{y}', branches: [[sym('x', 'x')], [sym('y')]] },
    ]);
    const numeratorFirst = ids.x - 1;
    expect(planBigOperatorBackspace(atoms, [numeratorFirst, numeratorFirst])).toBeNull();
    expect(planBigOperatorBackspace(atoms, [0, 0])).toBeNull();
  });
});

describe('planBigOperatorBackspace: caret in an empty bound', () => {
  const emptyInt = () =>
    build([
      sym('y', 'y'),
      op(`\\int_{${PH}}^{${PH}}`, [ph('supPh')], [ph('subPh')], 'int'),
      sym('x'),
    ]);

  it('deletes the operator when the selected placeholder is in an empty bound', () => {
    const { atoms, ids } = emptyInt();
    for (const p of [ids.subPh, ids.supPh]) {
      expect(planBigOperatorBackspace(atoms, [p - 1, p])).toEqual({
        range: [ids.y, ids.int],
        replacement: '',
      });
      // Backward selection of the same placeholder.
      expect(planBigOperatorBackspace(atoms, [p, p - 1])?.range).toEqual([ids.y, ids.int]);
      // Collapsed caret on either side of the placeholder.
      expect(planBigOperatorBackspace(atoms, [p, p])?.range).toEqual([ids.y, ids.int]);
      expect(planBigOperatorBackspace(atoms, [p - 1, p - 1])?.range).toEqual([ids.y, ids.int]);
    }
  });

  it('deletes the operator when the bounds are truly empty', () => {
    const { atoms, ids } = build([op('\\sum_{}^{}', [], [], 'sum')]);
    // Branch "first" atoms sit at offsets 1 and 2; the operator at 3.
    expect(ids.sum).toBe(3);
    expect(planBigOperatorBackspace(atoms, [1, 1])).toEqual({ range: [0, 3], replacement: '' });
    expect(planBigOperatorBackspace(atoms, [2, 2])).toEqual({ range: [0, 3], replacement: '' });
  });

  it('keeps the other bound when only one bound is empty', () => {
    // \int_{0}^{\placeholder{}}: Backspace in the empty upper bound leaves `0`.
    const { atoms, ids } = build([
      op(`\\int_0^{${PH}}`, [ph('supPh')], [sym('0', 'zero')], 'int'),
    ]);
    expect(planBigOperatorBackspace(atoms, [ids.supPh - 1, ids.supPh])).toEqual({
      range: [0, ids.int],
      replacement: '0',
    });

    // \prod_{\placeholder{}}^{n+1}: Backspace in the empty lower bound leaves `n+1`.
    const prod = build([
      op(`\\prod_{${PH}}^{n+1}`, [sym('n'), sym('+'), sym('1')], [ph('subPh')], 'prod'),
    ]);
    expect(planBigOperatorBackspace(prod.atoms, [prod.ids.subPh - 1, prod.ids.subPh])).toEqual({
      range: [0, prod.ids.prod],
      replacement: 'n+1',
    });
  });

  it('works with a single empty bound and no other bound', () => {
    const { atoms, ids } = build([op(`\\sum_{${PH}}`, null, [ph('subPh')], 'sum')]);
    expect(planBigOperatorBackspace(atoms, [ids.subPh - 1, ids.subPh])).toEqual({
      range: [0, ids.sum],
      replacement: '',
    });
  });

  it('leaves a non-empty bound to MathLive', () => {
    // \int_{0}^{\placeholder{}} with the caret at the start of, or after, `0`.
    const { atoms, ids } = build([
      op(`\\int_0^{${PH}}`, [ph('supPh')], [sym('0', 'zero')], 'int'),
    ]);
    expect(planBigOperatorBackspace(atoms, [ids.zero, ids.zero])).toBeNull();
    expect(planBigOperatorBackspace(atoms, [ids.zero - 1, ids.zero - 1])).toBeNull();
  });

  it('leaves both-filled bounds to MathLive', () => {
    const { atoms, ids } = build([op('\\int_a^b', [sym('b', 'b')], [sym('a', 'a')], 'int')]);
    expect(planBigOperatorBackspace(atoms, [ids.a, ids.a])).toBeNull();
    expect(planBigOperatorBackspace(atoms, [ids.b - 1, ids.b - 1])).toBeNull();
  });

  it('leaves empty ordinary scripts to MathLive', () => {
    const { atoms, ids } = build([
      { latex: `x^{${PH}}`, branches: [[ph('ph')]], id: 'x' },
      { latex: `a_{${PH}}`, branches: [[ph('ph2')]] },
    ]);
    expect(planBigOperatorBackspace(atoms, [ids.ph - 1, ids.ph])).toBeNull();
    expect(planBigOperatorBackspace(atoms, [ids.ph2 - 1, ids.ph2])).toBeNull();
    expect(planBigOperatorBackspace(atoms, [ids.ph - 1, ids.ph - 1])).toBeNull();
  });

  it('targets the right operator when several are present', () => {
    // \int_a^b x^2 \sum_{\placeholder{}}^{\placeholder{}}
    const { atoms, ids } = build([
      op('\\int_a^b', [sym('b')], [sym('a')], 'int'),
      { latex: 'x^2', branches: [[sym('2')]], id: 'x2' },
      op(`\\sum_{${PH}}^{${PH}}`, [ph('supPh')], [ph('subPh')], 'sum'),
    ]);
    expect(planBigOperatorBackspace(atoms, [ids.subPh - 1, ids.subPh])).toEqual({
      range: [ids.x2, ids.sum],
      replacement: '',
    });
  });

  it('ignores a selection that is not a lone placeholder', () => {
    const { atoms, ids } = build([
      op(`\\int_{ab}^{${PH}}`, [ph('supPh')], [sym('a', 'a'), sym('b', 'b')], 'int'),
    ]);
    expect(planBigOperatorBackspace(atoms, [ids.a - 1, ids.b])).toBeNull();
    expect(planBigOperatorBackspace(atoms, [ids.a, ids.b])).toBeNull();
  });

  it('rejects out-of-range offsets', () => {
    const { atoms } = emptyInt();
    expect(planBigOperatorBackspace(atoms, [-1, 0])).toBeNull();
    expect(planBigOperatorBackspace(atoms, [0, atoms.length])).toBeNull();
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
