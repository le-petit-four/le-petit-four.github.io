import { describe, expect, it } from 'vitest';
import { findImplicitHoles, type GraphView } from '../../src/apps/croissant/engine/implicitHoles';

const VIEW: GraphView = { xMin: -10, xMax: 10, yMin: -7, yMax: 7 };
const Y0 = [{ forbiddenVar: 'y', forbiddenValue: 0 }];

function expectHoles(found: { x: number; y: number }[], expected: [number, number][], tol = 1e-3) {
  expect(found).toHaveLength(expected.length);
  const sorted = [...found].sort((a, b) => a.x - b.x || a.y - b.y);
  expected.forEach(([x, y], i) => {
    expect(Math.abs(sorted[i].x - x)).toBeLessThan(tol);
    expect(Math.abs(sorted[i].y - y)).toBeLessThan(tol);
  });
}

describe('findImplicitHoles', () => {
  it('finds the hole of x/y = 1/y at (1, 0)', () => {
    expectHoles(findImplicitHoles((x, y) => x / y - 1 / y, Y0, VIEW), [[1, 0]]);
  });

  it('finds the hole of x/y = 1 at the origin', () => {
    expectHoles(findImplicitHoles((x, y) => x / y - 1, Y0, VIEW), [[0, 0]]);
  });

  it('finds the hole of (x - 1)/y = y at (1, 0)', () => {
    expectHoles(findImplicitHoles((x, y) => (x - 1) / y - y, Y0, VIEW), [[1, 0]]);
  });

  it('finds no hole on the hyperbola 1/y = x', () => {
    expect(findImplicitHoles((x, y) => 1 / y - x, Y0, VIEW)).toEqual([]);
    expect(
      findImplicitHoles((x, y) => 1 / y - x, Y0, { xMin: -5000, xMax: 5000, yMin: -5000, yMax: 5000 }),
    ).toEqual([]);
  });

  it('finds two holes on one line', () => {
    expectHoles(findImplicitHoles((x, y) => (x * x - 1) / y - 1, Y0, VIEW), [
      [-1, 0],
      [1, 0],
    ]);
  });

  it('handles a forbidden x value', () => {
    const found = findImplicitHoles(
      (x, y) => y / (x - 2) - 1 / (x - 2),
      [{ forbiddenVar: 'x', forbiddenValue: 2 }],
      VIEW,
    );
    expectHoles(found, [[2, 1]]);
  });

  it('does not return a hole outside the view', () => {
    const view = { xMin: 3, xMax: 10, yMin: -5, yMax: 5 };
    expect(findImplicitHoles((x, y) => x / y - 1 / y, Y0, view)).toEqual([]);
    const above = { xMin: -10, xMax: 10, yMin: 1, yMax: 5 };
    expect(findImplicitHoles((x, y) => x / y - 1 / y, Y0, above)).toEqual([]);
  });

  it('ignores constraints without a usable forbidden value', () => {
    const f = (x: number, y: number) => x / y - 1 / y;
    expect(findImplicitHoles(f, [{}, { forbiddenVar: 'z', forbiddenValue: 0 }, { forbiddenVar: 'y' }], VIEW)).toEqual(
      [],
    );
  });

  it('never throws and finds nothing where F is undefined', () => {
    const throwing = () => {
      throw new Error('undefined');
    };
    expect(findImplicitHoles(throwing, Y0, VIEW)).toEqual([]);
    expect(findImplicitHoles(() => NaN, Y0, VIEW)).toEqual([]);
  });

  it('works zoomed in and zoomed out', () => {
    const f = (x: number, y: number) => x / y - 1 / y;
    const zoomIn = { xMin: 0.996, xMax: 1.006, yMin: -0.004, yMax: 0.006 };
    expectHoles(findImplicitHoles(f, Y0, zoomIn), [[1, 0]], 1e-6);
    const zoomOut = { xMin: -4000, xMax: 6000, yMin: -5000, yMax: 5000 };
    expectHoles(findImplicitHoles(f, Y0, zoomOut), [[1, 0]], 1);
  });

  it('finds every hole on a line, not only the first few', () => {
    const found = findImplicitHoles((x, y) => Math.sin(x) / y - 1, Y0, VIEW);
    expectHoles(found, [-3, -2, -1, 0, 1, 2, 3].map((k) => [k * Math.PI, 0]));
  });

  it('draws none where the circles would run together', () => {
    const wide = { xMin: -400, xMax: 400, yMin: -300, yMax: 300 };
    expect(findImplicitHoles((x, y) => Math.sin(x) / y - 1, Y0, wide)).toEqual([]);
  });

  const XY0 = [{ forbiddenVar: 'x', forbiddenValue: 0 }, ...Y0];
  it.each<[string, (x: number, y: number) => number, typeof XY0]>([
    ['1/x = 1/y', (x, y) => 1 / x - 1 / y, XY0],
    ['x/y = y/x', (x, y) => x / y - y / x, XY0],
    ['x^2/y = 1', (x, y) => (x * x) / y - 1, Y0],
    ['(x^2 + y^2)/y = 2', (x, y) => (x * x + y * y) / y - 2, Y0],
  ])('finds the hole of %s at the origin wherever the view is', (_name, f, constraints) => {
    for (const size of [0.001, 1, 20, 5000]) {
      for (const shift of [0.5, 0.48, 0.371, 0.2, 0.05]) {
        const view = { xMin: -size * shift, xMax: size * (1 - shift), yMin: -size * 0.4, yMax: size * 0.6 };
        expectHoles(findImplicitHoles(f, constraints, view), [[0, 0]], size * 1e-3);
      }
    }
  });

  it('reuses a scan while panning, and filters it to the view', () => {
    let calls = 0;
    const f = (x: number, y: number) => {
      calls++;
      return x / y - 1 / y;
    };
    const cache = new Map();
    const at = (xMin: number) => ({ xMin, xMax: xMin + 20, yMin: -7, yMax: 7 });
    expectHoles(findImplicitHoles(f, Y0, at(0.9), cache), [[1, 0]]);
    const afterFirst = calls;
    expectHoles(findImplicitHoles(f, Y0, at(0.95), cache), [[1, 0]]);
    expect(findImplicitHoles(f, Y0, at(1.1), cache)).toEqual([]);
    expect(calls).toBe(afterFirst);
  });
});
