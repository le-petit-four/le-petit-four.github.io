import type { SceneVector } from './graphScene';

export interface FieldArrow {
  x: number;
  y: number;
  vx: number;
  vy: number;
  magnitude: number;
}

export interface FieldBounds {
  xMin: number;
  xMax: number;
  yMin: number;
  yMax: number;
}

/**
 * Multiples of `step` from one below `min` to one above `max`. Computed from
 * the index and rounded, not summed, so 0 and other excluded values are hit
 * exactly (0.1 added ten times to -1 is not 0).
 */
function gridValues(min: number, max: number, step: number): number[] {
  const values: number[] = [];
  for (let i = Math.ceil(min / step) - 1; i <= Math.floor(max / step) + 1; i++) {
    values.push(Number((i * step).toPrecision(12)));
  }
  return values;
}

/** The two components of a mathjs result: `[a, b]`, `[[a], [b]]` or a Matrix of either. */
function components(result: any): [unknown, unknown] | null {
  const value = typeof result?.toArray === 'function' ? result.toArray() : result;
  if (!Array.isArray(value) || value.length < 2) return null;
  return [Array.isArray(value[0]) ? value[0][0] : value[0], Array.isArray(value[1]) ? value[1][0] : value[1]];
}

/** The vectors at the grid points in view, leaving out points where the field is not defined. */
export function sampleVectorField(
  field: Pick<SceneVector, 'evaluate' | 'isDefined'>,
  bounds: FieldBounds,
  step: number
): FieldArrow[] {
  const arrows: FieldArrow[] = [];
  const ys = gridValues(bounds.yMin, bounds.yMax, step);
  for (const x of gridValues(bounds.xMin, bounds.xMax, step)) {
    for (const y of ys) {
      if (field.isDefined && !field.isDefined(x, y)) continue;
      try {
        const pair = components(field.evaluate.evaluate({ x, y }));
        if (!pair) continue;
        const [vx, vy] = pair;
        if (typeof vx !== 'number' || typeof vy !== 'number') continue;
        const magnitude = Math.hypot(vx, vy);
        if (Number.isFinite(magnitude)) arrows.push({ x, y, vx, vy, magnitude });
      } catch {
        // Undefined here.
      }
    }
  }
  return arrows;
}
