/**
 * Removable discontinuities (holes) on implicit curves F(x, y) = 0.
 *
 * The algebra layer reports lines `x = c` or `y = c` that are excluded from
 * the domain. A hole is a point on such a line that the curve approaches: the
 * limit, as the offset goes to 0, of roots of F on the parallel line at that
 * offset. The shader cannot mark these, so the overlay draws a circle at each
 * point returned here.
 *
 * Method, per constraint and per side of the line:
 * 1. Sample F along the line at a tiny offset. The grid is fixed in math
 *    coordinates, so panning does not change what is found, and it is denser
 *    around the other variable's excluded values, where a root can sit right
 *    beside a pole (`1/x = 1/y` at the origin).
 * 2. Bisect each sign change, and keep it only if |F| shrinks (a zero); at a
 *    pole or a jump it does not. Where |F| dips without a sign change, look
 *    inside the dip for a pair of roots (`x^2/y = 1`).
 * 3. Follow each root to two smaller offsets. It must converge; a curve that
 *    crosses the offset line far from where it meets the excluded line, such
 *    as the hyperbola 1/y = x with its root at 1/offset, runs away instead.
 *
 * Roots where F touches 0 without changing sign (even multiplicity) are
 * skipped.
 *
 * A scan costs thousands of evaluations when a line has many holes. A
 * HoleCache keeps its result until the view leaves the scanned stretch or
 * the zoom changes by about a factor of 2, so most frames cost nothing.
 */

export interface GraphView {
  xMin: number;
  xMax: number;
  yMin: number;
  yMax: number;
}

export interface HolePoint {
  x: number;
  y: number;
}

interface HoleConstraint {
  forbiddenVar?: string;
  forbiddenValue?: number;
}

/** Last scan of each constraint, by its index. Use one cache per curve. */
export type HoleCache = Map<number, { key: string; along: number[] }>;

/** The view holds between this many grid cells and twice as many. */
const MIN_CELLS = 128;
/** The scanned stretch starts and ends on multiples of this many cells. */
const CHUNK_CELLS = 32;
/** Shifts the grid off round numbers, where poles and roots tend to be. */
const GRID_PHASE = 0.381966;
const BISECT_STEPS = 50;
const DIP_STEPS = 40;
/** With more roots than this on a line the circles would run together, so none is drawn. */
const MAX_ROOTS = 64;
/** Offset as a fraction of the view's span across the line. */
const DELTA_FRACTION = 1e-9;
/** Smallest offset relative to |c|, so c + delta still differs from c. */
const DELTA_RELATIVE = 1e-9;
/** Each following offset is this much smaller than the one before. */
const SHRINK = 16;
/** Points around a special value close in on it by this factor. */
const CLUSTER_RATIO = 4;
/** Two holes closer than this fraction of the view are one. */
const MERGE_FRACTION = 1e-3;
/** A zero must reduce |F| at least this much over the bisection. */
const ZERO_RATIO = 1e-3;

/** F restricted to a line: t runs along it. Undefined samples are NaN. */
type LineFn = (t: number) => number;

function safe(f: (x: number, y: number) => number, x: number, y: number): number {
  try {
    const v = f(x, y);
    return typeof v === 'number' && Number.isFinite(v) ? v : NaN;
  } catch {
    return NaN;
  }
}

/**
 * Bisects a bracket [a, b] with fa * fb < 0. Returns the root if |F| shrank
 * (a zero), or null if it did not (a pole or a jump) or a sample was undefined.
 */
function bisect(g: LineFn, a: number, b: number, fa: number, fb: number): number | null {
  const start = Math.max(Math.abs(fa), Math.abs(fb));
  for (let i = 0; i < BISECT_STEPS; i++) {
    const m = (a + b) / 2;
    if (m === a || m === b) break;
    const fm = g(m);
    if (Number.isNaN(fm)) return null;
    if (fm === 0) return m;
    if (fa < 0 !== fm < 0) {
      b = m;
      fb = fm;
    } else {
      a = m;
      fa = fm;
    }
  }
  return Math.min(Math.abs(fa), Math.abs(fb)) <= start * ZERO_RATIO ? (a + b) / 2 : null;
}

/**
 * Golden-section search for the bottom of a dip of |F| in [a, b], where F has
 * the sign of `sign` at both ends. Returns the first point where F is 0 or
 * has the other sign, or null if there is none.
 */
function crossingInDip(g: LineFn, a: number, b: number, sign: number): { t: number; f: number } | null {
  const ratio = (Math.sqrt(5) - 1) / 2;
  const height = (f: number) => (Number.isNaN(f) ? Infinity : f * sign);
  let t1 = b - ratio * (b - a);
  let t2 = a + ratio * (b - a);
  let f1 = g(t1);
  let f2 = g(t2);
  for (let i = 0; i < DIP_STEPS; i++) {
    if (height(f1) <= 0) return { t: t1, f: f1 };
    if (height(f2) <= 0) return { t: t2, f: f2 };
    if (height(f1) < height(f2)) {
      b = t2;
      t2 = t1;
      f2 = f1;
      t1 = b - ratio * (b - a);
      f1 = g(t1);
    } else {
      a = t1;
      t1 = t2;
      f1 = f2;
      t2 = a + ratio * (b - a);
      f2 = g(t2);
    }
  }
  return null;
}

/** Roots of g between the sorted sample points; stops after `max`. */
function roots(g: LineFn, points: readonly number[], max: number): number[] {
  const found: number[] = [];
  const values = points.map(g);
  const bracket = (a: number, b: number, fa: number, fb: number) => {
    if (fa === 0 || fb === 0 || fa < 0 === fb < 0) return;
    const r = bisect(g, a, b, fa, fb);
    if (r !== null) found.push(r);
  };
  for (let i = 0; i < points.length && found.length < max; i++) {
    const f = values[i];
    if (Number.isNaN(f)) continue;
    if (f === 0) {
      found.push(points[i]);
      continue;
    }
    if (i === 0 || Number.isNaN(values[i - 1])) continue;
    bracket(points[i - 1], points[i], values[i - 1], f);

    if (i + 1 === points.length || Number.isNaN(values[i + 1])) continue;
    const sign = Math.sign(f);
    const before = values[i - 1] * sign;
    const after = values[i + 1] * sign;
    const isDip = before >= f * sign && after >= f * sign && before + after > 2 * f * sign;
    if (!isDip) continue;
    const inside = crossingInDip(g, points[i - 1], points[i + 1], sign);
    if (!inside) continue;
    if (inside.f === 0) {
      found.push(inside.t);
    } else {
      bracket(points[i - 1], inside.t, values[i - 1], inside.f);
      bracket(inside.t, points[i + 1], inside.f, values[i + 1]);
    }
  }
  return found;
}

/** Points on both sides of `center`, from `radius` away down to `smallest`. */
function cluster(center: number, radius: number, smallest: number): number[] {
  const points: number[] = [];
  for (let r = radius; r >= smallest; r /= CLUSTER_RATIO) {
    if (center - r === center) break;
    points.push(center - r, center + r);
  }
  return points;
}

/** Sorted, without repeats, and only what lies in [lo, hi]. */
function samplePoints(points: number[], lo: number, hi: number): number[] {
  return [...new Set(points)].filter((t) => t >= lo && t <= hi).sort((a, b) => a - b);
}

/** Positions along the excluded line, in [lo, hi], that the curve converges to. */
function scanLine(line: (offset: number) => LineFn, special: number[], lo: number, hi: number, step: number, delta: number): number[] {
  const last = delta / (SHRINK * SHRINK);
  const smallest = last / SHRINK;
  const nearSpecial = special.flatMap((c) => cluster(c, step, smallest));
  const grid: number[] = [];
  for (let i = Math.round(lo / step); i <= Math.round(hi / step); i++) grid.push((i + GRID_PHASE) * step);
  const points = samplePoints([...grid, ...nearSpecial], lo, hi + step);

  const limits: number[] = [];
  const known = (t: number) => limits.some((k) => Math.abs(k - t) <= step / 8);
  for (const side of [1, -1]) {
    const starts = roots(line(side * delta), points, MAX_ROOTS + 1);
    if (starts.length > MAX_ROOTS) return [];

    const follow = (t: number, offset: number): number | null => {
      const near = samplePoints([t, ...cluster(t, step, smallest), ...nearSpecial], t - step, t + step);
      const found = roots(line(side * offset), near, MAX_ROOTS);
      return found.length === 0 ? null : found.reduce((a, b) => (Math.abs(b - t) < Math.abs(a - t) ? b : a));
    };

    for (const t0 of starts) {
      if (known(t0)) continue;
      const t1 = follow(t0, delta / SHRINK);
      if (t1 === null) continue;
      const t2 = follow(t1, last);
      if (t2 === null) continue;
      const d1 = t1 - t0;
      const d2 = t2 - t1;
      const settled = Math.max(Math.abs(d1), Math.abs(d2)) <= step * 1e-6;
      if (!settled && Math.abs(d2) > Math.abs(d1) / 2) continue;
      // The steps shrink like a geometric series, so its sum gives the limit.
      const limit = settled ? t2 : t2 + (d2 * d2) / (d1 - d2);
      if (!known(limit)) limits.push(limit);
    }
  }
  return limits;
}

export function findImplicitHoles(
  residual: (x: number, y: number) => number,
  constraints: ReadonlyArray<HoleConstraint>,
  view: GraphView,
  cache?: HoleCache,
): HolePoint[] {
  const holes: HolePoint[] = [];
  const mergeX = (view.xMax - view.xMin) * MERGE_FRACTION;
  const mergeY = (view.yMax - view.yMin) * MERGE_FRACTION;

  constraints.forEach((constraint, index) => {
    const c = constraint.forbiddenValue;
    const v = constraint.forbiddenVar;
    if (typeof c !== 'number' || !Number.isFinite(c) || (v !== 'x' && v !== 'y')) return;

    // For `y = c`, t runs along x; for `x = c`, t runs along y.
    const alongMin = v === 'y' ? view.xMin : view.yMin;
    const alongMax = v === 'y' ? view.xMax : view.yMax;
    const acrossMin = v === 'y' ? view.yMin : view.xMin;
    const acrossMax = v === 'y' ? view.yMax : view.xMax;
    if (!(c >= acrossMin && c <= acrossMax) || !(alongMax > alongMin) || !(acrossMax > acrossMin)) return;

    // Powers of 2, so a small zoom keeps the same grid and offset.
    const step = 2 ** Math.floor(Math.log2((alongMax - alongMin) / MIN_CELLS));
    const acrossSpan = 2 ** Math.floor(Math.log2(acrossMax - acrossMin));
    const chunk = step * CHUNK_CELLS;
    const lo = Math.floor(alongMin / chunk) * chunk;
    const hi = Math.ceil(alongMax / chunk) * chunk;

    const key = `${lo}:${hi}:${step}:${acrossSpan}`;
    const cached = cache?.get(index);
    let along = cached?.key === key ? cached.along : undefined;
    if (!along) {
      const delta = Math.max(acrossSpan * DELTA_FRACTION, Math.abs(c) * DELTA_RELATIVE, 1e-290);
      const line = (offset: number): LineFn =>
        v === 'y' ? (t) => safe(residual, t, c + offset) : (t) => safe(residual, c + offset, t);
      const special = constraints.flatMap((k) =>
        k.forbiddenVar === (v === 'y' ? 'x' : 'y') && Number.isFinite(k.forbiddenValue) ? [k.forbiddenValue!] : [],
      );
      along = scanLine(line, special, lo, hi, step, delta);
      cache?.set(index, { key, along });
    }

    for (const t of along) {
      if (t < alongMin || t > alongMax) continue;
      const point = v === 'y' ? { x: t, y: c } : { x: c, y: t };
      if (!holes.some((h) => Math.abs(h.x - point.x) <= mergeX && Math.abs(h.y - point.y) <= mergeY)) {
        holes.push(point);
      }
    }
  });
  return holes;
}
