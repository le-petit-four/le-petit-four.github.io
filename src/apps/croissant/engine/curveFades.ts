/**
 * Fades for curves drawn on the Canvas 2D overlay (explicit curves).
 *
 * A curve that appears (a cell added, shown, or fixed after an error) fades
 * in; one that disappears (deleted, hidden, or broken mid-edit) keeps being
 * drawn from its last known data while it fades out. Editing a curve that
 * stays valid does not fade it: only arrivals and departures do.
 *
 * Plain bookkeeping, no drawing: call `stepCurveFades` once per frame with
 * the current curves and draw what it returns at the given alpha. While it
 * reports `animating`, ask for another frame.
 */

export const CURVE_FADE_MS = 150;

interface Tracked<T> {
  item: T;
  /** When the fade started (ms); -Infinity for a curve shown without a fade. */
  since: number;
}

export interface CurveFades<T> {
  shown: Map<string, Tracked<T>>;
  leaving: Map<string, Tracked<T>>;
}

export function createCurveFades<T>(): CurveFades<T> {
  return { shown: new Map(), leaving: new Map() };
}

const clamp01 = (v: number) => (v < 0 ? 0 : v > 1 ? 1 : v);

export function stepCurveFades<T extends { id: string }>(
  state: CurveFades<T>,
  current: readonly T[],
  now: number,
  animate: boolean,
): { draw: { item: T; alpha: number }[]; animating: boolean } {
  const currentIds = new Set(current.map((c) => c.id));

  // Departures: start fading out from the last data we drew.
  for (const [id, tracked] of state.shown) {
    if (currentIds.has(id)) continue;
    state.shown.delete(id);
    if (animate) state.leaving.set(id, { item: tracked.item, since: now });
  }

  for (const item of current) {
    const tracked = state.shown.get(item.id);
    if (tracked) {
      tracked.item = item;
      continue;
    }
    // Arrivals. One that comes back while fading out resumes from the
    // opacity it had reached instead of blinking to 0.
    const back = state.leaving.get(item.id);
    state.leaving.delete(item.id);
    let since = animate ? now : -Infinity;
    if (animate && back) since = now - (1 - clamp01((now - back.since) / CURVE_FADE_MS)) * CURVE_FADE_MS;
    state.shown.set(item.id, { item, since });
  }

  const draw: { item: T; alpha: number }[] = [];
  let animating = false;
  for (const item of current) {
    const alpha = clamp01((now - state.shown.get(item.id)!.since) / CURVE_FADE_MS);
    if (alpha < 1) animating = true;
    draw.push({ item, alpha });
  }
  for (const [id, tracked] of state.leaving) {
    const alpha = 1 - clamp01((now - tracked.since) / CURVE_FADE_MS);
    if (alpha <= 0) {
      state.leaving.delete(id);
      continue;
    }
    animating = true;
    draw.push({ item: tracked.item, alpha });
  }
  return { draw, animating };
}

export interface FrameClock {
  requestFrame: (cb: () => void) => number;
  cancelFrame: (id: number) => void;
  setTimer: (cb: () => void, ms: number) => number;
  clearTimer: (id: number) => void;
}

const browserClock = (): FrameClock => ({
  requestFrame: (cb) => requestAnimationFrame(cb),
  cancelFrame: (id) => cancelAnimationFrame(id),
  setTimer: (cb, ms) => window.setTimeout(cb, ms),
  clearTimer: (id) => window.clearTimeout(id),
});

/**
 * Asks for follow-up draws while a fade runs. Frames drive the fade; a timer
 * backs them up, because requestAnimationFrame is paused in background tabs
 * and starved in some embedded browsers. Without a later draw, a hidden
 * curve stayed fully drawn and a shown one stayed invisible until some
 * unrelated update redrew the canvas.
 */
export function createFadeScheduler(draw: () => void, clock: FrameClock = browserClock()) {
  let frame: number | null = null;
  let timer: number | null = null;
  return {
    /** Call after a draw that reported `animating`. */
    request() {
      if (frame === null) {
        frame = clock.requestFrame(() => {
          frame = null;
          draw();
        });
      }
      if (timer === null) {
        timer = clock.setTimer(() => {
          timer = null;
          draw();
        }, CURVE_FADE_MS + 30);
      }
    },
    cancel() {
      if (frame !== null) clock.cancelFrame(frame);
      if (timer !== null) clock.clearTimer(timer);
      frame = null;
      timer = null;
    },
  };
}
