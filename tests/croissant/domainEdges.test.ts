import { describe, it, expect } from 'vitest';
import { parseExpression } from '../../src/apps/croissant/engine/evaluator';
import { compile } from '../../src/apps/croissant/engine/mathjsInstance';
import { domainPredicate } from '../../src/apps/croissant/engine/algebra';
import { drawTransformedGrid, plotExplicitX, plotExplicitY } from '../../src/apps/croissant/engine/plotters';

const W = 1000, H = 800;

/** Draws `latex` in a 1000x800 view, x in [-half, half], and records points and circles. */
function draw(latex: string, half = 10) {
  const res = parseExpression(null, latex);
  expect(res.error, latex).toBeUndefined();
  const points: { x: number; y: number }[] = [];
  const arcs: { x: number; y: number }[] = [];
  const add = (x: number, y: number) => { points.push({ x, y }); };
  const ctx: any = { beginPath() {}, stroke() {}, fill() {}, moveTo: add, lineTo: add, arc: (x: number, y: number) => arcs.push({ x, y }) };
  const scale = W / (2 * half);
  const f = compile(res.evalString!);
  const isDefined = domainPredicate(res.domainConstraints);
  if (res.plotType === 'explicit-x') {
    const halfY = H / 2 / scale;
    plotExplicitX(ctx, f, W, H, -halfY, halfY, scale, W / 2, res.domainConstraints, {}, isDefined);
  } else {
    plotExplicitY(ctx, f, W, H, -half, half, (y) => H / 2 - y * scale, res.domainConstraints, {}, isDefined);
  }
  return { points, arcs };
}

describe('a narrow pole is followed out of the view', () => {
  it.each(['\\frac{0.1}{x}', '\\frac{0.01}{x}', '\\frac{0.001}{x}', '\\frac{0.01}{x-1.003}'])('y = %s', (f) => {
    const { points, arcs } = draw(`y=${f}`);
    expect(Math.min(...points.map((p) => p.y))).toBeLessThanOrEqual(0);
    expect(Math.max(...points.map((p) => p.y))).toBeGreaterThanOrEqual(H);
    expect(arcs).toEqual([]);
  });

  it('x = 0.01/y', () => {
    const { points } = draw('x=\\frac{0.01}{y}');
    expect(Math.min(...points.map((p) => p.x))).toBeLessThanOrEqual(0);
    expect(Math.max(...points.map((p) => p.x))).toBeGreaterThanOrEqual(W);
  });

  it('on the side that has one, with a hole on the other', () => {
    const { points, arcs } = draw('y=0.001e^{\\frac{1}{x}}');
    expect(Math.min(...points.map((p) => p.y))).toBeLessThanOrEqual(0);
    expect(arcs).toHaveLength(1);
  });

  it('keeps coordinates in reach of a canvas', () => {
    for (const { y } of draw('y=\\frac{1}{x^9}').points) expect(Math.abs(y)).toBeLessThanOrEqual(1e7);
  });
});

describe('a hole is found however the linear denominator is written', () => {
  it.each([
    ['\\frac{\\sin(x)}{x/2}', 0],
    ['\\frac{\\sin(x)}{\\frac{x}{3}}', 0],
    ['\\frac{\\sin x}{-2x}', 0],
    ['\\frac{\\sin(x)}{x-1+1}', 0],
    ['\\frac{\\sin(x)}{x+x}', 0],
    ['\\frac{\\sin(x)}{2\\cdot x\\cdot 3}', 0],
    ['\\frac{2x-2}{2x-2}', 1],
    ['\\frac{x-\\frac12}{x-\\frac12}', 0.5],
    ['\\frac{\\sin(x-\\pi)}{x-\\pi}', Math.PI],
  ])('y = %s', (f, c) => {
    const { arcs } = draw(`y=${f}`);
    expect(arcs).toHaveLength(1);
    expect(arcs[0].x).toBeCloseTo(W / 2 + c * 50, 6);
  });

  it('but not where the denominator is not linear, or reads both variables', () => {
    for (const latex of ['y=\\frac{1}{x^2+1}', 'y^2=\\frac{1}{x-y}', 'y=\\frac{1}{x\\cdot x}']) {
      const constraints = parseExpression(null, latex).domainConstraints!;
      expect(constraints, latex).toHaveLength(1);
      expect(constraints[0].forbiddenValue, latex).toBeUndefined();
    }
  });
});

describe('an exponential denominator is never zero', () => {
  it.each(['e^{-x^2}', '\\exp(-x^2)', '2e^{-x^2}', '-e^{-x^2}', '(\\frac12)^{x^2}'])('%s', (d) => {
    for (const lhs of ['y', 'y^2']) {
      expect(parseExpression(null, `${lhs}=\\frac{${d}}{${d}}`).domainConstraints).toEqual([]);
    }
  });

  it('the canceled curve spans the view', () => {
    const xs = draw('y=\\frac{e^{-x^2}}{e^{-x^2}}', 40).points.map((p) => p.x);
    expect([Math.min(...xs), Math.max(...xs)]).toEqual([0, W]);
  });

  it('keeps what the exponent itself excludes', () => {
    expect(parseExpression(null, 'y=\\frac{1}{e^{\\sqrt{x}}}').domainConstraints!.map((c) => c.targetMathJS)).toEqual(['x >= 0']);
  });
});

it('division by a literal zero is reported', () => {
  for (const latex of ['y=1/0', 'y=x/0', 'y=x+\\frac{1}{0}', '\\begin{bmatrix}1/0\\\\2\\end{bmatrix}']) {
    expect(parseExpression(null, latex).error, latex).toEqual({ code: 'unknown-symbols', names: ['ComplexInfinity'] });
  }
});

it('a transformed grid leaves the canvas opaque for what is drawn after it', () => {
  const ctx: any = { globalAlpha: 1, beginPath() {}, moveTo() {}, lineTo() {}, stroke() {} };
  drawTransformedGrid(ctx, [[1, 1], [0, 1]], 50, 50, 500, 400, -10, 10, -8, 8, '#000');
  expect(ctx.globalAlpha).toBe(1);
});
