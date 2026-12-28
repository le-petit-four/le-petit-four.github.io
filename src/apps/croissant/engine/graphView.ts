/** The part of the plane the graph shows, and how gestures move it. */

export interface Point {
  x: number;
  y: number;
}

export interface GraphView {
  min: Point;
  max: Point;
}

/** Size of the graph on screen, in CSS px. */
export interface GraphSize {
  width: number;
  height: number;
}

/**
 * How far the view zooms. Past these, the step between axis labels is lost to
 * rounding (`x + step === x`), and the loop that places them never ends.
 */
export const MIN_SPAN = 1e-7;
export const MAX_SPAN = 1e12;
/** The same limit away from the origin, where numbers are coarser. */
const MIN_SPAN_SHARE = 1e-10;

/** Two fingers closer than this (px) count as this far apart: nearer, a
 * twitch of one of them would zoom several times over. */
const MIN_FINGER_GAP = 24;

/** Zooms so that `factor` times as much of the plane shows (over 1 zooms out),
 * keeping what is at `at` (px from the graph's top left) where it is. */
export function zoomAt(view: GraphView, factor: number, at: Point, size: GraphSize): GraphView {
  const spanX = view.max.x - view.min.x;
  const spanY = view.max.y - view.min.y;
  const farthest = Math.max(...[view.min.x, view.min.y, view.max.x, view.max.y].map(Math.abs));
  const least = Math.max(MIN_SPAN, farthest * MIN_SPAN_SHARE) / Math.min(spanX, spanY);
  const most = MAX_SPAN / Math.max(spanX, spanY);
  // A view already past a limit may still move back from it.
  const k = Math.min(Math.max(1, most), Math.max(Math.min(1, least), factor));
  const rx = at.x / size.width;
  const ry = at.y / size.height;
  const x = view.min.x + rx * spanX;
  const y = view.max.y - ry * spanY;
  return {
    min: { x: x - rx * spanX * k, y: y - (1 - ry) * spanY * k },
    max: { x: x + (1 - rx) * spanX * k, y: y + ry * spanY * k },
  };
}

export function panBy(view: GraphView, dx: number, dy: number, size: GraphSize): GraphView {
  const x = (dx / size.width) * (view.max.x - view.min.x);
  const y = (dy / size.height) * (view.max.y - view.min.y);
  return {
    min: { x: view.min.x - x, y: view.min.y + y },
    max: { x: view.max.x - x, y: view.max.y + y },
  };
}

const gap = ([a, b]: Point[]) => Math.max(MIN_FINGER_GAP, Math.hypot(a.x - b.x, a.y - b.y));

/**
 * Follows one or two fingers from where they were to where they are, so the
 * points of the plane under them stay under them. Two fingers pan and zoom at once.
 */
export function followFingers(view: GraphView, before: Point[], after: Point[], size: GraphSize): GraphView {
  if (before.length < 2) return panBy(view, after[0].x - before[0].x, after[0].y - before[0].y, size);
  const middle = ([a, b]: Point[]) => ({ x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 });
  const from = middle(before);
  const to = middle(after);
  return zoomAt(panBy(view, to.x - from.x, to.y - from.y, size), gap(before) / gap(after), to, size);
}
