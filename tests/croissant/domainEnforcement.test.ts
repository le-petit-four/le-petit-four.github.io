import { describe, it, expect } from 'vitest';
import { compile } from '../../src/apps/croissant/engine/mathjsInstance';
import { parseExpression } from '../../src/apps/croissant/engine/evaluator';
import { buildGraphScene, createSceneCaches, guardResidualGLSL } from '../../src/apps/croissant/engine/graphScene';
import { GLSL_UNDEFINED } from '../../src/apps/croissant/engine/glsl-compiler';
import { plotExplicitX, plotExplicitY } from '../../src/apps/croissant/engine/plotters';
import { domainPredicate, type DomainConstraint } from '../../src/apps/croissant/engine/algebra';
import type { CellItem } from '../../src/apps/croissant/hooks/useExpressions';

function mathCell(id: string, latex: string): CellItem {
  const parsed = parseExpression(null, latex);
  return {
    id, type: 'math', latex, mathJSON: parsed.mathJSON, visible: true, color: '#c74440',
    mathjsString: parsed.mathjsString, evalString: parsed.evalString, plotType: parsed.plotType,
    isMatrix: parsed.isMatrix, isVector: parsed.isVector, parsed,
  } as CellItem;
}

/** Fake 2D context recording drawn segments (lineTo with its start point) and hole arcs. */
function recordingContext() {
  const segments: { x0: number; y0: number; x1: number; y1: number }[] = [];
  const arcs: { x: number; y: number }[] = [];
  let cx = NaN, cy = NaN;
  const ctx: any = {
    fillStyle: '', strokeStyle: '#c74440', lineWidth: 1,
    beginPath() {}, stroke() {}, closePath() {}, fill() {},
    moveTo(x: number, y: number) { cx = x; cy = y; },
    lineTo(x: number, y: number) { segments.push({ x0: cx, y0: cy, x1: x, y1: y }); cx = x; cy = y; },
    arc(x: number, y: number) { arcs.push({ x, y }); },
  };
  return { ctx, segments, arcs };
}

const constraintsOf = (latex: string) => parseExpression(null, latex).domainConstraints ?? [];

describe('domain constraints survive factor cancellation', () => {
  it('y e^{sqrt x} = e^{sqrt x} is explicit-y with x >= 0', () => {
    const res = parseExpression(null, 'y e^{\\sqrt{x}} = e^{\\sqrt{x}}');
    expect(res.plotType).toBe('explicit-y');
    const lost = res.domainConstraints ?? [];
    expect(lost).toHaveLength(1);
    expect(lost[0].type).toBe('non-negative');
    expect(lost[0].testedMathJS).toBe('x');
  });

  it('does not draw the line for x < 0, and draws it for x > 0', () => {
    const caches = createSceneCaches();
    const scene = buildGraphScene([mathCell('a', 'y e^{\\sqrt{x}} = e^{\\sqrt{x}}')], 'light', caches);
    expect(scene.cpuExplicit).toHaveLength(1);
    const curve = scene.cpuExplicit[0];
    expect(curve.isDefined).toBeDefined();

    const { ctx, segments } = recordingContext();
    const width = 800, height = 600, minX = -5, maxX = 5;
    const mapY = (y: number) => height / 2 - y * 60;
    plotExplicitY(ctx, curve.evaluate, width, height, minX, maxX, mapY, curve.domainConstraints, {}, curve.isDefined);
    const pxOfZero = width / 2;
    expect(segments.some((s) => s.x1 > pxOfZero + 10)).toBe(true);
    expect(segments.every((s) => s.x0 >= pxOfZero - 1e-6 && s.x1 >= pxOfZero - 1e-6)).toBe(true);
  });

  it('a curve defined everywhere has no predicate', () => {
    for (const latex of ['y = x^2', 'x^2 + y^2 = 9', 'y = \\sqrt{2} x', 'y = 2^x', 'y = e^{-x}', 'y = \\frac{x}{2}', 'y = \\sqrt[3]{x}', 'y = x^{\\frac{2}{3}}']) {
      expect(constraintsOf(latex), latex).toEqual([]);
    }
    expect(buildGraphScene([mathCell('p', 'y = x^2')], 'light', createSceneCaches()).cpuExplicit[0].isDefined).toBeUndefined();
  });

  it('the implicit x y e^{sqrt x} = e^{sqrt x} compiles to GLSL guarded by the sentinel', () => {
    const res = parseExpression(null, 'x y e^{\\sqrt{x}} = e^{\\sqrt{x}}');
    expect(res.plotType).toBe('implicit');
    expect(constraintsOf('x y e^{\\sqrt{x}} = e^{\\sqrt{x}}').map((c) => c.testedMathJS)).toEqual(['x']);
    const scene = buildGraphScene([mathCell('i', 'x y e^{\\sqrt{x}} = e^{\\sqrt{x}}')], 'light', createSceneCaches());
    expect(scene.glslCompiled).toHaveLength(1);
    const glsl = scene.glslCompiled[0].glsl;
    expect(glsl).toContain(`(p.x) >= 0.0`);
    expect(glsl).toContain(`: ${GLSL_UNDEFINED})`);
    expect(glsl).not.toContain('sqrt');
  });

  it('leaves the residual GLSL alone when there are no constraints', () => {
    const scene = buildGraphScene([mathCell('c', 'x^2 + y^2 = 9')], 'light', createSceneCaches());
    expect(scene.glslCompiled[0].glsl).not.toContain(GLSL_UNDEFINED);
    expect(guardResidualGLSL('p.x', undefined)).toBe('p.x');
  });
});

describe('domainPredicate', () => {
  const c = (type: DomainConstraint['type'], tested: string): DomainConstraint => ({
    type, testedMathJS: tested, targetLatex: '', targetMathJS: '', description: '',
  });

  it('is undefined without constraints', () => {
    expect(domainPredicate(undefined)).toBeUndefined();
    expect(domainPredicate([])).toBeUndefined();
  });

  it('tests each type, reading both x and y', () => {
    const nonNeg = domainPredicate([c('non-negative', 'x - y')])!;
    expect(nonNeg(2, 1)).toBe(true);
    expect(nonNeg(1, 1)).toBe(true);
    expect(nonNeg(0, 1)).toBe(false);
    const pos = domainPredicate([c('strictly-positive', 'y')])!;
    expect(pos(0, 0.5)).toBe(true);
    expect(pos(0, 0)).toBe(false);
    const nonZero = domainPredicate([c('non-zero', 'x - 1')])!;
    expect(nonZero(1, 0)).toBe(false);
    expect(nonZero(2, 0)).toBe(true);
  });

  it('treats a non-real, NaN or throwing evaluation as undefined', () => {
    expect(domainPredicate([c('non-negative', 'sqrt(x)')])!(-1, 0)).toBe(false);
    expect(domainPredicate([c('non-zero', '0 / x')])!(0, 0)).toBe(false);
    expect(domainPredicate([c('non-negative', 'undefinedName')])!(1, 1)).toBe(false);
  });

  it('keeps a denominator that overflows', () => {
    expect(domainPredicate([c('non-zero', 'e ^ (x ^ 2)')])!(30, 0)).toBe(true);
  });

  it('requires every constraint', () => {
    const p = domainPredicate([c('non-negative', 'x'), c('non-zero', 'y')])!;
    expect(p(1, 1)).toBe(true);
    expect(p(-1, 1)).toBe(false);
    expect(p(1, 0)).toBe(false);
  });
});

describe('holes on explicit-x curves', () => {
  it('x = (y^2-1)/(y-1) draws a hole marker at y = 1', () => {
    const res = parseExpression(null, 'x=\\frac{y^2-1}{y-1}');
    expect(res.plotType).toBe('explicit-x');
    expect(res.domainConstraints?.some((k) => k.forbiddenVar === 'y' && k.forbiddenValue === 1)).toBe(true);

    const { ctx, arcs } = recordingContext();
    const width = 800, height = 600, minY = -5, maxY = 5, scaleX = 60, originX = 400;
    plotExplicitX(ctx, compile(res.evalString!), width, height, minY, maxY, scaleX, originX, res.domainConstraints, { pixelRatio: 1 });
    expect(arcs).toHaveLength(1);
    const expectedPy = height - ((1 - minY) / (maxY - minY)) * height;
    expect(arcs[0].y).toBeCloseTo(expectedPy, 6);
    expect(arcs[0].x).toBeCloseTo(originX + 2 * scaleX, 1); // the limit x = y + 1 = 2
  });

  it('plotExplicitY ignores a constraint on y', () => {
    const { ctx, arcs } = recordingContext();
    const mapY = (y: number) => 300 - y * 60;
    plotExplicitY(ctx, compile('(x^2 - 1) / (x - 1)'), 800, 600, -5, 5, mapY, [{ forbiddenVar: 'y', forbiddenValue: 1 }]);
    expect(arcs).toHaveLength(0);
  });

  it('plotExplicitX ignores a constraint on x', () => {
    const { ctx, arcs } = recordingContext();
    plotExplicitX(ctx, compile('(y^2 - 1) / (y - 1)'), 800, 600, -5, 5, 60, 400, [{ forbiddenVar: 'x', forbiddenValue: 1 }]);
    expect(arcs).toHaveLength(0);
  });

  it('plotExplicitX skips samples where the domain predicate fails', () => {
    const { ctx, segments } = recordingContext();
    const height = 600;
    // x = 1 drawn only for y >= 0, that is above the middle of the canvas.
    plotExplicitX(ctx, compile('1'), 800, height, -5, 5, 60, 400, undefined, {}, (_x, y) => y >= 0);
    expect(segments.length).toBeGreaterThan(0);
    expect(segments.every((s) => s.y0 <= height / 2 + 1e-6 && s.y1 <= height / 2 + 1e-6)).toBe(true);
  });

  const arcsX = (expr: string) => {
    const { ctx, arcs } = recordingContext();
    plotExplicitX(ctx, compile(expr), 800, 600, -5, 5, 60, 400, [{ forbiddenVar: 'y', forbiddenValue: 0 }]);
    return arcs.map((a) => (a.x - 400) / 60);
  };
  const arcsY = (expr: string) => {
    const { ctx, arcs } = recordingContext();
    plotExplicitY(ctx, compile(expr), 800, 600, -5, 5, (y) => 300 - y * 60, [{ forbiddenVar: 'x', forbiddenValue: 0 }]);
    return arcs.map((a) => (300 - a.y) / 60);
  };

  it('a pole gets no marker', () => {
    for (const k of ['1', '0.001', '0.000001']) {
      expect(arcsX(`${k} / y`)).toEqual([]);
      expect(arcsY(`${k} / x`)).toEqual([]);
    }
    expect(arcsY('cos(x) / x')).toEqual([]);
  });

  it('a jump gets an open circle at each end', () => {
    expect(arcsX('abs(y) / y')).toEqual([-1, 1]);
    expect(arcsY('abs(x) / x')).toEqual([-1, 1]);
  });

  it('a removable hole gets one, also on a steep or one-sided curve', () => {
    expect(arcsY('sin(x) / x')).toHaveLength(1);
    expect(arcsY('sin(1000 * x) / x')).toHaveLength(1);
    expect(arcsY('x * sqrt(x) / x')).toHaveLength(1);
  });

  it('draws no hole marker when hole markers are hidden, and still breaks the line', () => {
    const hidden = recordingContext();
    plotExplicitY(hidden.ctx, compile('sin(x) / x'), 800, 600, -5, 5, (y) => 300 - y * 60,
      [{ forbiddenVar: 'x', forbiddenValue: 0 }], { show: false });
    expect(hidden.arcs).toEqual([]);
    expect(hidden.segments.some((s) => s.x0 < 400 && s.x1 > 400)).toBe(false);

    const hiddenX = recordingContext();
    plotExplicitX(hiddenX.ctx, compile('(y^2 - 1) / (y - 1)'), 800, 600, -5, 5, 60, 400,
      [{ forbiddenVar: 'y', forbiddenValue: 1 }], { show: false });
    expect(hiddenX.arcs).toEqual([]);
  });
});

describe('symbols before cancellation', () => {
  it.each([
    ['a/a', 'unknown-symbols'],
    ['y/y', 'expression-uses-y'],
    [String.raw`\begin{pmatrix}\frac{x}{x}&0\\0&1\end{pmatrix}`, 'matrix-not-constant'],
  ])('reports the original dependency in %s', (latex, code) => {
    expect(parseExpression(null, latex).error?.code).toBe(code);
  });
});

describe('off-grid exclusions', () => {
  it.each([1, 1e-7, 1e5])('splits both orientations at scale %s', (scale) => {
    const a = recordingContext();
    const b = recordingContext();
    const min = -9.96 * scale;
    const max = 10.04 * scale;
    const hidden = { show: false };
    plotExplicitY(a.ctx, compile('1'), 1000, 1000, min, max, v => v, constraintsOf('x/x'), hidden);
    plotExplicitX(b.ctx, compile('1'), 1000, 1000, min, max, 1, 0, constraintsOf('x=y/y'), hidden);
    for (const points of [a.segments.flatMap(s => [s.x0, s.x1]), b.segments.flatMap(s => [1000-s.y0, 1000-s.y1])]) {
      expect(Math.max(...points.filter(v => v < 498))).toBeCloseTo(497);
      expect(Math.min(...points.filter(v => v > 498))).toBeCloseTo(499);
    }
    expect(a.segments.some(s => s.x0 < 498 && s.x1 > 498)).toBe(false);
    expect(b.segments.some(s => s.y0 > 502 && s.y1 < 502)).toBe(false);
  });
});
