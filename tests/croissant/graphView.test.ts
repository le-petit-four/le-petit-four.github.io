import { describe, expect, it } from 'vitest';
import { followFingers, MAX_SPAN, MIN_SPAN, panBy, zoomAt, type GraphView, type Point } from '../../src/apps/croissant/engine/graphView';

const size = { width: 400, height: 200 };
const view: GraphView = { min: { x: -10, y: -5 }, max: { x: 10, y: 5 } };
/** What is under a place on the screen. */
const under = (v: GraphView, p: Point): Point => ({
  x: v.min.x + (p.x / size.width) * (v.max.x - v.min.x),
  y: v.max.y - (p.y / size.height) * (v.max.y - v.min.y),
});
const near = (a: Point, b: Point) => {
  expect(a.x).toBeCloseTo(b.x, 9);
  expect(a.y).toBeCloseTo(b.y, 9);
};

describe('graph view', () => {
  it('keeps what is under the pointer there while panning and zooming', () => {
    near(under(panBy(view, 30, -20, size), { x: 130, y: 60 }), under(view, { x: 100, y: 80 }));
    near(under(zoomAt(view, 0.5, { x: 90, y: 150 }, size), { x: 90, y: 150 }), under(view, { x: 90, y: 150 }));
  });

  it('keeps both fingers on their points while they spread and move', () => {
    const before = [{ x: 100, y: 100 }, { x: 200, y: 100 }];
    const after = [{ x: 60, y: 130 }, { x: 260, y: 130 }];
    const next = followFingers(view, before, after, size);
    near(under(next, after[0]), under(view, before[0]));
    near(under(next, after[1]), under(view, before[1]));
    expect(next.max.x - next.min.x).toBeCloseTo(10);
  });

  it('stays finite when the fingers meet', () => {
    const next = followFingers(view, [{ x: 100, y: 100 }, { x: 140, y: 100 }], [{ x: 120, y: 100 }, { x: 120, y: 100 }], size);
    expect(next.max.x - next.min.x).toBeCloseTo(20 * (40 / 24));
  });

  // Past these the axis label loop stopped advancing and hung the page.
  it('stops zooming while label steps can still be told apart', () => {
    let close = panBy(view, -4e6, 0, size);
    let far = view;
    for (let i = 0; i < 400; i++) {
      close = zoomAt(close, 0.8, { x: 200, y: 100 }, size);
      far = zoomAt(far, 1.25, { x: 200, y: 100 }, size);
    }
    const step = (close.max.x - close.min.x) / 40;
    expect(close.max.x + step).toBeGreaterThan(close.max.x);
    expect(close.max.y - close.min.y).toBeGreaterThanOrEqual(MIN_SPAN);
    expect(far.max.x - far.min.x).toBeLessThanOrEqual(MAX_SPAN * 1.001);
    expect(zoomAt(far, 0.5, { x: 200, y: 100 }, size).max.x).toBeLessThan(far.max.x);
  });
});
