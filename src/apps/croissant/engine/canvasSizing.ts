/**
 * Backing-store size for the graph canvases.
 *
 * The CSS size times the effective pixel ratio is rounded to whole pixels (so
 * the resize check `canvas.width !== target` is stable frame to frame) and
 * clamped to `maxDim` on both axes, preserving the aspect ratio. `pixelRatio`
 * is the ratio actually achieved, which callers use to scale line widths.
 */
export interface BackingSize {
  width: number;
  height: number;
  pixelRatio: number;
}

/** Safe upper bound when the GL limit is unknown (also below Canvas2D limits). */
export const DEFAULT_MAX_CANVAS_DIM = 8192;

export function computeBackingSize(
  cssWidth: number,
  cssHeight: number,
  requestedRatio: number,
  maxDim: number = DEFAULT_MAX_CANVAS_DIM
): BackingSize {
  const ratio = Number.isFinite(requestedRatio) && requestedRatio > 0 ? requestedRatio : 1;
  if (cssWidth <= 0 || cssHeight <= 0) return { width: 0, height: 0, pixelRatio: ratio };

  const limit = Math.max(1, Math.floor(Math.min(maxDim, DEFAULT_MAX_CANVAS_DIM * 2)));
  const clampScale = Math.min(1, limit / (cssWidth * ratio), limit / (cssHeight * ratio));
  const effectiveRatio = ratio * clampScale;

  const width = Math.max(1, Math.min(limit, Math.round(cssWidth * effectiveRatio)));
  const height = Math.max(1, Math.min(limit, Math.round(cssHeight * effectiveRatio)));
  return { width, height, pixelRatio: width / cssWidth };
}
