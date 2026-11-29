import { describe, it, expect, vi } from 'vitest';
import { createCurveFades, createFadeScheduler, stepCurveFades, CURVE_FADE_MS } from '../../src/apps/croissant/engine/curveFades';

const curve = (id: string, v = 0) => ({ id, v });
const alphas = (r: { draw: { item: { id: string }; alpha: number }[] }) =>
  Object.fromEntries(r.draw.map((d) => [d.item.id, Math.round(d.alpha * 100) / 100]));

// Curves used to appear and vanish on the graph in a single frame.
describe('stepCurveFades', () => {
  it('fades a new curve in, then holds it', () => {
    const s = createCurveFades<{ id: string; v: number }>();
    expect(alphas(stepCurveFades(s, [curve('a')], 0, true))).toEqual({ a: 0 });
    expect(alphas(stepCurveFades(s, [curve('a')], CURVE_FADE_MS / 2, true))).toEqual({ a: 0.5 });
    const done = stepCurveFades(s, [curve('a')], CURVE_FADE_MS, true);
    expect(alphas(done)).toEqual({ a: 1 });
    expect(done.animating).toBe(false);
  });

  it('does not fade a curve that is only edited', () => {
    const s = createCurveFades<{ id: string; v: number }>();
    stepCurveFades(s, [curve('a', 1)], 0, true);
    const r = stepCurveFades(s, [curve('a', 2)], 1000, true);
    expect(r.draw[0]).toEqual({ item: curve('a', 2), alpha: 1 });
  });

  it('keeps drawing a removed curve, from its last data, while it fades out', () => {
    const s = createCurveFades<{ id: string; v: number }>();
    stepCurveFades(s, [curve('a', 7)], -1000, true);
    stepCurveFades(s, [], 0, true); // removed: starts fading out
    const mid = stepCurveFades(s, [], CURVE_FADE_MS / 2, true);
    expect(mid.draw).toEqual([{ item: curve('a', 7), alpha: 0.5 }]);
    expect(mid.animating).toBe(true);
    const gone = stepCurveFades(s, [], CURVE_FADE_MS, true);
    expect(gone.draw).toEqual([]);
    expect(gone.animating).toBe(false);
  });

  it('resumes from the opacity reached when a curve comes back mid-fade', () => {
    const s = createCurveFades<{ id: string; v: number }>();
    stepCurveFades(s, [curve('a')], -1000, true);
    stepCurveFades(s, [], 0, true); // starts fading out
    const back = stepCurveFades(s, [curve('a')], CURVE_FADE_MS * 0.25, true);
    expect(alphas(back)).toEqual({ a: 0.75 });
  });

  it('shows and removes at once without animation (reduced motion)', () => {
    const s = createCurveFades<{ id: string; v: number }>();
    expect(alphas(stepCurveFades(s, [curve('a')], 0, false))).toEqual({ a: 1 });
    const r = stepCurveFades(s, [], 1, false);
    expect(r.draw).toEqual([]);
    expect(r.animating).toBe(false);
  });
});

// Toggling a curve's visibility right after loading a sample did nothing on
// screen: the follow-up animation frames never came (paused or starved), so
// the first fade frame stayed drawn: a hidden curve at full opacity, a shown
// one invisible.
describe('createFadeScheduler', () => {
  it('still draws the end of a fade when animation frames never come', () => {
    vi.useFakeTimers();
    try {
      const draw = vi.fn();
      const scheduler = createFadeScheduler(draw, {
        requestFrame: () => 1, // never fires
        cancelFrame: () => {},
        setTimer: (cb, ms) => setTimeout(cb, ms) as unknown as number,
        clearTimer: (id) => clearTimeout(id),
      });
      scheduler.request();
      scheduler.request(); // one timer, not two
      vi.advanceTimersByTime(CURVE_FADE_MS + 30);
      expect(draw).toHaveBeenCalledTimes(1);
    } finally {
      vi.useRealTimers();
    }
  });

  it('draws on the next frame when frames do come, and cancel stops both', () => {
    vi.useFakeTimers();
    try {
      const draw = vi.fn();
      let frameCb: (() => void) | null = null;
      const scheduler = createFadeScheduler(draw, {
        requestFrame: (cb) => { frameCb = cb; return 1; },
        cancelFrame: () => { frameCb = null; },
        setTimer: (cb, ms) => setTimeout(cb, ms) as unknown as number,
        clearTimer: (id) => clearTimeout(id),
      });
      scheduler.request();
      frameCb!();
      expect(draw).toHaveBeenCalledTimes(1);
      scheduler.request();
      scheduler.cancel();
      vi.advanceTimersByTime(1000);
      expect(draw).toHaveBeenCalledTimes(1);
    } finally {
      vi.useRealTimers();
    }
  });
});
