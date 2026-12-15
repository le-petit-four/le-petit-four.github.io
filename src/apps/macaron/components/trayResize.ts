// The edge follows the pointer one-for-one until it reaches the preview
// travel limit. Do not apply resistance throughout the normal drag.
export function trayDragOffset(delta: number, limit: number): number {
  if (limit <= 0) return 0;
  return Math.sign(delta)*Math.min(Math.abs(delta),limit);
}
export function trayResizeDirection(delta: number, velocity: number): -1 | 0 | 1 {
  if (Math.abs(delta) < 7) return 0;
  const projected = delta + Math.max(-65, Math.min(65, velocity * 90));
  return Math.abs(projected) >= 24 ? projected > 0 ? 1 : -1 : 0;
}
