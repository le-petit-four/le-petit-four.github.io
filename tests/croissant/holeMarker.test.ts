import { describe, it, expect } from 'vitest';
import { compile } from 'mathjs';
import { plotExplicitY } from '../../src/apps/croissant/engine/plotters';

function recordingContext() {
  const fills: string[] = [];
  const arcs: number[] = [];
  const ctx: any = {
    fillStyle: '', strokeStyle: '#c74440', lineWidth: 1,
    beginPath() {}, moveTo() {}, lineTo() {}, stroke() {}, closePath() {},
    arc(_x: number, _y: number, r: number) { arcs.push(r); },
    fill() { fills.push(ctx.fillStyle); },
  };
  return { ctx, fills, arcs };
}

describe('C: domain-hole markers use the theme background', () => {
  it('fills holes with the given background colour and scales them by pixel ratio', () => {
    const { ctx, fills, arcs } = recordingContext();
    const f = compile('(x^2 - 1) / (x - 1)');
    const width = 800, height = 600, minX = -5, maxX = 5;
    const mapY = (y: number) => height / 2 - y * 60;
    plotExplicitY(ctx, f, width, height, minX, maxX, mapY, [{ forbiddenVar: 'x', forbiddenValue: 1 }], {
      holeFill: 'rgb(247, 250, 252)',
      pixelRatio: 2,
    });
    expect(fills.length).toBeGreaterThan(0);
    expect(new Set(fills)).toEqual(new Set(['rgb(247, 250, 252)']));
    expect(arcs.every((r) => r === 9)).toBe(true);
  });
});

describe('C: domain holes are found for compute-engine output', () => {
  it('y = (x^2-1)/(x-1) forbids x = 1 even though CE writes the denominator as x + -1', async () => {
    const { parseExpression } = await import('../../src/apps/croissant/engine/evaluator');
    const res = parseExpression(null, 'y=\\frac{x^2-1}{x-1}');
    expect(res.domainConstraints?.some((c) => c.forbiddenVar === 'x' && c.forbiddenValue === 1)).toBe(true);
  });
});
