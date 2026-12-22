import type { EvalFunction } from 'mathjs';

function drawBasisVector(
  ctx: CanvasRenderingContext2D,
  vx: number,
  vy: number,
  scaleX: number,
  scaleY: number,
  originX: number,
  originY: number,
  color: string,
  label: string
) {
  const endX = originX + vx * scaleX;
  const endY = originY - vy * scaleY;

  ctx.globalAlpha = 1.0;
  ctx.beginPath();
  ctx.moveTo(originX, originY);
  ctx.lineTo(endX, endY);
  ctx.strokeStyle = color;
  ctx.lineWidth = 3.5;
  ctx.stroke();

  // Arrow head
  const angle = Math.atan2(-(endY - originY), endX - originX);
  const headlen = 10;
  ctx.beginPath();
  ctx.moveTo(endX, endY);
  ctx.lineTo(endX - headlen * Math.cos(angle - Math.PI / 6), endY + headlen * Math.sin(angle - Math.PI / 6));
  ctx.lineTo(endX - headlen * Math.cos(angle + Math.PI / 6), endY + headlen * Math.sin(angle + Math.PI / 6));
  ctx.fillStyle = color;
  ctx.fill();

  // Label
  ctx.fillStyle = color;
  ctx.font = 'bold 14px sans-serif';
  ctx.fillText(label, endX + 8, endY - 8);
}

export function drawTransformedGrid(
  ctx: CanvasRenderingContext2D,
  matrix: number[][],
  scaleX: number,
  scaleY: number,
  originX: number,
  originY: number,
  minX: number,
  maxX: number,
  minY: number,
  maxY: number,
  color: string,
  gridStep: number = 1,
  options?: {
    gridOpacity?: number;
    subdivisions?: 'normal' | 'dense' | 'sparse';
    showBasisVectors?: boolean;
  }
) {
  const m11 = matrix[0][0];
  const m12 = matrix[0][1];
  const m21 = matrix[1][0];
  const m22 = matrix[1][1];

  ctx.strokeStyle = color;
  ctx.lineWidth = 1.5;
  ctx.globalAlpha = options?.gridOpacity ?? 0.5;

  const subMult = options?.subdivisions === 'dense' ? 0.5 : options?.subdivisions === 'sparse' ? 2.0 : 1.0;
  const step = Math.max(0.1, (gridStep > 0 ? gridStep : 1) * subMult);

  const transformPoint = (x: number, y: number) => {
    const nx = m11 * x + m12 * y;
    const ny = m21 * x + m22 * y;
    return {
      cx: originX + nx * scaleX,
      cy: originY - ny * scaleY
    };
  };

  // Draw grid lines matching viewport gridStep scale
  const maxVal = Math.max(Math.abs(minX), Math.abs(maxX), Math.abs(minY), Math.abs(maxY)) * 2;
  const extent = Math.ceil(maxVal / step) * step;
  const count = Math.round(extent / step);

  // Transformed vertical lines (x = c)
  for (let i = -count; i <= count; i++) {
    const x = i * step;
    const p1 = transformPoint(x, -extent);
    const p2 = transformPoint(x, extent);
    ctx.beginPath();
    ctx.moveTo(p1.cx, p1.cy);
    ctx.lineTo(p2.cx, p2.cy);
    ctx.stroke();
  }

  // Transformed horizontal lines (y = c)
  for (let i = -count; i <= count; i++) {
    const y = i * step;
    const p1 = transformPoint(-extent, y);
    const p2 = transformPoint(extent, y);
    ctx.beginPath();
    ctx.moveTo(p1.cx, p1.cy);
    ctx.lineTo(p2.cx, p2.cy);
    ctx.stroke();
  }

  // Highlight transformed axes
  ctx.globalAlpha = Math.min(1.0, (options?.gridOpacity ?? 0.5) * 1.6);
  ctx.lineWidth = 2.5;

  // Transformed X axis
  let p1 = transformPoint(-extent, 0);
  let p2 = transformPoint(extent, 0);
  ctx.beginPath(); ctx.moveTo(p1.cx, p1.cy); ctx.lineTo(p2.cx, p2.cy); ctx.stroke();

  // Transformed Y axis
  p1 = transformPoint(0, -extent);
  p2 = transformPoint(0, extent);
  ctx.beginPath(); ctx.moveTo(p1.cx, p1.cy); ctx.lineTo(p2.cx, p2.cy); ctx.stroke();

  // Draw Basis Vectors i-hat (transformed (1,0)) and j-hat (transformed (0,1))
  if (options?.showBasisVectors) {
    drawBasisVector(ctx, m11, m21, scaleX, scaleY, originX, originY, '#5e9c3a', 'î'); // Pistache i-hat
    drawBasisVector(ctx, m12, m22, scaleX, scaleY, originX, originY, '#7c5cc4', 'ĵ'); // Lavande j-hat
  }
  ctx.globalAlpha = 1;
}

/**
 * holeFill: the canvas background color, so domain holes read as open circles
 * in every theme. show: false leaves the holes unmarked (the line still breaks).
 */
export interface HoleStyle {
  show?: boolean;
  holeFill?: string;
  pixelRatio?: number;
}

/** Isolated forbidden value of one variable (`x != 1`), as on a DomainConstraint. */
export type HoleConstraint = { forbiddenVar?: string; forbiddenValue?: number };

/**
 * Draws an open circle (filled with the background, stroked with the current
 * stroke style) at each hole. It starts a new path per circle, so a caller
 * with a path in progress must stroke it first.
 */
export function drawHoleMarkers(ctx: CanvasRenderingContext2D, holes: { px: number; py: number }[], holeStyle: HoleStyle = {}) {
  if (holes.length === 0) return;
  const holeFill = holeStyle.holeFill ?? '#fbf5ea';
  const pixelRatio = holeStyle.pixelRatio ?? 1;
  const strokeStyle = ctx.strokeStyle;
  const fillStyle = ctx.fillStyle;
  const lineWidth = ctx.lineWidth;
  for (const hole of holes) {
    if (!Number.isFinite(hole.px) || !Number.isFinite(hole.py)) continue;
    ctx.beginPath();
    ctx.arc(hole.px, hole.py, 4.5 * pixelRatio, 0, Math.PI * 2);
    ctx.fillStyle = holeFill; // Match the canvas background
    ctx.fill();
    ctx.lineWidth = 2.5 * pixelRatio;
    ctx.strokeStyle = strokeStyle;
    ctx.stroke();
  }
  ctx.fillStyle = fillStyle;
  ctx.lineWidth = lineWidth;
}

/** Forbidden values of `variable` among the constraints (others are ignored). */
function forbiddenValuesOf(domainConstraints: HoleConstraint[] | undefined, variable: 'x' | 'y'): number[] {
  const values: number[] = [];
  for (const c of domainConstraints ?? []) {
    if (c.forbiddenVar === variable && c.forbiddenValue !== undefined && Number.isFinite(c.forbiddenValue)) {
      values.push(c.forbiddenValue);
    }
  }
  return values;
}

/** Probe distance for estimating limits, independent of the drawing gap. */
const LIMIT_STEP = 1e-4;

/** The limit from one side, and how far off it may be. null at a pole or where undefined. */
type SideLimit = { value: number; error: number } | null;

/**
 * Limits of the curve on both sides of the excluded value `c`. Each side is
 * sampled ever closer to `c`, and counts only if its values settle.
 */
function sideLimitsAt(f: (t: number) => number, c: number): { below: SideLimit; above: SideLimit } {
  const sideLimit = (side: number): SideLimit => {
    const v = [2, 0.5, 0.125, 0.03125].map((k) => f(c + side * k * LIMIT_STEP));
    if (v.some(Number.isNaN)) return null;
    const change = [Math.abs(v[1] - v[0]), Math.abs(v[2] - v[1]), Math.abs(v[3] - v[2])];
    const noise = 1e-6 * (1 + Math.abs(v[3]));
    const settles = (i: number) => change[i] <= Math.max(0.9 * change[i - 1], noise);
    return settles(1) && settles(2) ? { value: v[3], error: change[2] + noise } : null;
  };
  return { below: sideLimit(-1), above: sideLimit(1) };
}

/** Where to mark holes: one for a removable hole, two for a jump (`|x|/x`), none at a pole. */
function holeValues({ below, above }: { below: SideLimit; above: SideLimit }): number[] {
  if (below && above && Math.abs(below.value - above.value) <= 2 * (below.error + above.error)) return [below.value];
  return [below, above].flatMap((s) => (s ? [s.value] : []));
}

/** At a pole the curve is followed to this fraction of a pixel from the excluded value. */
const POLE_GAP = 1e-3;
/** Far outside any canvas, yet small enough for its 32-bit coordinates. */
const MAX_PIXEL = 1e7;

/** Sample either orientation in independent/dependent coordinates. */
function plotExplicit(
  ctx: CanvasRenderingContext2D,
  compiled: EvalFunction,
  variable: 'x' | 'y',
  span: number,
  crossSpan: number,
  min: number,
  max: number,
  mapValue: (value: number) => number,
  constraints: HoleConstraint[] | undefined,
  style: HoleStyle,
  isDefined?: (x: number, y: number) => boolean
) {
  if (!(max > min && span > 0)) return;
  const horizontal = variable === 'x';
  const scale = span / (max - min);
  const mapInput = (t: number) => horizontal ? (t - min) * scale : span - (t - min) * scale;
  const evaluate = (t: number) => {
    try {
      const v: unknown = compiled.evaluate({ [variable]: t, e: Math.E, pi: Math.PI, tau: 2 * Math.PI });
      if (typeof v !== 'number' || !Number.isFinite(v)) return NaN;
      if (isDefined && !(horizontal ? isDefined(t, v) : isDefined(v, t))) return NaN;
      return v;
    } catch {
      return NaN;
    }
  };
  const point = (t: number) => {
    const value = evaluate(t);
    return { t, value, u: mapInput(t), v: mapValue(value) };
  };
  type Point = ReturnType<typeof point>;
  let previous: Point | undefined;
  const draw = (p: Point) => {
    if (!Number.isFinite(p.value) || !Number.isFinite(p.v)) {
      previous = undefined;
      return;
    }
    const pole = previous && p.value * previous.value < 0 && Math.abs(p.v - previous.v) > crossSpan * 0.4;
    const v = Math.max(-MAX_PIXEL, Math.min(MAX_PIXEL, p.v));
    const x = horizontal ? p.u : v;
    const y = horizontal ? v : p.u;
    if (!previous || pole) ctx.moveTo(x, y);
    else ctx.lineTo(x, y);
    previous = p;
  };
  const sample = (a: Point, b: Point, depth: number) => {
    if (depth >= 6) return draw(b);
    const mid = point((a.t + b.t) / 2);
    const du = b.u - a.u;
    const dv = b.v - a.v;
    const area = Math.abs(du * (mid.v - a.v) - dv * (mid.u - a.u));
    if (!Number.isFinite(area) || area > 0.5 * Math.hypot(du, dv)) {
      sample(a, mid, depth + 1);
      sample(mid, b, depth + 1);
    } else {
      draw(mid);
      draw(b);
    }
  };

  // Start a fresh path segment on each side, even when no sample lands on
  // the forbidden value. Beside a hole the gap is fixed in screen pixels at
  // every zoom; beside a pole it is far smaller, or `0.01/x` would stop
  // before it leaves the view.
  const cuts = [...new Set(forbiddenValuesOf(constraints, variable))]
    .filter(t => t >= min && t <= max).sort((a, b) => a - b)
    .map(t => ({ t, ...sideLimitsAt(evaluate, t) }));
  const gap = (style.pixelRatio ?? 1) / scale;
  const interval = (lo: number, hi: number) => {
    if (hi <= lo) return;
    previous = undefined;
    const steps = Math.max(1, Math.ceil((hi - lo) * scale / 5));
    let a = point(lo);
    draw(a);
    for (let i = 1; i <= steps; i++) {
      const b = point(i === steps ? hi : lo + (hi - lo) * (i / steps));
      sample(a, b, 0);
      a = b;
    }
  };
  let start = min;
  for (const cut of cuts) {
    interval(start, cut.t - (cut.below ? gap : gap * POLE_GAP));
    start = cut.t + (cut.above ? gap : gap * POLE_GAP);
  }
  interval(start, max);

  if (style.show === false) return;
  const holes = cuts.flatMap(cut => holeValues(cut).map(value => {
    const u = mapInput(cut.t);
    const v = mapValue(value);
    return horizontal ? { px: u, py: v } : { px: v, py: u };
  }));
  if (holes.length) {
    ctx.stroke();
    drawHoleMarkers(ctx, holes, style);
  }
}

export function plotExplicitY(
  ctx: CanvasRenderingContext2D,
  compiled: EvalFunction,
  width: number,
  height: number,
  minX: number,
  maxX: number,
  mapY: (y: number) => number,
  domainConstraints?: HoleConstraint[],
  holeStyle: HoleStyle = {},
  isDefined?: (x: number, y: number) => boolean
) {
  plotExplicit(ctx, compiled, 'x', width, height, minX, maxX, mapY, domainConstraints, holeStyle, isDefined);
}

export function plotExplicitX(
  ctx: CanvasRenderingContext2D,
  compiled: EvalFunction,
  width: number,
  height: number,
  minY: number,
  maxY: number,
  scaleX: number,
  originX: number,
  domainConstraints?: HoleConstraint[],
  holeStyle: HoleStyle = {},
  isDefined?: (x: number, y: number) => boolean
) {
  plotExplicit(ctx, compiled, 'y', height, width, minY, maxY, x => originX + x * scaleX,
    domainConstraints, holeStyle, isDefined);
}
